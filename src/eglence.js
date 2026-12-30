// Sol kenardaki eğlence paneli. Her uygulama kendi yalıtılmış oturumunda yaşar:
// çerezleri ne sekmelerle ne de diğer uygulamalarla paylaşılır.
const { disariMi } = require('./disari')
const path = require('node:path')
const { WebContentsView, session } = require('electron')
const { webMi } = require('./adres')

const HAZIR = [
  { id: 'ytmusic', ad: 'YouTube Music', url: 'https://music.youtube.com/' },
  { id: 'spotify', ad: 'Spotify', url: 'https://open.spotify.com/', korumali: true, genis: true },
  { id: 'applemusic', ad: 'Apple Music', url: 'https://music.apple.com/', korumali: true },
  { id: 'whatsapp', ad: 'WhatsApp', url: 'https://web.whatsapp.com/', genis: true },
  { id: 'discord', ad: 'Discord', url: 'https://discord.com/app', genis: true },
  { id: 'oyunlar', ad: 'Mini oyunlar', url: '' },
  { id: 'claude', ad: 'Claude', url: 'https://claude.ai/new', genis: true },
  { id: 'chatgpt', ad: 'ChatGPT', url: 'https://chatgpt.com/', genis: true },
  { id: 'abacus', ad: 'Abacus AI', url: 'https://apps.abacus.ai/chatllm/', genis: true }
]
const SONRADAN = ['claude', 'chatgpt', 'abacus']

module.exports = function eglence(o) {
  const { veri, bildir } = o
  if (!Array.isArray(veri.uygulamalar)) veri.uygulamalar = HAZIR.map((u) => ({ ...u, cerez: null, ikon: '' }))
  // Sonradan gelen hazır uygulamalar eski listeye bir kez eklenir. Kaldırılan geri gelmez.
  if (!veri.yapayEklendi) {
    for (const h of HAZIR) if (SONRADAN.includes(h.id) && !veri.uygulamalar.some((u) => u.id === h.id)) veri.uygulamalar.push({ ...h, cerez: null, ikon: '' })
    veri.yapayEklendi = true
  }
  const canlilar = new Map() // id -> çalışan uygulama
  const oturumlar = new Map()
  const hazirlik = new Map()
  let acik = null
  let yer = null // panelin açık olduğu pencere. Panel aynı anda tek pencerede durur.
  let son = null

  const tanim = (id) => veri.uygulamalar.find((u) => u.id === id)
  const canli = (id) => { const c = canlilar.get(id); return c?.view.webContents && !c.view.webContents.isDestroyed() ? c : null }
  const cerezVar = (id) => !veri.ayarlar.cerezEngelle || tanim(id)?.cerez === true

  async function oturum(id) {
    if (hazirlik.has(id)) return hazirlik.get(id)
    const p = oturumKur(id)
    hazirlik.set(id, p) // vekil ayarlanmadan kimse bu oturumu kullanmasın
    return p
  }
  async function oturumKur(id) {
    const ses = session.fromPartition('persist:uyg-' + id)
    oturumlar.set(id, ses)
    ses.registerPreloadScript({ type: 'frame', id: 'kalkan', filePath: path.join(__dirname, 'sayfa-preload.js') })
    o.oturumKur(ses, 'u:' + id, () => cerezVar(id))
    await o.vekilKur(ses, tanim(id)?.url)
    return ses
  }

  async function baslat(id) {
    const t = tanim(id)
    if (!t?.url || canli(id)) return
    await oturum(id)
    if (canli(id) || !tanim(id)) return
    const view = new WebContentsView({
      webPreferences: { partition: 'persist:uyg-' + id, sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false }
    })
    const pen = o.pen()
    const c = { id: 'u:' + id, pen, view, url: t.url, yukleniyor: true, hata: '', sesli: false, sessiz: false, engellenen: 0 }
    canlilar.set(id, c)
    view.setVisible(false)
    view.setBorderRadius(14)
    o.pencere().contentView.addChildView(view)
    const wc = view.webContents
    o.webrtcAyarla(wc)
    wc.on('did-start-loading', () => { c.yukleniyor = true; bildir() })
    wc.on('did-stop-loading', () => { c.yukleniyor = false; bildir() })
    wc.on('did-start-navigation', (d) => { if (d.isMainFrame && !d.isSameDocument) { c.hata = ''; if (webMi(d.url)) c.url = d.url } })
    wc.on('did-navigate-in-page', (_e, url, ana) => { if (ana && webMi(url)) c.url = url })
    wc.on('did-fail-load', (_e, kod, aciklama, _url, ana) => { if (ana && kod !== -3) { c.hata = o.hataMetni(kod, aciklama, o.vpnli(wc.session)); bildir() } })
    wc.on('render-process-gone', (_e, d) => { if (d.reason !== 'clean-exit') { c.hata = 'Uygulama beklenmedik şekilde kapandı.'; bildir() } })
    wc.on('audio-state-changed', (e) => { c.sesli = e.audible; bildir() })
    wc.on('page-favicon-updated', (_e, l) => ikonAl(id, l))
    wc.on('dom-ready', () => { o.reklamGizle(c); olcekle(id) })
    wc.on('zoom-changed', (_e, yon) => { komutlar.uygYakin({ id, d: yon === 'in' ? 1 : -1 }); bildir() })
    wc.on('context-menu', (_e, p) => o.ic(c.pen, o.sagMenu, c, p))
    wc.on('enter-html-full-screen', () => o.ic(c.pen, o.tamEkran, c.id))
    wc.on('leave-html-full-screen', () => o.ic(c.pen, o.tamEkran, null))
    wc.on('will-navigate', (e) => { if (!/^(https?|about|blob|data):/i.test(e.url) && !disariMi(e.url)) e.preventDefault() })
    wc.setWindowOpenHandler(({ url, disposition }) => {
      // Giriş pencereleri uygulamanın kendi oturumunda, sıradan bağlantılar normal sekmede açılır.
      if (disposition === 'new-window' && (!url || /^(https:|about:blank)/i.test(url))) {
        return { action: 'allow', overrideBrowserWindowOptions: { width: 520, height: 680, parent: c.pen.win, autoHideMenuBar: true, backgroundColor: '#101614' } }
      }
      if (disariMi(url)) o.disariAc(wc, url)
      else if (webMi(url)) o.ic(c.pen, o.sekmedeAc, url)
      return { action: 'deny' }
    })
    wc.loadURL(t.url).catch(() => {})
  }

  // Masaüstü genişliği bekleyen uygulamalar dar panelde küçültülerek sığdırılır.
  let genislik = 0
  function olcekle(id) {
    const c = canli(id)
    const kendi = tanim(id)?.yakin // elle seçilen ölçek hep geçerlidir
    if (c && kendi) c.view.webContents.setZoomFactor(kendi / 100)
    else if (c && genislik && tanim(id)?.genis) c.view.webContents.setZoomFactor(Math.max(0.55, Math.min(1, genislik / 640)))
  }
  function sigdir(alanlar) {
    const a = acik && yer === o.pen() && alanlar.find((x) => x.id === 'u:' + acik)
    if (a) { genislik = a.w; olcekle(acik) }
  }

  // Simge bir kez indirilip saklanır: açılışta siteye istek gitmez.
  async function ikonAl(id, adresler) {
    const t = tanim(id)
    const url = adresler.find((u) => /^https:/.test(u))
    if (!t || t.ikon || !url) return
    try {
      const y = await oturumlar.get(id).fetch(url)
      const tur = (y.headers.get('content-type') || '').split(';')[0]
      const b = Buffer.from(await y.arrayBuffer())
      if (!y.ok || !tur.startsWith('image/') || b.length > 150000) return
      t.ikon = `data:${tur};base64,${b.toString('base64')}`
      bildir()
    } catch {}
  }

  function durdur(id) {
    const c = canlilar.get(id)
    canlilar.delete(id)
    if (c) {
      if (c.pen.win && !c.pen.win.isDestroyed()) c.pen.win.contentView.removeChildView(c.view)
      if (c.view.webContents && !c.view.webContents.isDestroyed()) c.view.webContents.close()
    }
  }
  const temizle = async (id) => { const s = await oturum(id); await Promise.all([s.clearStorageData(), s.clearCache()]) }

  // Çerez izni sorulmadan sayfa yüklenmez.
  const izinGerek = (id) => { const t = tanim(id); return !!t?.url && veri.ayarlar.cerezEngelle && t.cerez === null }

  const komutlar = {
    uygAc: async (id) => {
      if (id && !tanim(id)) return
      const burada = yer === o.pen()
      if (!id && !burada) return
      acik = !id || (acik === id && burada) ? null : id
      yer = o.pen()
      if (acik) { son = acik; if (!izinGerek(acik)) await baslat(acik) }
      const c = acik && canli(acik)
      // Uygulama başka pencerede çalışıyorsa durmadan buraya taşınır.
      if (c && c.pen !== yer) { c.view.setVisible(false); if (!c.pen.win.isDestroyed()) c.pen.win.contentView.removeChildView(c.view); c.pen = yer; yer.win.contentView.addChildView(c.view) }
      if (c) c.view.webContents.focus()
      else o.pencere().webContents.focus()
    },
    uygSon: () => komutlar.uygAc((yer === o.pen() && acik) || (tanim(son) ? son : veri.uygulamalar[0]?.id)),
    uygIzin: async ({ id, cerez }) => {
      const t = tanim(id)
      if (!t) return
      t.cerez = !!cerez
      if (!cerez) { durdur(id); await (await oturum(id)).clearStorageData({ storages: ['cookies'] }) }
      if (acik === id) { if (canli(id)) canli(id).view.webContents.reload(); else await baslat(id) }
    },
    uygYenile: (id) => { const c = canli(id); if (c) { c.hata = ''; c.view.webContents.loadURL(c.url).catch(() => {}) } },
    uygYakin: ({ id, d }) => {
      const c = canli(id), t = tanim(id)
      if (!c || !t) return
      const y = o.olcekle(c.view.webContents, d)
      if (d) t.yakin = y; else delete t.yakin
      if (!d) olcekle(id)
      o.olcekGoster({ yuzde: Math.round(c.view.webContents.getZoomFactor() * 100), uyg: id })
    },
    uygGeri: (id) => canli(id)?.view.webContents.navigationHistory.goBack(),
    uygSessiz: (id) => { const c = canli(id); if (c) { c.sessiz = !c.sessiz; c.view.webContents.setAudioMuted(c.sessiz) } },
    uygDurdur: (id) => { durdur(id); if (acik === id) acik = null },
    uygEkle: ({ ad, url }) => {
      const u = o.adresCoz(url)
      if (!u) return
      const id = 'k' + Date.now().toString(36)
      veri.uygulamalar.push({ id, ad: String(ad || '').trim().slice(0, 40) || new URL(u).hostname.replace(/^www\./, ''), url: u, cerez: null, ikon: '' })
      acik = null
      return komutlar.uygAc(id)
    },
    uygKaldir: async (id) => {
      const t = tanim(id)
      if (!t || !await o.sor(`${t.ad} panelden kaldırılsın mı?`, t.url ? 'Bu uygulamadaki oturumun da kapanır. İstersen sonradan yeniden ekleyebilirsin.' : 'İstersen sonradan yeniden ekleyebilirsin.', 'Kaldır')) return
      durdur(id)
      if (acik === id) acik = null
      veri.uygulamalar = veri.uygulamalar.filter((u) => u.id !== id)
      if (t.url) await temizle(id)
    },
    uygHazir: ({ id, acik: a }) => {
      const h = HAZIR.find((x) => x.id === id)
      if (!h) return
      if (a && !tanim(id)) veri.uygulamalar.push({ ...h, cerez: null, ikon: '' })
      // Kurulumda henüz açılmamış uygulamanın verisi yoktur, sormadan listeden çıkar.
      if (!a && !canli(id)) veri.uygulamalar = veri.uygulamalar.filter((u) => u.id !== id)
    },
    uygGeriGetir: () => { for (const h of HAZIR) if (!tanim(h.id)) veri.uygulamalar.push({ ...h, cerez: null, ikon: '' }) }
  }

  return {
    komutlar, sigdir,
    oturumlar: () => [...oturumlar.values()],
    // VPN ayarı değişen uygulamaların bağlantısını yeniler.
    vekilYenile: async () => {
      for (const [id, ses] of oturumlar) {
        const eski = o.vpnli(ses)
        await o.vekilKur(ses, tanim(id)?.url)
        const c = canli(id)
        if (c) o.webrtcAyarla(c.view.webContents)
        if (c && eski !== o.vpnli(ses)) komutlar.uygYenile(id)
      }
    },
    bul: (wc) => [...canlilar.values()].find((c) => c.view.webContents === wc),
    canlilar: () => [...canlilar.keys()].map(canli).filter(Boolean),
    tanim,
    // Uygulama sayfanın üstünde yüzüyor mu? İzin sorusu, hata ve mini oyunlar yan panelde açılır.
    yuzen: () => !!acik && yer === o.pen() && veri.ayarlar.eglenceYeri !== 'yan' && !!tanim(acik)?.url && !izinGerek(acik) && !canli(acik)?.hata,
    acikKimlik: () => (acik && yer === o.pen() ? 'u:' + acik : null),
    odakta: () => (acik && canli(acik)?.view.webContents.isFocused() ? acik : null),
    yenidenDene: () => { for (const id of canlilar.keys()) if (canli(id)?.hata) komutlar.uygYenile(id) },
    herSeyiSil: async () => {
      const calisan = [...canlilar.keys()]
      calisan.forEach(durdur)
      acik = null
      await Promise.all(veri.uygulamalar.filter((u) => u.url).map((u) => temizle(u.id)))
    },
    uyku: () => [...canlilar.keys()].filter(canli).map((id) => ({ uygulama: 1, wc: canlilar.get(id).view.webContents, kirli: 0, gorunur: acik === id, sesli: canli(id).sesli, sonKullanim: 0, uyut: () => durdur(id) })),
    kapat: (p) => { for (const [id, c] of [...canlilar]) if (c.pen === p) durdur(id); if (yer === p) { acik = null; yer = null } },
    durum: () => ({
      acik: yer === o.pen() ? acik : null,
      liste: veri.uygulamalar.map((u) => {
        const c = canli(u.id)
        return { ...u, calisiyor: !!c, yukleniyor: !!c?.yukleniyor, hata: c?.hata || '', sesli: !!c?.sesli, sessiz: !!c?.sessiz, yuzde: c ? Math.round(c.view.webContents.getZoomFactor() * 100) : 100, izinGerek: izinGerek(u.id), cerezVar: cerezVar(u.id) }
      }),
      hazir: HAZIR.map(({ id, ad, url }) => ({ id, ad, url })),
      eksikHazir: HAZIR.some((h) => !tanim(h.id))
    })
  }
}
