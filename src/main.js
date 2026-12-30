if (process.argv.includes('--isit')) return require('./isit').calis()
const path = require('node:path')
const { fileURLToPath, pathToFileURL } = require('node:url')
const { app, BrowserWindow, WebContentsView, Menu, MenuItem, clipboard, dialog, ipcMain, nativeImage, nativeTheme, net, Notification, screen, session, shell } = require('electron')
const fs = require('node:fs')
const { MOTORLAR, coz, ara, webMi } = require('./adres')
const imlec = require('./imlec')
const acilir = require('./acilir')
const { aile, girisMi, googleGiris } = require('./aile')
const disari = require('./disari')
const pencereler = require('./pencereler')
const { penler, su, Pn, ic } = pencereler

app.setName('Pusula')
const yerles = require('./yerles')
yerles.kur() // verilerin yeri, her şeyden önce belli olmalı
// Daha az süreç, daha az RAM. Site yalıtımı (güvenlik) açık kalır.
app.commandLine.appendSwitch('renderer-process-limit', '4')
app.commandLine.appendSwitch('disable-features', 'SpareRendererForSitePerProcess')
require('./pdf').semaKur()
app.setAppUserModelId('Pusula.Tarayici' + (yerles.profil && '.' + yerles.profil)) // görev çubuğunda kısayolla aynı simgede toplanır
if (!app.requestSingleInstanceLock()) app.exit(0)

const depo = require('./depo')
const kalkan = require('./kalkan')
const vpn = require('./vpn')
const { veri, kaydet } = depo

// Siteler bizi normal bir Chromium olarak görsün.
const TAM_KIMLIK = app.userAgentFallback // içinde Pusula ve Electron adı da geçer
app.userAgentFallback = app.userAgentFallback.replace(/\s(Electron|Pusula)\/\S+/gi, '')

const NORMAL = 'persist:pusula'
const GIZLI = 'gizli' // "persist:" yok: yalnızca bellekte durur
// Yalnızca VPN ile açılan sitelerin ayrı oturumları: sayfanın yüklediği her şey Tor'dan geçer, çerezler öbür sekmelerle karışmaz.
const NORMAL_VPN = 'persist:vpn'
const GIZLI_VPN = 'gizli-vpn'
const BOLUMLER = [NORMAL, GIZLI, NORMAL_VPN, GIZLI_VPN]

let sekmeler = [] // bütün pencerelerin sekmeleri, s.pen hangi pencerede olduğunu söyler
let sayac = 0
let indirmeler = veri.indirmeler.map((i) => ({ ...i, oge: null })) // ekrandaki liste, bitenler diske de yazılır
const kapananlar = [...veri.kapananPen]
let imSurum = 1
let ikonSurum = 1
const izinler = new Map()

const bul = (id) => sekmeler.find((s) => s.id === id)
const host = (url) => { try { return new URL(url).hostname } catch { return '' } }
// Eklentilerin kendi sayfaları da sekmede açılabilir.
const sayfaMi = (url) => webMi(url) || /^(chrome-extension:\/\/|file:\/\/\/)/.test(url || '')
const canli = (s) => !!s?.view?.webContents && !s.view.webContents.isDestroyed()
// Sekme ya da panel uygulaması
const wcSekmesi = (wc) => sekmeler.find((s) => canli(s) && s.view.webContents === wc) || eglence.bul(wc) || siteSayfalari.get(wc)

// ---------- Çerezler ----------
// Tam engellemede yalnızca kullanıcının izin verdiği sitelerin (kök alan adı) çerezleri yaşar.
// Giriş sayfası açılan ailenin çerezleri Pusula kapanana kadar yaşar: giriş, çerez baştan yazılmadıysa yarıda hata verir.
const cerezGecici = new Set()
const cerezRed = new Set() // kullanıcının geçici izni de istemediği siteler
const cerezliMi = (k) => veri.cerezli.includes(k) || cerezGecici.has(k)
const cerezSerbest = (url) => !veri.ayarlar.cerezEngelle || cerezliMi(kalkan.kok(url))
function girisBasladi(url) {
  const k = girisMi(url) && kalkan.kok(url)
  if (k && veri.ayarlar.cerezEngelle && !cerezliMi(k) && !cerezRed.has(k)) aile(k).forEach((x) => cerezGecici.add(x))
}
function cerezAyikla(ses, c, serbest = cerezSerbest) {
  const url = `http${c.secure ? 's' : ''}://${c.domain.replace(/^\./, '')}${c.path}`
  return serbest(url) ? null : ses.cookies.remove(url, c.name).catch(() => {})
}
async function cerezSupur() {
  for (const p of BOLUMLER) {
    const ses = session.fromPartition(p)
    await Promise.all((await ses.cookies.get({})).map((c) => cerezAyikla(ses, c)))
  }
}

// ---------- VPN ----------
// En çok 10 saniye. Liste gelmezse sayfa yine de açılır.
const listeBekle = async () => { const son = Date.now() + 10000; while (kalkan.durum() === 'yukleniyor' && Date.now() < son) await new Promise((r) => setTimeout(r, 50)) }
const listeGetir = (url) => session.fromPartition(NORMAL).fetch(url)
const vpnSite = (url) => { const u = String(url || '').replace(/^view-source:/, '').replace(/^ws/i, 'http'); return webMi(u) && veri.vpnSiteler.includes(kalkan.kok(u)) }
const bolumu = (s) => (s.pdf ? pdf.BOLUM : s.gizli ? (s.vpnli ? GIZLI_VPN : GIZLI) : (s.vpnli ? NORMAL_VPN : NORMAL))
const vekilli = new WeakSet() // siteye özel VPN'i açık oturumlar
const vpnli = (ses) => veri.ayarlar.vpn || vekilli.has(ses)
async function vekilKur(ses, url, hep = false) {
  const ozel = hep || vpnSite(url)
  const eski = vpnli(ses)
  if (ozel) vekilli.add(ses); else vekilli.delete(ses)
  await ses.setProxy(vpnli(ses) ? { proxyRules: await vpn.adres() } : { mode: 'system' })
  if (eski !== vpnli(ses) || vpnli(ses)) await ses.closeAllConnections()
}
const torGerek = () => veri.ayarlar.vpn || sekmeler.some((s) => s.vpnli && canli(s)) || eglence.canlilar().some((c) => vekilli.has(c.view.webContents.session)) || siteUyg.sayfalar().some((w) => vekilli.has(w.session))
let torBosta = null
// Tor yalnızca gerekince çalışır, son VPN sayfası kapandıktan iki dakika sonra durur.
function torAyarla(baslat) {
  if (torGerek()) { clearTimeout(torBosta); torBosta = null; if (baslat && ['kapali', 'hata'].includes(vpn.durum().ad)) vpn.ac(veri.vpnYolu) }
  else if (vpn.durum().ad !== 'kapali') torBosta ??= setTimeout(() => { torBosta = null; if (!torGerek()) vpn.kapat() }, 120000)
}
async function vpnUygula() {
  await Promise.all([[session.defaultSession, false], ...BOLUMLER.map((p) => [session.fromPartition(p), p === NORMAL_VPN || p === GIZLI_VPN])].map(([ses, hep]) => vekilKur(ses, '', hep)))
  await eglence.vekilYenile()
  if (torGerek()) torAyarla(true)
  else await vpn.kapat()
  for (const s of [...sekmeler, ...eglence.canlilar()]) if (canli(s)) webrtcAyarla(s.view.webContents)
}
const webrtcAyarla = (wc) => wc.setWebRTCIPHandlingPolicy(vpnli(wc.session) ? 'disable_non_proxied_udp' : 'default_public_interface_only')
let vpnOnceki = 'kapali'
vpn.dinle((d) => {
  if (d.ad === 'bagli' && vpnOnceki !== 'bagli') {
    veri.vpnYolu = d.yol
    for (const s of sekmeler) if (s.hata && canli(s)) git(s, s.url, false, true)
    eglence.yenidenDene()
    if (!kalkan.guncel()) kalkan.yukle(listeGetir).then(bildir)
  }
  if (d.ad === 'hata') olay('not', 'VPN bağlanamadı. Gerçek IP adresin görünmesin diye sayfalar açılmıyor.')
  vpnOnceki = d.ad
  bildir()
})

// ---------- Oturumlar ----------
const IZIN_ADI = {
  media: 'kamera veya mikrofonunu kullanmak', geolocation: 'konumunu öğrenmek',
  notifications: 'bildirim göndermek', midi: 'MIDI cihazlarına erişmek',
  'clipboard-read': 'panonu okumak', popup: 'pop-up açmak'
}
const SERBEST = new Set(['fullscreen', 'pointerLock', 'clipboard-sanitized-write'])

// Bağlantı bilgisayardaki bir uygulamayı açmak istiyor. Karar siteye göre saklanır, gizli sekmedeki kapanınca unutulur.
function disariAc(wc, url) {
  const s = wcSekmesi(wc), site = host(wc.getURL()) || host(wc.opener?.url), gizli = !!s?.gizli, k = (izin) => `${gizli}|${site}|${izin}`
  const pen = s?.pen || su(), w = s ? null : BrowserWindow.fromWebContents(wc)
  return disari.ac({ url, site, not: (m) => ic(pen, not, m), sor: (v) => camSor(pen, v, w), one: () => { const h = penler.includes(pen) ? pen.win : null; if (h && !h.isDestroyed()) h.focus() },
    izinli: (i) => !!site && (gizli ? izinler.get(k(i)) : veri.siteIzin[k(i)]) === true,
    izinYaz: (i) => { if (!site) return; if (gizli) izinler.set(k(i), true); else { veri.siteIzin[k(i)] = true; kaydet() } } })
}
// Bütün sorular camda sorulur, aynı anda bir tane. Cam görünmüyorsa (tam ekran, kendi penceresindeki uygulama) Windows kutusu açılır.
async function camSor(pen, v, pencere = null) {
  const p = pen || su(), w = pencere && !pencereler.bul(pencere) ? pencere : null, once = p.soruSira
  let bitti
  p.soruSira = new Promise((r) => { bitti = r })
  try {
    await once
    return await new Promise((coz, red) => {
      if (!w && p.cam.kart('soru', { tur: 'soru', veri: v, kapaninca: (c) => coz(c || {}) })) return
      const ust = w || (p.win && !p.win.isDestroyed() ? p.win : null), oz = { type: 'question', title: 'Pusula', buttons: [v.evet, v.hayir || 'Vazgeç'], defaultId: 1, cancelId: 1, noLink: true, message: v.baslik, detail: v.alt || '', ...(v.sorma ? { checkboxLabel: v.sorma } : {}) }
      dialog.showMessageBox(...(ust ? [ust] : []), oz).then((r) => coz({ evet: r.response === 0, sorma: r.checkboxChecked }), red)
    })
  } finally { bitti() }
}

// Gizlilik özeti: yalnızca engellenen izleyicilerin adı sayılır, hangi sitede çıktıkları yazılmaz.
const gunAdi = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
function engelSay(url, gizli) {
  const g = veri.engel[gunAdi()] ??= { n: 0, k: {} }
  g.n++
  const k = gizli !== true && kalkan.kok(url)
  if (k && (g.k[k] || Object.keys(g.k).length < 60)) g.k[k] = (g.k[k] || 0) + 1
  const l = Object.keys(veri.engel); if (l.length > 28) delete veri.engel[l.sort()[0]]
  kaydet('engel')
}
function engelOzet() {
  const t = {}, gunler = Array.from({ length: 7 }, (_, i) => { const ad = gunAdi(Date.now() - (6 - i) * 864e5), g = veri.engel[ad]; for (const [k, n] of Object.entries(g?.k || {})) t[k] = (t[k] || 0) + n; return { ad, n: g?.n || 0 } })
  return { gunler, toplam: gunler.reduce((a, g) => a + g.n, 0), kim: Object.entries(t).sort((a, b) => b[1] - a[1]).slice(0, 5), cesit: Object.keys(t).length }
}

function oturumKur(ses, gizli, serbest = cerezSerbest) {
  ses.webRequest.onBeforeRequest(async (d, cb) => {
    if (d.resourceType === 'mainFrame') girisBasladi(d.url)
    // Yalnızca VPN ile açılacak siteye bu oturumdan tek istek bile gitmez, sekme VPN oturumuna taşınır.
    if (!vekilli.has(ses) && vpnSite(d.url)) {
      const t = d.resourceType === 'mainFrame' && d.webContents && sekmeler.find((x) => canli(x) && x.view.webContents === d.webContents)
      if (t) { cb({ cancel: true }); setImmediate(() => { if (canli(t) && t.view.webContents === d.webContents) sekmeDegistir(t, d.url, true) }); return }
      if (!veri.ayarlar.vpn) return cb({ cancel: true })
    }
    // İlk açılışta liste inerken sayfa istekleri bekler, yoksa reklamlar arada kaçar.
    if (d.webContents && veri.ayarlar.kalkan && webMi(d.url) && kalkan.durum() === 'yukleniyor') await listeBekle()
    if (!veri.ayarlar.kalkan || d.resourceType === 'mainFrame' || !webMi(d.url)) return cb({})
    const s = d.webContents && wcSekmesi(d.webContents)
    const sayfa = s?.url || d.referrer
    if (veri.kalkansiz.includes(host(sayfa)) || girisMi(sayfa)) return cb({}) // giriş sayfasında reklam olmaz, engel girişi bozabilir
    let sonuc = null
    try { sonuc = kalkan.denetle(d, sayfa) } catch (e) { console.error('Kalkan', e.message) }
    if (sonuc) engelSay(d.url, gizli)
    if (sonuc && s) { s.engellenen++; bildir() }
    cb(sonuc || {})
  })
  ses.webRequest.onBeforeSendHeaders((d, cb) => {
    // Google giriş sayfasında tarayıcının kendini açıkça tanıtmasını ve başlık eklememesini şart koşuyor.
    const b = googleGiris(d.url) ? { ...d.requestHeaders, 'User-Agent': TAM_KIMLIK } : { ...d.requestHeaders, 'Sec-GPC': '1', DNT: '1' }
    if (!serbest(d.url)) for (const k of Object.keys(b)) if (k.toLowerCase() === 'cookie') delete b[k]
    cb({ requestHeaders: b })
  })
  ses.webRequest.onHeadersReceived((d, cb) => {
    if (d.resourceType === 'mainFrame' && d.webContents && Object.entries(d.responseHeaders || {}).some(([k, v]) => k.toLowerCase() === 'content-type' && /^application\/pdf/i.test(v[0]))) { const t = wcSekmesi(d.webContents); if (t) { t.pdfMi = true; bildir() } }
    if (serbest(d.url)) return cb({})
    const b = { ...d.responseHeaders }
    for (const k of Object.keys(b)) if (k.toLowerCase() === 'set-cookie') delete b[k]
    cb({ responseHeaders: b })
  })
  // Sayfanın JavaScript ile yazdığı çerezler başlıklardan geçmez, yazıldığı anda silinir.
  ses.cookies.on('changed', (_e, c, _n, silindiMi) => { if (!silindiMi) cerezAyikla(ses, c, serbest) })

  const anahtar = (kaynak, izin) => `${gizli}|${host(kaynak)}|${izin}`
  // Normal sekmelerdeki karar saklanır, gizli sekmelerinki kapanınca unutulur.
  const izinAl = (kaynak, izin) => (gizli === true ? izinler.get(anahtar(kaynak, izin)) : veri.siteIzin[anahtar(kaynak, izin)])
  // Cam arayüz açık sekmenin görüntüsünü alabilsin. İzin yakalanan sayfa adına istenir, yalnızca cam o sayfayı istediği anda verilir.
  const camMi = (wc, izin) => izin === 'display-capture' && (penler.some((p) => p.cam.bekleniyor(wc)) || isci.bekleniyor(wc))
  ses.setPermissionCheckHandler((wc, izin, kaynak) => SERBEST.has(izin) || camMi(wc, izin) || izinAl(kaynak, izin) === true)
  ses.setPermissionRequestHandler(async (wc, izin, cb, ayrinti) => {
    if (SERBEST.has(izin) || camMi(wc, izin)) return cb(true)
    if (izin === 'openExternal') { cb(false); return disariAc(wc, ayrinti.externalURL) }
    if (!IZIN_ADI[izin]) return cb(false)
    const kaynak = ayrinti.requestingUrl || wc.getURL()
    const k = anahtar(kaynak, izin)
    const eski = izinAl(kaynak, izin)
    if (eski !== undefined) return cb(eski)
    const { evet } = await camSor(wcSekmesi(wc)?.pen, { ikon: { media: 'kamera', notifications: 'zil', geolocation: 'konum', 'clipboard-read': 'kopya' }[izin] || 'kilit', baslik: `${host(kaynak) || 'Bu site'} ${IZIN_ADI[izin]} istiyor`, alt: 'Kararını sonra camdaki site simgesinden değiştirebilirsin.', evet: 'İzin ver', hayir: 'Engelle' }, wcSekmesi(wc) ? null : BrowserWindow.fromWebContents(wc))
    if (evet !== undefined) { if (gizli === true) izinler.set(k, evet); else { veri.siteIzin[k] = evet; kaydet() } }
    cb(!!evet)
  })

  ses.on('will-download', (_e, oge, wc) => ic(wcSekmesi(wc)?.pen, indir, oge))
  function indir(oge) {
    const kayit = { id: Date.now() + '-' + ++sayac, oge, ad: oge.getFilename(), durum: 'suruyor', alinan: 0, toplam: oge.getTotalBytes(), yol: '', url: gizli === true ? '' : oge.getURL(), gizli: gizli === true, vpnli: vekilli.has(ses) }
    if (!veri.ayarlar.indirmeSor && !oge.getSavePath()) oge.setSavePath(bosYol(indirmeYeri(), kayit.ad))
    indirmeler.unshift(kayit)
    if (!Pn.katman.acikTur()) not(`${kayit.ad} indiriliyor.`)
    const guncelle = () => {
      Object.assign(kayit, { alinan: oge.getReceivedBytes(), toplam: oge.getTotalBytes(), yol: oge.getSavePath(), bekliyor: oge.isPaused() })
      if (kayit.yol) kayit.ad = path.basename(kayit.yol)
      bildir()
    }
    oge.on('updated', guncelle)
    oge.once('done', (_e2, durum) => {
      guncelle()
      kayit.durum = { completed: 'bitti', cancelled: 'iptal' }[durum] || 'hata'
      kayit.oge = null
      indirmeSakla()
      if (kayit.durum === 'bitti') not(`${kayit.ad} indirildi.`)
      if (kayit.durum === 'hata') not(`${kayit.ad} indirilemedi.`)
      bildir()
    })
    bildir()
  }
}
const indirmeYeri = () => (veri.ayarlar.indirmeYeri && fs.existsSync(veri.ayarlar.indirmeYeri) ? veri.ayarlar.indirmeYeri : app.getPath('downloads'))

const indirmeSakla = () => { veri.indirmeler = indirmeler.filter((i) => i.durum !== 'suruyor' && !i.gizli).slice(0, 100).map(({ oge, bekliyor, ...i }) => i); kaydet() }
function bosYol(klasor, ad) {
  const { name, ext } = path.parse(ad || 'dosya')
  let y = path.join(klasor, name + ext)
  for (let i = 1; fs.existsSync(y) || indirmeler.some((x) => x.durum === 'suruyor' && x.yol === y); i++) y = path.join(klasor, `${name} (${i})${ext}`)
  return y
}

// ---------- Sekmeler ----------
function sekmeAc({ grup = 0, url = '', gizli = false, yanina = null, sec = true, baslik = '', view = null, alan = null, sabit = false, vpnli = false, pdf = null } = {}) {
  const pen = bul(yanina)?.pen || su()
  if (pen !== su()) return ic(pen, sekmeAc, arguments[0])
  gizli ||= pen.gizli
  const s = {
    id: ++sayac, pen, url, baslik, gizli, grup, resim: 0, kucul: false, alan: alan || bul(yanina)?.alan || Pn.alan, sabit, vpnli, pdf, pdfMi: false, yakin: 100, pip: false, view: null, ikon: '', yukleniyor: false, hata: '',
    engellenen: 0, sessiz: false, sesli: false, geri: false, ileri: false,
    uykuda: !view && !!url, kayit: null, kirli: 0, sonKullanim: Date.now()
  }
  const i = yanina ? sekmeler.findIndex((x) => x.id === yanina) : -1
  if (i >= 0) sekmeler.splice(i + 1, 0, s)
  else sekmeler.push(s)
  if (view) viewBagla(s, view)
  if (sec) sekmeSec(s.id)
  bildir()
  return s
}

// Yeni sayfa süreci bir saniyeden uzun sürede açılabiliyor. Başlangıç sayfası açıkken bir tane hazır bekler, site hemen gelir.
let sicak = null, sicakZaman = null
const SAYFA = { sandbox: true, contextIsolation: true, nodeIntegration: false, plugins: true }
function sicakBirak() { const v = sicak; sicak = null; if (v?.webContents && !v.webContents.isDestroyed()) v.webContents.close() }
function sicakBak() {
  sicakZaman = null
  const gerek = penler.some((p) => { const s = !p.gizli && !p.kapaniyor && bul(p.aktif); return s && !s.url && !s.gizli })
  if (!gerek || bellek.durum().toplam > veri.ayarlar.ramSinir * 0.85) return sicakBirak()
  if (sicak) return
  const v = sicak = new WebContentsView({ webPreferences: { partition: NORMAL, ...SAYFA } }), c = v.webContents
  c.once('render-process-gone', () => { if (sicak === v) sicakBirak() })
  c.loadURL('about:blank').then(() => c.once('did-navigate', () => c.navigationHistory.clear())).catch(() => {}) // boş sayfa geri düğmesinde görünmesin
}
const sicakAl = () => { const v = sicak; if (!v || v.webContents.isDestroyed() || v.webContents.isLoading()) return null; sicak = null; return v }

function viewHazirla(s) {
  if (canli(s)) return
  if (s.pen !== su()) return penler.includes(s.pen) && ic(s.pen, viewHazirla, s)
  s.uykuda = false
  if (!s.pdf && vpnSite(s.url)) s.vpnli = true
  viewBagla(s, (!s.pdf && !s.kayit && bolumu(s) === NORMAL && sicakAl()) || new WebContentsView({
    webPreferences: { partition: bolumu(s), ...SAYFA, ...(s.pdf ? { preload: pdf.PRELOAD } : {}) }
  }))
  if (s.vpnli) torAyarla(true)
  const k = s.kayit
  s.kayit = null
  const y = s.kaydirma
  if (k?.entries.length) {
    s.uyaniyor = !s.tasindi
    s.tasindi = false
    if (y > 0) s.view.webContents.once('did-stop-loading', () => { if (canli(s)) s.view.webContents.executeJavaScript(`scrollY < 5 && scrollTo({ top: ${Number(y)}, behavior: 'instant' })`).catch(() => {}) })
    s.view.webContents.navigationHistory.restore(k).catch(() => {})
  }
  else if (s.url) s.view.webContents.loadURL(s.pdf ? pdf.ADRES : s.url).catch(() => {})
}

// Siteler arka planda "service worker" bırakır; sekme uyusa da her biri ayrı süreçte onlarca MB tutar.
// Açık sekmesi kalmayan sitelerinkini durdurur. Kayıtları silinmez, site açılınca kendiliğinden başlar. Eklentilerinkine dokunulmaz.
async function iscileriDurdur(wc) {
  const koken = (u) => { try { return new URL(u).origin } catch { return '' } }
  const acik = new Set(sekmeler.filter((x) => canli(x) && x.view.webContents !== wc && x.view.webContents.session === wc.session).map((x) => koken(x.view.webContents.getURL())))
  const durmali = (u) => /^https?:/.test(u) && !acik.has(koken(u))
  if (!Object.values(wc.session.serviceWorkers.getAllRunning()).some((i) => durmali(i.scope)) || wc.debugger.isAttached()) return
  try {
    wc.debugger.attach('1.3')
    // Sürüm numarası Electron'un listesindekiyle her zaman aynı değil, bu yüzden bildirimden okunur.
    const surum = new Map()
    wc.debugger.on('message', (_e, ad, v) => { if (ad === 'ServiceWorker.workerVersionUpdated') for (const x of v.versions) surum.set(x.versionId, x) })
    // Sayfa dondurulmazsa durdurulan işçiyi hemen yeniden başlatabiliyor.
    const is = wc.debugger.sendCommand('Page.setWebLifecycleState', { state: 'frozen' }).catch(() => {})
      .then(() => wc.debugger.sendCommand('ServiceWorker.enable'))
      .then(() => new Promise((t) => setTimeout(t, 60)))
      .then(() => Promise.allSettled([...surum.values()].filter((x) => x.runningStatus !== 'stopped' && durmali(x.scriptURL)).map((x) => wc.debugger.sendCommand('ServiceWorker.stopWorker', { versionId: x.versionId }))))
    await Promise.race([is, new Promise((t) => setTimeout(t, 600))])
  } catch {}
}
const isciyleKapat = (wc) => iscileriDurdur(wc).catch(() => {}).finally(() => { if (!wc.isDestroyed()) wc.close() })

// Sayfanın sürecini kapatır, sekme geçmişi ve kaydırma konumuyla yerinde kalır.
async function sekmeUyut(s) {
  if (!canli(s) || s.uyuyor || !s.url || s.pip || s.pdf?.kirli || s.view.webContents.isDevToolsOpened()) return
  s.uyuyor = true
  const y = await Promise.race([s.view.webContents.executeJavaScript('Math.round(scrollY)').catch(() => null), new Promise((t) => setTimeout(t, 250, null))])
  s.uyuyor = false
  // Beklerken seçilmiş ya da kapanmış olabilir.
  if (!canli(s) || gorunurMu(s)) return
  if (Number.isFinite(y)) s.kaydirma = y
  const n = s.view.webContents.navigationHistory
  s.kayit = s.hata ? null : { entries: n.getAllEntries(), index: n.getActiveIndex() }
  const v = s.view
  s.view = null
  Object.assign(s, { uykuda: true, yukleniyor: false, sesli: false })
  s.pen.win?.contentView.removeChildView(v)
  isciyleKapat(v.webContents)
  bildir()
}

const eklentili = (s) => !s.gizli && !s.vpnli && !s.pdf

// Oturumu değişen sekmenin sayfasını yenisiyle değiştirir (VPN oturumuna geçiş ve dönüş). Geri düğmesi çalışmayı sürdürür.
function sekmeDegistir(s, url, yeniVpnli) {
  if (s.pen !== su()) return penler.includes(s.pen) && ic(s.pen, sekmeDegistir, s, url, yeniVpnli)
  const v = s.view, n = canli(s) ? v.webContents.navigationHistory : null
  const eski = n && !s.pdf ? n.getAllEntries().slice(0, n.getActiveIndex() + 1) : []
  if (eski.at(-1)?.url === url) eski.pop()
  s.view = null
  if (Pn.tamEkran === s.id) { Pn.tamEkran = null; Pn.win.setFullScreen(false) }
  if (v) { Pn.win.contentView.removeChildView(v); if (!v.webContents.isDestroyed()) { v.webContents.setAudioMuted(true); isciyleKapat(v.webContents) } }
  Object.assign(s, { url, vpnli: yeniVpnli, pdf: null, pdfMi: false, hata: '', yukleniyor: false, sesli: false, pip: false, kaydirma: 0, engellenen: 0, uykuda: true, tasindi: eski.length > 0, kayit: eski.length ? { entries: [...eski, { url, title: '' }], index: eski.length } : null })
  if (gorunenler().includes(s.id)) { viewHazirla(s); if (Pn.aktif === s.id) s.view.webContents.focus() }
  bildir()
}

function viewBagla(s, view) {
  s.view = view
  view.setVisible(false)
  Pn.win.contentView.addChildView(view)
  const wc = view.webContents
  if (eklentili(s)) eklentiler.sekmeEkle(wc)
  webrtcAyarla(wc)

  let ikonHost = ''
  // Sekmenin sayfası değiştiyse eskisinin olayları dikkate alınmaz.
  const dinle = (ad, f) => wc.on(ad, (...a) => { if (s.view === view) return ic(s.pen, f, ...a) })
  const tazele = () => {
    if (wc.isDestroyed()) return
    s.geri = wc.navigationHistory.canGoBack()
    s.ileri = wc.navigationHistory.canGoForward()
    bildir()
  }
  dinle('did-start-loading', () => { s.yukleniyor = true; tazele() })
  dinle('did-stop-loading', () => { s.yukleniyor = false; setTimeout(() => onizle(s), 900); if (!s.baslik && !s.hata && !wc.isDestroyed()) s.baslik = wc.getTitle(); tazele() })
  dinle('media-started-playing', () => { if (s.odakta) { s.odakta = false; odakSus(s) } })
  dinle('did-start-navigation', (d) => {
    if (!d.isMainFrame || d.isSameDocument) return
    s.hata = ''
    s.engellenen = 0
    s.pdfMi = false
    if (sayfaMi(d.url) && !s.url.startsWith('view-source:')) s.url = d.url
    tazele()
  })
  dinle('did-navigate', (_e, url) => {
    video.sponsor(wc, url)
    s.odakta = false; if (webMi(url)) s.url = url; odakSus(s)
    if (Pn.aktif === s.id) oneriKapat()
    gezintiGecisi(s, 420)
    if (s.suda && Pn.aktif === s.id) { s.suda = false; const p = su(); setTimeout(() => p.cam?.yolla('gecisBas'), 220) }
    if (host(url) !== ikonHost) { s.ikon = ''; ikonHost = host(url) }
    if (wc.getURL().startsWith('view-source:')) s.url = wc.getURL()
    else if (sayfaMi(url)) s.url = url
    s.baslik = ''
    s.kirli = 0
    s.pip = false
    s.yakin = Math.round(wc.getZoomFactor() * 100)
    s.kaydirma = 0; s.kucul = false
    if (s.uyaniyor) { s.uyaniyor = false; return tazele() }
    gecmiseEkle(s)
    tazele()
  })
  dinle('did-navigate-in-page', (_e, url, ana) => {
    if (ana) video.sponsor(wc, url)
    if (!ana || !webMi(url)) return
    gezintiGecisi(s, 160)
    s.url = url
    gecmiseEkle(s)
    tazele()
  })
  dinle('page-title-updated', (_e, baslik) => {
    s.baslik = baslik
    if (!s.gizli && veri.gecmis[0]?.url === s.url) { veri.gecmis[0].baslik = baslik; kaydet('gecmis') }
    bildir()
  })
  dinle('page-favicon-updated', (_e, l) => { s.ikon = l.find((u) => /^(https:|data:image)/.test(u)) || ''; ikonSakla(s, wc.session); bildir() })
  dinle('did-fail-load', (_e, kod, aciklama, url, ana) => {
    if (!ana || kod === -3 || (kod === -20 && vpnSite(url) && !s.vpnli)) return
    s.hata = hataMetni(kod, aciklama, s.vpnli)
    s.yukleniyor = false
    if (webMi(url)) s.url = url
    tazele()
  })
  dinle('render-process-gone', (_e, d) => { if (d.reason !== 'clean-exit') { s.hata = 'Sayfa beklenmedik şekilde kapandı.'; bildir() } })
  dinle('dom-ready', () => { if (Pn.aktif === s.id) { const p = su(); setTimeout(() => p.cam?.yolla('gecisBas'), 70) } reklamGizle(s); cevir.yuklendi(s); if (imlecAcik) imlecKur(s) })
  dinle('audio-state-changed', (e) => { s.sesli = e.audible; bildir() })
  dinle('focus', () => { if (Pn.aktif !== s.id && gorunenler().includes(s.id)) { Pn.aktif = s.id; bildir() } })
  dinle('found-in-page', (_e, r) => olay('bulundu', { sira: r.activeMatchOrdinal, toplam: r.matches }))
  dinle('enter-html-full-screen', () => { Pn.tamEkran = s.id; Pn.win.setFullScreen(true); yerlestir(); oturt(); ses.tamEkran() })
  dinle('leave-html-full-screen', () => { Pn.tamEkran = null; Pn.win.setFullScreen(false); yerlestir(); oturt(); ses.tamEkran() })
  dinle('context-menu', (_e, p) => sagMenu(s, p))
  wc.on('will-prevent-unload', (e) => {
    if (s.view !== view) return e.preventDefault()
    const c = dialog.showMessageBoxSync(s.pen.win, { type: 'question', buttons: ['Sayfadan ayrıl', 'Kal'], defaultId: 1, cancelId: 1, noLink: true, message: 'Bu sayfadan ayrılmak istiyor musun?', detail: 'Yazdıkların kaydedilmemiş olabilir.' })
    if (c === 0) e.preventDefault()
  })
  dinle('zoom-changed', (_e, yon) => KOMUT.yakinlik(yon === 'in' ? 0.5 : -0.5))
  wc.on('destroyed', () => { if (!s.pen.kapaniyor && bul(s.id) && s.view === view) sekmeKapat(s.id) })
  wc.on('will-navigate', (e) => { if (s.pdf || !(/^(https?|about|blob|data|chrome-extension):/i.test(e.url) || disari.disariMi(e.url) || (/^file:/i.test(e.url) && /^file:/i.test(wc.getURL())))) e.preventDefault() })
  acilir.izle(wc)
  wc.setWindowOpenHandler(({ url, disposition, features }) => {
    if (s.pdf) { if (webMi(url)) sekmeAc({ url, gizli: s.gizli, yanina: s.id }); return { action: 'deny' } }
    if (disari.disariMi(url)) { disariAc(wc, url); return { action: 'deny' } }
    if (url && !/^(https?:|about:blank|blob:|chrome-extension:)/i.test(url)) return { action: 'deny' }
    if (webMi(url) && kalkanAcik(s) && kalkan.denetle({ id: 0, resourceType: 'subFrame', url }, s.url)) { s.engellenen++; bildir(); return { action: 'deny' } }
    if (!acilir.hakVar(wc) && veri.ayarlar.popupEngel && webMi(s.url) && !popupIzni(s)) { popupDurdu(s, url); return { action: 'deny' } }
    return {
      action: 'allow',
      createWindow: (secenek) => {
        const yeni = new WebContentsView(secenek), acan = s.url, y = { url: sayfaMi(url) ? url : '', gizli: s.gizli, vpnli: s.vpnli, view: yeni }
        // Shift ile tıklanan bağlantı yeni pencerede açılır. Boyutu verilmiş açılır pencereler sekme olur.
        if (disposition === 'new-window' && !features) ic(pencereAc({ gizli: s.pen.gizli, ust: s.pen }), sekmeAc, y)
        else sekmeAc({ ...y, yanina: s.id, sec: disposition !== 'background-tab' })
        // Boş açılıp sonra reklama giden pencere de kapanır.
        if (!webMi(url) && kalkanAcik(s)) {
          const bak = (e) => { if (!e.isMainFrame || !webMi(e.url)) return; yeni.webContents.off('did-start-navigation', bak); if (kalkan.denetle({ id: 0, resourceType: 'subFrame', url: e.url }, acan)) { s.engellenen++; setImmediate(() => { if (!yeni.webContents.isDestroyed()) yeni.webContents.close() }) } }
          yeni.webContents.on('did-start-navigation', bak)
        }
        return yeni.webContents
      }
    }
  })
}

const popupAnahtar = (s) => `${s.gizli}|${host(s.url)}|popup`
const popupIzni = (s) => (s.gizli ? izinler.get(popupAnahtar(s)) : veri.siteIzin[popupAnahtar(s)]) === true
// Engellenince sağ üstte küçük bir kutu çıkar: bir kez aç ya da bu sitede hep izin ver.
function popupDurdu(s, url) {
  s.engellenen++; bildir()
  const p = s.pen, k = p.popup
  if (!gorunurMu(s)) return
  const adet = k?.s === s && k.site === host(s.url) ? k.adet + 1 : 1, b = p.popup = { s, site: host(s.url), adet, url: webMi(url) ? url : k?.s === s ? k.url : '' }
  const oldu = p.cam.kart('popup', { tur: 'popup', sagda: true, sure: 9000, veri: { site: b.site, adet, url: b.url, hedef: host(b.url) }, kapaninca: (c) => {
    if (p.popup !== b) return
    p.popup = null
    if (!c || !bul(s.id)) return
    if (c.izin) { if (s.gizli) izinler.set(popupAnahtar(s), true); else { veri.siteIzin[popupAnahtar(s)] = true; kaydet() } }
    if (b.url && (c.ac || c.izin)) ic(p, sekmeAc, { url: b.url, gizli: s.gizli, vpnli: s.vpnli, yanina: s.id })
    bildir()
  } })
  if (!oldu) { p.popup = null; ic(p, not, `${b.site} pop-up açmak istedi, engellendi.`) }
}

const kalkanAcik = (s) => !s.pdf && veri.ayarlar.kalkan && webMi(s.url) && !veri.kalkansiz.includes(host(s.url))

function reklamGizle(s) {
  if (!kalkanAcik(s)) return
  try {
    const css = kalkan.gizleme(s.url).styles
    if (css) s.view.webContents.insertCSS(css, { cssOrigin: 'user' }).catch(() => {})
  } catch (e) { console.error('Gizleme', e.message) }
}

function hataMetni(kod, aciklama, ozel = false) {
  const acik = veri.ayarlar.vpn || ozel
  if (acik && (vpn.durum().ad !== 'bagli' || [-120, -121, -130, -111].includes(kod))) return vpn.durum().ad === 'bagli' ? 'Site VPN üzerinden açılamadı. Bazı siteler Tor bağlantılarını engeller.' : 'VPN henüz bağlı değil. Bağlanınca sayfa kendiliğinden açılacak.'
  if (kod === -105 || kod === -137) return 'Bu adres bulunamadı. Yazımını kontrol et.'
  if (kod === -106) return 'İnternet bağlantısı yok.'
  if (kod === -102) return 'Site bağlantıyı kabul etmedi.'
  if (kod === -118 || kod === -7) return 'Site çok geç yanıt verdi.' + (acik ? '' : ' Bağlantında engellenmiş olabilir, VPN açıkken yeniden dene.')
  if (kod <= -200 && kod > -300) return 'Sitenin güvenlik sertifikası geçersiz. Bağlantı güvenli olmadığı için sayfa açılmadı.'
  return `Sayfa açılamadı (${aciklama || kod}).`
}

// Sekme kartlarındaki küçük resimler. Yalnızca bellekte durur.
const resimler = new Map()
async function onizle(s) {
  if (!canli(s) || !s.url || s.hata || !s.view.getVisible()) return
  const g = await s.view.webContents.capturePage().catch(() => null)
  if (!g || g.isEmpty() || !bul(s.id)) return
  resimler.set(s.id, 'data:image/jpeg;base64,' + g.resize({ width: 364, quality: 'good' }).toJPEG(72).toString('base64'))
  s.resim++
  bildir()
}
// Kenarda tek sekme kalan grup dağılır.
const grupTemizle = () => { for (const s of sekmeler) if (s.grup && !sekmeler.some((x) => x !== s && x.grup === s.grup)) s.grup = 0 }

const gorunurMu = (s) => ic(s.pen, gorunenler).includes(s.id)
const gorunenler = () => Pn.bolme && [Pn.bolme.sol, Pn.bolme.sag].includes(Pn.aktif) ? [Pn.bolme.sol, Pn.bolme.sag] : [Pn.aktif]

// Simgeler bir kez indirilip saklanır: başlangıç sayfası ve öneriler açılırken sitelere istek gitmez.
async function ikonSakla(s, ses) {
  const h = host(s.url).replace(/^www\./, '')
  if (s.gizli || !h || veri.ikonlar[h] || !/^https:/.test(s.ikon)) return
  try {
    const y = await ses.fetch(s.ikon)
    const tur = (y.headers.get('content-type') || '').split(';')[0], b = Buffer.from(await y.arrayBuffer())
    if (!y.ok || !tur.startsWith('image/') || b.length > 24000) return
    const l = Object.keys(veri.ikonlar)
    if (l.length >= 250) { const kalsin = new Set([...veri.hizli, ...veri.yerImleri].map((x) => host(x.url).replace(/^www\./, ''))); delete veri.ikonlar[l.find((k) => !kalsin.has(k)) || l[0]] }
    veri.ikonlar[h] = `data:${tur};base64,${b.toString('base64')}`
    ikonSurum++
    kaydet('ikonlar'); bildir()
  } catch {}
}

// ---------- Çalışma alanları ----------
// Sabitlenenler her zaman başta durur.
const alanSekmeleri = (id = Pn.alan) => sekmeler.filter((s) => s.pen === su() && s.alan === id).sort((a, b) => !!b.sabit - !!a.sabit)
function alanSec(id) {
  if (!veri.alanlar.some((a) => a.id === id)) return
  const son = bul(Pn.alanSon.get(id)), l = alanSekmeleri(id)
  const s = son?.alan === id ? son : l.at(-1)
  if (s) sekmeSec(s.id)
  else sekmeAc({ alan: id })
}

// Yeni sayfa, imleçten büyüyen damlanın içinden görünür. Eski görüntü donana kadar sayfalar yerinde kalır.
function sekmeGecisi(ters = false, sonra = () => {}) {
  if (Pn.tamEkran || Pn.bolme) return
  const p = su(), no = ++gecisNo
  Pn.gecisBekle = Pn.cam?.gecis(() => ic(p, () => { sonra(); if (no !== p.gecisNo) return; Pn.gecisBekle = false; yerlestir(); setTimeout(() => p.cam?.yolla('gecisBas'), 50) }), ters) ? no : 0
  Pn.gecisNo = no
}
let gecisNo = 0
// Başlangıç sayfasından site açılınca: başlangıç donar, site gelince tıklanan yerden damla büyür. Dönen işlev site hazır olunca çağrılır.
function acilisGecisi(s) {
  if (Pn.aktif !== s.id || Pn.tamEkran || Pn.bolme || Pn.gecisBekle) return null
  const p = su(), no = ++gecisNo
  let dondu = false, geldi = false
  const bas = () => { if (dondu && geldi) setTimeout(() => p.cam?.yolla('gecisBas'), 90) }
  Pn.gecisBekle = Pn.cam?.gecis(() => ic(p, () => { dondu = true; if (no !== p.gecisNo) return; Pn.gecisBekle = false; yerlestir(); bas() }), false, 1600) ? no : 0
  Pn.gecisNo = no
  return Pn.gecisBekle ? () => { geldi = true; bas() } : null
}
// Geri ve ileri: sayfa değiştiği anda eskisi donar, yenisi çizilince damla büyür.
function gezin(wc, yon) {
  const s = wcSekmesi(wc), n = wc?.navigationHistory
  if (!n || !(yon < 0 ? n.canGoBack() : n.canGoForward())) return
  if (s) s.gezinti = Date.now()
  if (yon < 0) n.goBack(); else n.goForward()
}
// Yenileme: eski sayfa donar, yenisi hazır olunca su perdesi gibi yukarıdan iner.
function suIndir(s) { if (canli(s) && s.url && !Pn.tamEkran && !Pn.bolme) s.suda = !!Pn.cam?.gecis(() => {}, false, 1100, true) }
function gezintiGecisi(s, bekle) {
  const taze = Date.now() - (s.gezinti || 0) < 8000
  s.gezinti = 0
  if (!taze || Pn.aktif !== s.id || Pn.tamEkran || Pn.bolme) return
  const p = su()
  if (Pn.cam?.gecis(() => {})) setTimeout(() => p.cam?.yolla('gecisBas'), bekle)
}

function sekmeSec(id) {
  const s = bul(id)
  if (!s) return
  if (s.pen !== su()) return penler.includes(s.pen) && ic(s.pen, sekmeSec, id)
  const onceki = A()
  if (onceki !== s) oneriKapat()
  if (onceki && onceki !== s) sekmeGecisi()
  if (onceki && onceki !== s) onizle(onceki)
  if (veri.ayarlar.otoVideo && onceki && onceki !== s && onceki.sesli && !onceki.pip && canli(onceki) && !(Pn.bolme && [Pn.bolme.sol, Pn.bolme.sag].includes(id))) videoKucult(onceki, false)
  for (const g of gorunenler()) { const x = bul(g); if (x) x.sonKullanim = Date.now() }
  Pn.alan = s.alan
  if (!Pn.gizli) veri.alan = s.alan
  Pn.alanSon.set(s.alan, id)
  Pn.aktif = id
  s.sonKullanim = Date.now()
  for (const g of gorunenler()) { const x = bul(g); if (x?.url) viewHazirla(x) }
  if (canli(s) && eklentili(s)) eklentiler.sekmeSecildi(s.view.webContents)
  olay('sekmeDegisti')
  if (canli(s) && s.url) s.view.webContents.focus()
  else adreseOdaklan()
  bildir()
}

function sekmeKapat(id, zorla = false) {
  const i = sekmeler.findIndex((s) => s.id === id)
  if (i < 0) return
  if (sekmeler[i].pen !== su()) return penler.includes(sekmeler[i].pen) && ic(sekmeler[i].pen, sekmeKapat, id, zorla)
  if (sekmeler[i].pdf?.kirli && !zorla) {
    soruSor(`${sekmeler[i].pdf.ad} kaydedilmeden kapatılsın mı?`, 'Yaptığın değişiklikler kaybolur.', 'Kaydetmeden kapat').then((ok) => { if (ok) sekmeKapat(id, true) })
    return
  }
  const kardes = alanSekmeleri(sekmeler[i].alan), k = kardes.findIndex((x) => x.id === id)
  const komsu = kardes[k + 1] || kardes[k - 1]
  const [s] = sekmeler.splice(i, 1)
  resimler.delete(s.id)
  if (!s.gizli && webMi(s.url)) { const n = canli(s) && !s.hata && !s.pdf ? s.view.webContents.navigationHistory : null; kapananlar.push({ url: s.url, baslik: s.baslik, alan: s.alan, sabit: s.sabit, vpnli: s.vpnli, kaydirma: s.kaydirma, kayit: n ? { entries: n.getAllEntries(), index: n.getActiveIndex() } : s.pdf ? null : s.kayit }); if (kapananlar.length > 25) kapananlar.shift() }
  if (Pn.kapaniyor) return
  let esi = null
  if (Pn.bolme && [Pn.bolme.sol, Pn.bolme.sag].includes(id)) { esi = Pn.bolme.sol === id ? Pn.bolme.sag : Pn.bolme.sol; Pn.bolme = null }
  if (Pn.tamEkran === id) { Pn.tamEkran = null; Pn.win.setFullScreen(false) }
  // Açık sekme kapanırken sayfa imlece doğru küçülen damlada toplanır. Görüntüsü donana kadar altta durur.
  const v = s.view
  let biraktim = !v
  const birak = () => {
    if (biraktim) return
    biraktim = true
    if (s.pen.win && !s.pen.win.isDestroyed()) s.pen.win.contentView.removeChildView(v)
    if (v.webContents && !v.webContents.isDestroyed()) isciyleKapat(v.webContents)
  }
  const efektli = Pn.aktif === id && !esi && !(penler.length > 1 && !sekmeler.some((x) => x.pen === s.pen))
  ses.sekmeKapandi(s)
  if (canli(s)) v.webContents.setAudioMuted(true)
  if (efektli) sekmeGecisi(true, birak)
  if (efektli && Pn.gecisBekle) setTimeout(birak, 260); else birak()
  s.view = null
  if (s.gizli) gizliTemizle()
  if (Pn.aktif === id && !sekmeler.some((x) => x.pen === s.pen) && penler.length > 1) return s.pen.win.close() // son sekmesi kapanan pencere de kapanır
  if (Pn.aktif === id) { if (esi || komsu) sekmeSec(esi || komsu.id); else sekmeAc({ alan: veri.alanlar.some((a) => a.id === s.alan) ? s.alan : Pn.alan }) }
  bildir()
}

// Son gizli sekme kapanınca gizli oturumdan geriye bir şey kalmaz.
function gizliTemizle() {
  if (sekmeler.some((x) => x.gizli)) return
  for (const p of [GIZLI, GIZLI_VPN]) { const g = session.fromPartition(p); g.clearStorageData().catch(() => {}); g.clearCache().catch(() => {}) }
  for (const k of izinler.keys()) if (k.startsWith('true|')) izinler.delete(k)
}

function git(s, girdi, odakla = true, vpnKalsin = false) {
  if (s && s.pen !== su()) return penler.includes(s.pen) && ic(s.pen, git, s, girdi, odakla, vpnKalsin)
  const url = coz(girdi, veri.ayarlar.motor)
  if (!s || !url) return
  if (/^file:.*\.pdf$/i.test(url)) return pdf.dosyaAc(fileURLToPath(url))
  if (s.pdf?.kirli) return sekmeAc({ url, gizli: s.gizli, yanina: s.id })
  const hedef = vpnSite(url) || (vpnKalsin && s.vpnli)
  if (s.view && (hedef !== s.vpnli || s.pdf)) return sekmeDegistir(s, url, hedef)
  s.vpnli = hedef
  if (hedef) torAyarla(true)
  const ilk = !canli(s), geldi = ilk && !s.url && acilisGecisi(s)
  s.url = url
  s.hata = ''
  s.kayit = null
  s.uyaniyor = false
  if (ilk) {
    viewHazirla(s)
    if (geldi && canli(s)) { const c = s.view.webContents; c.once('dom-ready', geldi); c.on('did-fail-load', (_e, _k, _a, _u, ana) => { if (ana) geldi() }) }
  } else s.view.webContents.loadURL(url).catch(() => {})
  if (odakla) s.view.webContents.focus()
  bildir()
}

function gecmiseEkle(s) {
  if (s.gizli || !webMi(s.url) || veri.gecmis[0]?.url === s.url) return
  veri.gecmis.unshift({ url: s.url, baslik: s.baslik || '', zaman: Date.now() })
  if (veri.gecmis.length > 20000) veri.gecmis.length = 20000
  kaydet('gecmis')
}

// ---------- Yerleşim ve arayüze bildirim ----------
// Camın canlı görüntüsü sayfanın boyunu bir an kilitler. Tam ekrana geçerken ya da çıkarken sayfa eski
// boyunda kalırsa görüntü bozulur: sayfa gerçek yerine uyana kadar yeniden boyutlandırılır.
let oturtNo = 0
function oturt() {
  const p = su(), no = ++oturtNo
  const bak = async (wc) => {
    const v = [...sekmeler, ...eglence.canlilar()].find((s) => canli(s) && s.view.webContents === wc)?.view
    if (!v || !v.getVisible() || p.win.isDestroyed()) return
    const olcu = await Promise.race([wc.executeJavaScript('[innerWidth, innerHeight]').catch(() => null), new Promise((t) => setTimeout(t, 250))])
    const b = !wc.isDestroyed() && v.getBounds(), z = b && wc.getZoomFactor()
    if (no !== oturtNo || !b || !olcu || (Math.abs(olcu[0] * z - b.width) < 3 && Math.abs(olcu[1] * z - b.height) < 3)) return
    v.setBounds({ ...b, height: b.height - 1 }); v.setBounds(b)
  }
  for (const ms of [40, 160, 400, 900, 1800]) setTimeout(ic(p, () => () => {
    if (no !== oturtNo || p.win.isDestroyed()) return
    if (p.tamEkran) ic(p, yerlestir)
    for (const s of [...sekmeler, ...eglence.canlilar()]) if (s.pen === p && canli(s) && s.view.getVisible()) bak(s.view.webContents)
  }), ms)
}
function yerlestir() {
  if (!Pn.win || Pn.win.isDestroyed() || (Pn.gecisBekle && !Pn.tamEkran)) return
  for (const s of [...sekmeler, ...eglence.canlilar()]) {
    if (s.pen !== su() || !canli(s)) continue
    if (Pn.tamEkran) {
      const [width, height] = Pn.win.getContentSize()
      if (s.id === Pn.tamEkran) { s.view.setBorderRadius(0); s.view.setBounds({ x: 0, y: 0, width, height }) }
      s.view.setVisible(s.id === Pn.tamEkran)
      continue
    }
    const yuzen = eglence.acikKimlik() === s.id && eglence.yuzen(), a = yuzen ? Pn.uygYer : Pn.alanlar.find((x) => x.id === s.id)
    const goster = !!(a && s.url && !s.hata && !(typeof s.id === 'number' && odak.engelli(s.url)) && (gorunenler().includes(s.id) || eglence.acikKimlik() === s.id))
    if (goster) {
      s.view.setBorderRadius(yuzen ? 18 : a.w >= Pn.win.getContentSize()[0] - 1 ? 0 : 14)
      s.view.setBounds({ x: Math.round(a.x), y: Math.round(a.y), width: Math.round(a.w), height: Math.round(a.h) })
    }
    s.view.setVisible(goster)
    if (yuzen && goster) {
      const l = Pn.win.contentView.children, i = l.indexOf(s.view)
      if (sekmeler.some((x) => x.view && l.indexOf(x.view) > i)) { Pn.win.contentView.addChildView(s.view); Pn.katman.uste() }
    }
  }
  Pn.cam.guncelle()
}

// Büyük listeler yalnızca değişince gönderilir.
function durumYap(tam) {
  const s = A(), onek = `${s?.gizli ? 'true' : 'false'}|${host(s?.url)}|`
  const izinKaynak = s?.gizli ? Object.fromEntries(izinler) : veri.siteIzin
  const d = {
    pencere: { no: Pn.no, gizli: Pn.gizli }, digerPen: penler.filter((p) => p !== su() && p.gizli === Pn.gizli).map((p) => ({ no: p.no, ad: penAdi(p), sekmeler: sekmeler.filter((s) => s.pen === p).map(({ id, url, baslik, ikon, gizli, uykuda }) => ({ id, url, baslik, ikon, gizli, uykuda })) })),
    sekmeler: sekmeler.filter((s) => s.pen === su()).map(({ view, kayit, pdf, pen, ceviriIsi, ...s }) => ({ ...s, pdf: pdf && { ad: pdf.ad, kirli: pdf.kirli }, kalkansiz: veri.kalkansiz.includes(host(s.url)), cerezli: cerezliMi(kalkan.kok(s.url)), odakta: odak.engelli(s.url) })),
    aktif: Pn.aktif, bolme: Pn.bolme, gorunenler: gorunenler(), eglence: eglence.durum(), alanlar: veri.alanlar, alan: Pn.alan, kurulum: veri.kurulum,
    ayarlar: veri.ayarlar, hizli: veri.hizli, profil: profiller.durum(), hesap: hesap.durum(), video: veri.video.find((v) => !sekmeler.some((s) => s.url === v.url)) || null, hava: veri.hava?.ad || '', okuma: veri.okuma, siteUyg: veri.siteUyg, yerImiSurum: imSurum, kapanan: kapananlar.length,
    notlar: veri.notlar, notluUrl: veri.notlar.map((n) => n.url).filter(Boolean),
    siteIzin: Object.fromEntries(Object.entries(izinKaynak).filter(([k]) => k.startsWith(onek)).map(([k, v]) => [k.slice(onek.length), v])),
    odak: odak.acik(), odakSite: veri.odakSite, kayit: kayit.durum(), fiyat: fiyat.liste(),
    guncel: guncelle.durum(), hareketler: hareket.liste(veri.ayarlar.hareketEk), hareketIsler: hareket.isler,
    motorlar: Object.entries(MOTORLAR).map(([id, m]) => ({ id, ad: m.ad })),
    bellek: bellek.durum(), eklentiler: eklentiler.liste(), eklentiSabit: veri.eklentiSabit, uygSabit: veri.uygSabit, kuruluyor: eklentiler.kuruluyor(),
    kalkanDurumu: kalkan.durum(), vpn: vpn.durum(), vpnSiteler: veri.vpnSiteler, vpnKok: webMi(s?.url) ? kalkan.kok(s.url) : '', varsayilan: varsayilanMi,
    indirmeler: indirmeler.map(({ oge, ...i }) => i)
  }
  if (tam || Pn.giden.im !== imSurum) { d.yerImleri = veri.yerImleri; if (!tam) Pn.giden.im = imSurum }
  if (tam || Pn.giden.ikon !== ikonSurum) { d.ikonlar = veri.ikonlar; if (!tam) Pn.giden.ikon = ikonSurum }
  return d
}
let bekleyen = false
function bildir() {
  if (bekleyen) return
  bekleyen = true
  setTimeout(() => {
    bekleyen = false
    sicakZaman ??= setTimeout(sicakBak, 250)
    if (!penler.length) return
    oturumSakla()
    kaydet()
    torAyarla(false)
    for (const p of [...penler]) if (!p.win.isDestroyed()) ic(p, () => {
      const d = durumYap(false), s = A()
      p.win.webContents.send('durum', d)
      p.katman.durum(d)
      p.cam.durum(d)
      medya.gonder(p)
      yerlestir()
      const t = `${s?.baslik || host(s?.url) || 'Yeni sekme'} - ${p.gizli ? 'Gizli Pusula' : 'Pusula'}`
      if (p.win.getTitle() !== t) p.win.setTitle(t)
    })
  }, 16)
}
const penAdi = (p) => { const s = bul(p.aktif), n = sekmeler.filter((x) => x.pen === p).length; return `${(s?.baslik || host(s?.url) || 'Yeni sekme').slice(0, 40)}${n > 1 ? ` ve ${n - 1} sekme daha` : ''}` }
const CAM_OLAY = new Set(['gecmisDegisti', 'sifrelerDegisti']) // paneller camda durur
const BUL_OLAY = new Set(['bulAc', 'bulSonraki', 'bulundu', 'sekmeDegisti'])
const olay = (ad, v) => { if (ad === 'not') return not(v); if (BUL_OLAY.has(ad) && Pn.cam?.gorunur()) return Pn.cam.yolla('bul', { ad, v }); if (CAM_OLAY.has(ad)) Pn.cam.yolla('olay', { ad }); if (Pn.win && !Pn.win.isDestroyed()) Pn.win.webContents.send('olay', ad, v) }
const olayHepsi = (ad, v) => { for (const p of penler) if (!p.win.isDestroyed()) { p.win.webContents.send('olay', ad, v); if (CAM_OLAY.has(ad)) p.cam.yolla('olay', { ad }) } }
const not = (m, sure) => { if (Pn.win && !Pn.win.isDestroyed() && !Pn.cam.not(m, sure)) Pn.katman.bildir(m, sure) }
const arayuzeOdaklan = () => { Pn.cam.odakBirak(); Pn.win.webContents.focus() }
// Sayfa açıkken adres camda, başlangıç sayfasında ortadaki kutuda yazılır.
function adreseOdaklan() { if (A()?.url && Pn.cam.wc()) Pn.cam.ac('yaz'); else { arayuzeOdaklan(); olay('adres') } }

// ---------- Komutlar ----------
const A = () => bul(Pn.aktif)
const wcA = () => { const s = A(); return canli(s) ? s.view.webContents : null }
const videoKucult = (s, sesli = true) => s.view.webContents.executeJavaScript(PIP, true).then((ok) => { if (!ok && sesli) not('Bu sayfada oynayan bir video yok.') }, () => { if (sesli) not('Video küçük pencereye alınamadı.') })

const yanlar = { pencere: () => Pn.win, sayfa: () => { const s = A(); return s?.url && !s.hata ? wcA() : null }, sor: (...a) => soruSor(...a), not: (m, sure) => not(m, sure) }
let kasaHedef = null
const kasa = require('./kasa')({ ...yanlar, ayar: (k) => veri.ayarlar[k], hedef: () => (kasaHedef && !kasaHedef.isDestroyed() ? kasaHedef : null), degisti: () => olayHepsi('sifrelerDegisti'), getir: (u, a) => session.fromPartition(NORMAL).fetch(u, a),
  sizdi: ({ adet, siteler }) => { const p = pencereler.normal(); p?.cam.kart('sizinti', { tur: 'sizinti', sagda: true, veri: { adet, siteler }, kapaninca: (c) => { if (c?.ac) p.cam.yolla('panel', { ad: 'sifreler' }) } }) } })
const goruntu = require('./goruntu')({ ...yanlar, yayin: (v) => Pn.cam.duraklat(!v), kapat: () => { Pn.cam.yolla('notKapat'); Pn.katman.kapat() }, goster: (v) => { Pn.cam.yolla('notKapat'); Pn.katman.ac({ tur: 'goruntu', sagda: true, x: Pn.win.getContentSize()[0] - 10, y: 56, veri: v, sure: 12000 }) } })
const okuma = require('./okuma')({ ...yanlar, url: () => A()?.url || '', git: (u) => git(A(), u) })
const ekler = require('./ekler')({ ...yanlar, veri, kaydet, sekme: () => A(), sekmeler: () => sekmeler, alan: () => Pn.alan, alanSekmeleri, alanSec, sekmeKapat, alandanCik: (id) => { for (const p of penler) if (p.alan === id) ic(p, alanSec, veri.alanlar[0].id) }, yeniSekmede: (u) => KOMUT.yeniSekmede(u), imDegisti: () => { imSurum++ } })
const siteUyg = require('./siteuyg')({
  profil: yerles.profil,
  ...yanlar, veri, kaydet, kok: (u) => kalkan.kok(u), bolum: (url) => (vpnSite(url) ? NORMAL_VPN : NORMAL), oturum: (url) => session.fromPartition(vpnSite(url) ? NORMAL_VPN : NORMAL),
  sekme: () => { const s = A(); return canli(s) ? { url: s.url, gizli: s.gizli, ikon: s.ikon, wc: s.view.webContents } : null },
  hazirla: (wc, u) => { webrtcAyarla(wc); const c = { id: 'site:' + u.id, url: u.url, gizli: false, view: { webContents: wc } }; siteSayfalari.set(wc, c); setImmediate(() => torAyarla(true)); wc.on('did-navigate', (_e, url) => { c.url = url }); wc.on('dom-ready', () => reklamGizle(c)); wc.on('context-menu', (_e, p) => sagMenu(c, p)); wc.once('destroyed', () => siteSayfalari.delete(wc)) },
  disariAc,
  sekmedeAc: (url) => { const p = pencereler.normal(); if (p) { ic(p, sekmeAc, { url }); p.win.show(); p.win.focus() } else shell.openExternal(url) },
  kapandi: () => { if (!penler.length && !siteUyg.acikVar()) app.quit() }
})
const siteSayfalari = new Map()

const varsayilan = require('./varsayilan')
let varsayilanMi = false
const varsayilanBak = () => varsayilan.mi().then((v) => { if (v !== varsayilanMi) { varsayilanMi = v; bildir() } })
const pdf = require('./pdf')({ ...yanlar, sekmeAc, sekmeler: () => sekmeler, sekmeSec: (id) => sekmeSec(id), bildir: () => bildir(), oturum: (s) => (canli(s) ? s.view.webContents.session : null), wcSekmesi: (wc) => wcSekmesi(wc), sekmeKapat, aktif: () => A(), olay: (...a) => olay(...a), renk: (s) => veri.alanlar.find((a) => a.id === s.alan)?.renk })

// Windows'tan gelen adres ve dosyalar: "Pusula ile aç" ya da başka programda tıklanan bağlantı.
let bekleyenler = []
function disaridanAl(argv, klasor) {
  for (const a of argv.slice(1)) {
    if (webMi(a) && URL.canParse(a)) bekleyenler.push(new URL(a).href)
    else if (/^file:\/\/\//i.test(a) || /\.(pdf|html?)$/i.test(a)) { try { const f = /^file:/i.test(a) ? fileURLToPath(a) : path.resolve(klasor, a); if (/\.(pdf|html?)$/i.test(f) && fs.statSync(f).isFile()) bekleyenler.push(pathToFileURL(f).href) } catch {} }
  }
}
function bekleyenAc() {
  const l = bekleyenler
  bekleyenler = []
  for (const u of l) { if (/^file:.*\.pdf$/i.test(u)) pdf.dosyaAc(fileURLToPath(u)); else { const bos = A(); if (bos && !bos.url && !bos.gizli) git(bos, u); else sekmeAc({ url: u }) } }
}

async function soruSor(message, detail, evet) {
  const f = BrowserWindow.getFocusedWindow()
  return !!(await camSor(pencereler.bul(f), { ikon: 'soru', baslik: message, alt: detail, evet, tehlike: /sil|kapat|çalıştır|kaldır/i.test(evet) }, f)).evet
}
const eglence = require('./eglence')({
  olcekle: (wc, d) => olcekle(wc, d), olcekGoster: (v) => Pn.cam?.yolla('olcek', v),
  veri, bildir: () => bildir(), oturumKur, webrtcAyarla, reklamGizle, hataMetni, sagMenu,
  pen: su, ic, pencere: () => Pn.win, vekilKur: async (ses, url) => { await vekilKur(ses, url); setImmediate(() => torAyarla(true)) }, vpnli,
  adresCoz: (g) => String(g || '').trim() ? coz(g, veri.ayarlar.motor) : null,
  sekmedeAc: (url) => sekmeAc({ url, yanina: Pn.aktif }), disariAc,
  tamEkran: (id) => { Pn.tamEkran = id; Pn.win.setFullScreen(!!id); yerlestir(); oturt() },
  sor: soruSor
})

const eklentiler = require('./eklentiler')({
  bildir: () => bildir(), pencere: () => Pn.win, sor: soruSor, camSor: (v) => camSor(su(), v), not: (m) => olay('not', m),
  sekmeWc: () => { const s = A(); return s && canli(s) && eklentili(s) && s.url ? s.view.webContents : null },
  sekmeAc: (url, sec) => { const s = sekmeAc({ url, yanina: Pn.aktif, sec }); viewHazirla(s); return s },
  sekmeSec: (wc) => { const s = wcSekmesi(wc); if (s && bul(s.id)) sekmeSec(s.id) },
  sekmeKapat: (wc) => { const s = wcSekmesi(wc); if (s && bul(s.id)) sekmeKapat(s.id) }
})

// Yarım kalan videolar başlangıç sayfasında görünür. Gizli sekmeler ve uygulamalar yazılmaz.
let videoYaz = 0
function videoIzle(s, v, kapak) {
  if (!s || typeof s.id === 'string' || s.gizli || veri.ayarlar.cikistaSil || !webMi(s.url) || v.sure < 180) return
  const i = veri.video.findIndex((x) => x.url === s.url), e = i >= 0 ? veri.video.splice(i, 1)[0] : null
  if (v.konum > v.sure * 0.94 || v.konum < 15) { if (e && v.konum < 15) veri.video.splice(i, 0, e); return }
  veri.video.unshift({ url: s.url, baslik: String(v.baslik || s.baslik || host(s.url)).slice(0, 200), kapak: kapak || e?.kapak || '', konum: Math.round(v.konum), sure: Math.round(v.sure), zaman: Date.now() })
  veri.video.length = Math.min(veri.video.length, 6)
  if (Date.now() - videoYaz > 15000) { videoYaz = Date.now(); kaydet() }
}
const medya = require('./medya')({
  izle: videoIzle,
  ic, pencereler: () => penler, ayar: () => veri.ayarlar.solUst, uygulama: (id) => eglence.tanim(id),
  bul: (wc) => sekmeler.find((s) => canli(s) && s.view.webContents === wc) || eglence.bul(wc),
  gorunur: (p, x) => (typeof x.id === 'string' ? eglence.acikKimlik() === x.id : gorunenler().includes(x.id))
})

// Bir sayfanın çalıştığı süreçler: içindeki yabancı çerçeveler ayrı süreçte olabilir.
const surecleri = (wc) => () => { try { return [...new Set(wc.mainFrame.framesInSubtree.map((f) => f.osProcessId))].filter((p) => p > 0) } catch { return [] } }
const bellek = require('./bellek')({
  bildir: () => bildir(), sinir: () => veri.ayarlar.ramSinir, vpnAcik: () => vpn.durum().ad !== 'kapali',
  sekmeler: () => [
    ...sekmeler.filter((s) => canli(s) && s.url && !s.uyuyor).map((s) => ({
      uygulama: 0, kirli: s.kirli, sesli: s.sesli, sonKullanim: s.sonKullanim, gorunur: gorunurMu(s) || s.pen.tamEkran === s.id, mesgul: s.yukleniyor || s.pip || !!s.ceviriIsi, surecler: surecleri(s.view.webContents), uyut: () => sekmeUyut(s)
    })),
    ...eglence.uyku().map((u) => ({ ...u, surecler: surecleri(u.wc) })),
    // Masaüstü uygulaması yapılan sitelerin pencereleri: aynı süreci paylaşan sekme çekilmesin.
    ...siteUyg.sayfalar().map((wc) => ({ uygulama: 1, gorunur: true, surecler: surecleri(wc) }))
  ]
})
// Sayfadan gelen işaret, sekmenin durduğu pencerede işlenir.
const sayfadan = (ad, f) => ipcMain.on(ad, (e, ...a) => ic(wcSekmesi(e.sender)?.pen, f, e, ...a))
sayfadan('kaydirma', (e, y) => { const s = wcSekmesi(e.sender); if (!s || !Number.isFinite(y)) return
  // Aşağı kaydırınca cam küçülür, yukarı kaydırınca geri gelir.
  const eski = s.kaydirma || 0, kucul = y > 60 && (y > eski ? true : y < eski - 24 ? false : !!s.kucul)
  s.kaydirma = y
  if (kucul !== !!s.kucul) { s.kucul = kucul; bildir() }
  if (s.id === Pn.aktif) { clearTimeout(kayanZaman); kayanZaman = setTimeout(() => onizle(s), 1500) }
})
let kayanZaman = null
ipcMain.on('kirli', (e) => { const s = wcSekmesi(e.sender); if (s) s.kirli = 1 })

let imlecAcik = false
const imlecKur = (s) => { if (canli(s) && !s.pdf) s.view.webContents.executeJavaScriptInIsolatedWorld(imlec.DUNYA, [{ code: imlec.kod(imlecAcik) }]).catch(() => {}) }
const PIP = `(async () => {
    if (document.pictureInPictureElement) { await document.exitPictureInPicture(); return true }
    const v = [...document.querySelectorAll('video')].filter((x) => x.readyState > 0)
      .sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0]
    if (!v) return false
    v.disablePictureInPicture = false
    await v.requestPictureInPicture(); return true
  })()`

// ---------- Sayfadan gelen işaretler ----------
ipcMain.on('pip', (e, acik) => { const s = wcSekmesi(e.sender); if (s) { s.pip = !!acik; bildir() } })
ipcMain.on('hareket-acik', (e) => { e.returnValue = veri.ayarlar.hareketler && sekmeler.some((s) => canli(s) && s.view.webContents === e.sender) })
// Sağ tuş kıpırdatmadan basılı tutulunca Halka açılır. Konum sayfaya göre gelir.
const halkaVar = (wc) => { const s = A(); return veri.ayarlar.halka && canli(s) && s.view.webContents === wc && !Pn.tamEkran ? s : null }
sayfadan('halka-acik', (e) => { e.returnValue = !!halkaVar(e.sender) })
sayfadan('halka', (e, v) => {
  const s = halkaVar(e.sender)
  if (!s || !['ac', 'iz', 'birak'].includes(v?.asama) || !Number.isFinite(v.x) || !Number.isFinite(v.y)) return
  const b = s.view.getBounds(), z = e.sender.getZoomFactor()
  Pn.cam.yolla('halka', { asama: v.asama, x: b.x + v.x * z, y: b.y + v.y * z })
})
const hareket = require('./hareket')
const guncelle = require('./guncelle')({ bildir: () => bildir(), not: (m) => not(m), vekil: async () => (veri.ayarlar.vpn ? { proxyRules: await vpn.adres() } : { mode: 'system' }) })
const zekaKlasor = [path.join(__dirname, '..', 'zeka')].find((k) => fs.existsSync(path.join(k, 'model'))) || path.join(path.dirname(yerles.profilKok), 'zeka')
const zeka = require('./zeka')({
  klasor: zekaKlasor, not: (m) => not(m), vpnAcik: () => veri.ayarlar.vpn, pencereler: () => penler, getir: (u, a) => session.fromPartition('indirici').fetch(u, a),
  su, bul: (id) => bul(id), canli: (s) => canli(s), aktif: (p) => p.aktif, sekmeler: (p) => sekmeler.filter((s) => s.pen === p), sonNo: () => sayac,
  coz: (g) => coz(g, veri.ayarlar.motor), aramaMi: (u) => u.startsWith(ara('', veri.ayarlar.motor)),
  sekmeAc: (p, url) => ic(p, () => { const s = sekmeAc({ url }); viewHazirla(s); return s }), git: (p, s, url) => ic(p, git, s, url, false), sekmeSec: (p, id) => ic(p, sekmeSec, id),
  sorCam: (p, v) => camSor(p, v), yolla: (p, v) => { if (penler.includes(p) && !p.win.isDestroyed()) p.cam.yolla('zeka', v) }
})
// Konuşma tanıma, ekran kaydı, odak modu ve fiyat takibi
const isci = require('./isci')
const ses = require('./ses')({
  klasor: zekaKlasor, su, not: (m) => not(m), vpnAcik: () => veri.ayarlar.vpn, pencereler: () => penler, getir: (u, a) => session.fromPartition('indirici').fetch(u, a), canli: (s) => canli(s),
  aktif: () => { const s = A(); return canli(s) && s.url && !s.hata ? s : null }, sorCam: (p, v) => camSor(p, v), yolla: (p, v) => { if (penler.includes(p) && !p.win.isDestroyed()) p.cam.yolla('ses', v) }
})
const kayit = require('./kayit')({
  ...yanlar, su, aktif: () => A(), canli: (s) => canli(s), alanSec: goruntu.alanSec, degisti: () => bildir(), kapat: () => { Pn.cam.yolla('notKapat'); Pn.katman.kapat() },
  goster: (p, v) => { if (penler.includes(p) && !p.win.isDestroyed()) p.cam.kart('kutu', { tur: 'kayitBitti', sagda: true, veri: v, sure: 15000 }) }
})
const odak = require('./odak')({
  veri, kaydet, kok: (u) => kalkan.kok(u) || '', degisti: () => { odakUygula(); bildir() },
  bitti: (dk) => {
    const p = pencereler.normal()
    if (Notification.isSupported() && !BrowserWindow.getFocusedWindow()) new Notification({ title: 'Odak süresi bitti', body: `${dk} dakikayı tamamladın. Siteler yeniden açıldı.` }).show()
    p?.cam.kart('odak', { tur: 'odakBitti', veri: { dk }, sure: 60000, kapaninca: (c) => { if (c?.dk) ic(p, KOMUT.odakBasla, c.dk) } })
  }
})
// Odaktayken engelli sitenin sayfası gizlenir ve susar, süre bitince olduğu gibi geri gelir.
function odakSus(s) {
  const e = odak.engelli(s.url)
  if (!canli(s) || e === !!s.odakta) { s.odakta = e; return }
  s.odakta = e
  s.view.webContents.setAudioMuted(e || !!s.sessiz)
  if (e) s.view.webContents.executeJavaScript("document.querySelectorAll('video,audio').forEach((v) => v.pause()); document.pictureInPictureElement && document.exitPictureInPicture(); 0").catch(() => {})
}
function odakUygula() { for (const s of sekmeler) odakSus(s); for (const p of penler) if (!p.win.isDestroyed()) ic(p, yerlestir) }
const fiyat = require('./fiyat')({
  veri, kaydet, degisti: () => bildir(), not: (m) => not(m), internetVar: () => net.isOnline(),
  gorunumAc: () => { const v = new WebContentsView({ webPreferences: { partition: NORMAL, ...SAYFA, plugins: false, images: false, backgroundThrottling: false } }); v.setBounds({ x: 0, y: 0, width: 1280, height: 900 }); return v },
  dustu: (u, once) => {
    const p = pencereler.normal(), ac = () => { const q = pencereler.normal(); if (!q) return; penOne(q); ic(q, () => { git(sekmeAc(), u.url) }) }, v = { ad: u.ad, once: fiyat.yazi(once, u.para), simdi: fiyat.yazi(u.fiyat, u.para), enAz: u.fiyat <= u.enAz }
    if (Notification.isSupported() && !BrowserWindow.getFocusedWindow()) { const b = new Notification({ title: `Fiyat düştü: ${v.simdi}`, body: `${u.ad}\nÖnce ${v.once} idi.` }); b.on('click', ac); b.show() }
    p?.cam.kart('fiyat', { tur: 'fiyatDustu', sagda: true, veri: v, kapaninca: (c) => { if (c?.ac) ac() } })
  }
})
sayfadan('hareket', (e, v) => {
  const s = sekmeler.find((x) => canli(x) && x.view.webContents === e.sender)
  const yol = String(v?.yol).slice(0, 12), h = hareket.bak(veri.ayarlar.hareketEk, yol)
  if (!s || s.id !== Pn.aktif || !veri.ayarlar.hareketler) return
  // Çizerken ne olacağı ve devam edilirse neler olacağı camda gösterilir.
  if (Pn.cam.gorunur()) Pn.cam.yolla('hrk', { ...h, bitti: !!v.bitti })
  else if (v.bitti) Pn.katman.kapat('hareket')
  else Pn.katman.ac({ tur: 'hareket', orta: true, altta: true, y: 60, veri: { metin: h.ad || 'Bu hareketin karşılığı yok' } })
  if (!v.bitti || !h.is) return
  const [, komut, deger] = hareket.ISLER[h.is] || [0, 'yeniSekmede', h.is.slice(5)]
  Promise.resolve(KOMUT[komut](deger)).catch((x) => console.error('Hareket', x)).then(bildir)
})
// Kutudan çıkınca öneri kapanır. Hemen başka kutuya geçildiyse yenisi açık kalır.
const birakma = {}
// Şifre ve adres önerisi yalnız istendiği sayfada durur.
const oneriKapat = () => { for (const t of ['kasaSec', 'formSec', 'girisCerez']) Pn.katman?.kapat(t) }
// Çerezi engelli sitede giriş kutusu görülünce izin sorulur. Cevap verilene kadar öneri açılmaz, soruyu örterdi.
const cerezSoruldu = new Set()
function girisCerezSor(s) {
  const k = kalkan.kok(s.url)
  if (s.gizli || !bul(s.id) || !webMi(s.url) || !k || (cerezSerbest(s.url) && !cerezGecici.has(k)) || cerezSoruldu.has(k)) return false
  if (Pn.aktif === s.id && Pn.katman.acikTur?.() !== 'girisCerez') Pn.katman.ac({ tur: 'girisCerez', orta: true, y: 56, veri: { kok: k, gecici: cerezGecici.has(k), aile: aile(k).filter((x) => x !== k) } })
  return true
}
sayfadan('giris-var', (e) => { const s = wcSekmesi(e.sender); if (s && e.senderFrame === e.sender.mainFrame) girisCerezSor(s) })
const alanBirak = (tur) => { clearTimeout(birakma[tur]); birakma[tur] = setTimeout(() => { if (!Pn.katman.wc()?.isFocused()) Pn.katman.kapat(tur) }, 200) }
sayfadan('kasa-odak', (e, v) => {
  const s = wcSekmesi(e.sender)
  if (!s || e.senderFrame !== e.sender.mainFrame) return
  if (!v) return alanBirak('kasaSec')
  clearTimeout(birakma.kasaSec)
  if (girisCerezSor(s)) return
  const l = kasa.odak(e.sender.getURL(), !!v.yeni && !s.gizli)
  if (!l || !s.view.getBounds) return
  kasaHedef = e.sender
  const b = s.view.getBounds(), z = e.sender.getZoomFactor()
  Pn.katman.ac({ tur: 'kasaSec', x: b.x + (Number(v.x) || 0) * z, y: b.y + (Number(v.y) || 0) * z + 6, veri: l })
})
// Ad ve adres isteyen formlar. Bilgi, kullanıcı listeden seçmeden sayfaya gitmez.
sayfadan('form-odak', (e, v) => {
  const s = wcSekmesi(e.sender)
  if (!s || e.senderFrame !== e.sender.mainFrame) return
  if (!v) return alanBirak('formSec')
  clearTimeout(birakma.formSec)
  const l = veri.ayarlar.formDoldur && s.view.getBounds ? kasa.kimlikler() : []
  if (!l.length || !/^(https:|http:\/\/(localhost|127\.0\.0\.1)[:/])/.test(e.sender.getURL())) return
  kasaHedef = e.sender
  const b = s.view.getBounds(), z = e.sender.getZoomFactor()
  Pn.katman.ac({ tur: 'formSec', x: b.x + (Number(v.x) || 0) * z, y: b.y + (Number(v.y) || 0) * z + 6, veri: { liste: l.map((k) => ({ id: k.id, ad: [k.ad, k.soyad].filter(Boolean).join(' ') || k.eposta, alt: [k.adres, k.ilce, k.sehir].filter(Boolean).join(', ') || k.eposta || k.tel })) } })
})
sayfadan('kasa-aday', (e, v) => {
  const s = wcSekmesi(e.sender)
  if (!s || s.gizli || !Pn.win || e.senderFrame !== e.sender.mainFrame || typeof v?.sifre !== 'string' || !v.sifre || v.sifre.length > 500 || String(v.kul).length > 500) return
  const a = kasa.adayla(e.sender.getURL(), String(v.kul || ''), v.sifre)
  if (a) setTimeout(() => Pn.katman.ac({ tur: 'kasaKaydet', sagda: true, x: Pn.win.getContentSize()[0] - 10, y: 56, veri: a, sure: 30000, kapaninca: () => setTimeout(() => kasa.adayUnut(), 1500) }), 900)
})

const CAM_KOMUT = ['camGecisHazir', 'camYayinOlmadi', 'camYayinda', 'camPerde', 'camSekil', 'camOdak', 'camKart', 'camYenile', 'pencere', 'pencereSurukle']
const profiller = require('./profiller')({ yerles, sor: soruSor, not })
// Sunucunun adresi src/hesap-sunucu.json dosyasındadır, dosya yoksa hesap özelliği kapalı durur.
let hesapSunucu = null
try { const s = JSON.parse(fs.readFileSync(path.join(__dirname, 'hesap-sunucu.json'), 'utf8')); if (/^https:\/\//.test(s.url)) hesapSunucu = s } catch {}
const hesap = require('./hesap')({ veri, kaydet, getir: (u, a) => session.fromPartition(NORMAL).fetch(u, a), sunucu: () => hesapSunucu, bildir: () => bildir(), hesapVar: profiller.hesapVar, ayarla: (ad, deger) => { KOMUT.ayar({ ad, deger }) } })
const yedek = require('./yedek')({ veri, klasor: yerles.yedekKok, kasa: path.join(app.getPath('userData'), 'kasa.bin') })
const hava = require('./hava')({ veri, getir: (u, a) => session.fromPartition(NORMAL).fetch(u, a) })
const cevir = require('./cevir')({ sor: soruSor, not, bildir: () => bildir(), getir: (u, a) => session.fromPartition(NORMAL).fetch(u, a) })
const video = require('./video')({ ayar: (k) => veri.ayarlar[k] })
// Chrome'daki ölçek basamakları. d: 1 büyüt, -1 küçült, 0 gerçek boyut
const OLCEK = [25, 33, 50, 67, 75, 80, 90, 100, 110, 125, 150, 175, 200, 250, 300, 400, 500]
function olcekle(wc, d) {
  const s = Math.round(wc.getZoomFactor() * 100), y = !d ? 100 : d > 0 ? OLCEK.find((x) => x > s + 1) || 500 : OLCEK.findLast((x) => x < s - 1) || 25
  wc.setZoomFactor(y / 100)
  return y
}
const KOMUT = {
  komutAc: () => Pn.cam.ac('yaz', { komut: true }),
  videoAc: (capa) => Pn.cam.ac('video', { capa: capa === 'md' ? 'md' : 'pencere' }),
  havaSec: (v) => { hava.sec(v) },
  videoSil: (url) => { veri.video = veri.video.filter((x) => x.url !== url) },
  videoDevam: async (url) => {
    const v = veri.video.find((x) => x.url === url), s = A()
    if (!v) return
    await git(s, v.url)
    if (canli(s)) video.devam(s.view.webContents, v.konum)
  },
  cevir: () => { const s = A(); if (canli(s) && s.url && !s.hata) cevir.degis(s) },
  profilAc: (id) => { if (profiller.ac(id)) not('Profil açılıyor') },
  profilEkle: (v) => profiller.ekle(v),
  profilDuzenle: (v) => profiller.duzenle(v),
  profilSil: (id) => profiller.sil(id),
  hesapEsitle: () => { hesap.esitle() },
  hesapCik: async () => { if (await soruSor('Hesaptan çıkılsın mı?', 'Yer imlerin, notların ve ayarların bu bilgisayarda kalır, yalnızca eşitleme durur.', 'Çık')) hesap.cik() },
  hesapSil: async () => {
    if (!await soruSor('Hesap internetten silinsin mi?', 'Sunucudaki şifreli kopya silinir ve geri getirilemez. Bu bilgisayardaki verilerin kalır.', 'Hesabı sil')) return
    const s = await hesap.sil(); not(s.hata || 'Hesap silindi. Bu bilgisayardaki verilerin duruyor.')
  },
  profilKutu: (capa) => Pn.cam.ac('profil', { capa: capa === 'md' ? 'md' : 'pencere' }),
  videoHiz: async (v) => { if (!await video.hiz(wcA(), v)) not('Bu sayfada çalan bir video yok.') },
  videoGuc: async (v) => { if (!await video.guc(wcA(), v)) not('Bu sayfada çalan bir video yok.') },
  yedekAl: () => { try { yedek.al(); not('Yedek alındı.') } catch (e) { console.error('Yedek', e); not('Yedek alınamadı. Diskte yer olmayabilir.') } olayHepsi('yedekDegisti') },
  yedekGoster: () => { fs.mkdirSync(yedek.klasor, { recursive: true }); shell.openPath(yedek.klasor) },
  yedekDon: async (ad) => {
    const y = yedek.liste().find((x) => x.ad === ad)
    if (!y || !await soruSor(`${new Date(y.zaman).toLocaleString('tr', { dateStyle: 'long', timeStyle: 'short' })} yedeğine dönülsün mü?`, 'Yer imlerin, notların, ayarların ve şifrelerin o günkü haline döner. Şimdiki halin de ayrıca yedeklenir. Pusula yeniden açılır.', 'Geri dön')) return
    try { yedek.geriYukle(ad) } catch (e) { console.error('Yedek', e); return not('Bu yedek okunamadı. Hiçbir şey değişmedi.') }
    depo.dondur(); app.relaunch(); app.exit(0)
  },
  // Sitenin geçmişi, çerezleri, kayıtlı verileri ve izinleri birlikte gider. Yer imi, not ve şifre kalır.
  siteUnut: async (url) => {
    const k = kalkan.kok(String(url || A()?.url || ''))
    if (!k || !webMi(String(url || A()?.url || '')) || !await soruSor(`${k} unutulsun mu?`, 'Bu sitenin geçmişi, çerezleri, kayıtlı verileri ve izinleri silinir, açık sekmeleri kapanır. Siteden çıkış yapılır. Yer imlerin, notların ve şifrelerin kalır.', 'Unut')) return
    const ayni = (u) => webMi(u) && kalkan.kok(u) === k, koken = new Set(['https://' + k, 'https://www.' + k])
    for (const u of [...veri.gecmis.map((g) => g.url), ...sekmeler.map((s) => s.url)]) if (ayni(u)) koken.add(new URL(u).origin)
    for (const s of sekmeler.filter((x) => ayni(x.url) && !x.gizli)) sekmeKapat(s.id, true)
    for (let i = kapananlar.length - 1; i >= 0; i--) { const x = kapananlar[i]; if (x.sekmeler) { x.sekmeler = x.sekmeler.filter((s) => !ayni(s.url)); if (!x.sekmeler.length) kapananlar.splice(i, 1) } else if (ayni(x.url)) kapananlar.splice(i, 1) }
    veri.kapananPen = kapananlar.filter((x) => x.sekmeler)
    veri.gecmis = veri.gecmis.filter((g) => !ayni(g.url)); depo.yaz('gecmis')
    veri.video = veri.video.filter((v) => !ayni(v.url)); veri.fiyat = veri.fiyat.filter((v) => !ayni(v.url))
    veri.cerezli = veri.cerezli.filter((x) => x !== k); cerezGecici.delete(k); cerezSoruldu.delete(k)
    for (const a of Object.keys(veri.siteIzin)) { const h = a.split('|')[1]; if (h && kalkan.kok('https://' + h) === k) delete veri.siteIzin[a] }
    for (const p of [NORMAL, NORMAL_VPN]) {
      const ses = session.fromPartition(p)
      await Promise.all([...koken].map((o) => ses.clearStorageData({ origin: o }).catch(() => {})))
      for (const c of await ses.cookies.get({})) if (kalkan.kok('https://' + c.domain.replace(/^\./, '')) === k) await ses.cookies.remove(`http${c.secure ? 's' : ''}://${c.domain.replace(/^\./, '')}${c.path}`, c.name).catch(() => {})
    }
    kaydet(); olayHepsi('gecmisDegisti'); not(`${k} unutuldu.`)
  },
  // Yüzen uygulamanın yeri. Çerçevesini cam çizer, taşıma ve boyutlandırma oradan gelir.
  camUyg: (r) => { if (!['x', 'y', 'w', 'h'].every((k) => Number.isFinite(r?.[k]))) return; Pn.uygYer = r; yerlestir(); if (eglence.yuzen()) eglence.sigdir([{ id: eglence.acikKimlik(), w: r.w }]) },
  eglenceMenu: () => Pn.cam.ac('eglence'),
  camMedya: async ({ ne, tur, id }) => {
    if (['oynat', 'onceki', 'sonraki', 'pip'].includes(ne)) return medya.yap(ne, { tur, id })
    if (ne === 'gizle') { medya.gizle({ tur, id }); return bildir() }
    if (ne === 'ac') { if (tur === 'uyg') await KOMUT.uygAc(id); else KOMUT.sekmeSec(id); return bildir() }
    if (ne === 'menu') solUstMenu()
  },
  uygMenu: (id) => {
    const u = eglence.tanim(id), sabit = veri.uygSabit.includes(id), m = (label, click, enabled = true) => ({ label, enabled, click: () => { Promise.resolve(click()).then(bildir) } })
    if (!u) return
    menuAc([m('Aç', () => KOMUT.uygAc(id), eglence.acikKimlik() !== 'u:' + id), m(sabit ? 'Sağ üstten kaldır' : 'Sağ üste sabitle', () => KOMUT.uygSabitle(id)), ...(u.url ? [m('Durdur', () => KOMUT.uygDurdur(id), eglence.canlilar().some((c) => c.id === 'u:' + id))] : []), { type: 'separator' }, m('Kaldır', () => KOMUT.uygKaldir(id))], Pn.win)
  },
  // Karekod bu bilgisayarda çizilir, adres hiçbir yere gönderilmez.
  karekod: () => { if (webMi(A()?.url)) Pn.cam.ac('karekod', { capa: 'pencere' }); else not('Önce göndereceğin sayfayı aç.') },
  odakKutu: () => Pn.cam.ac('odak', { capa: 'pencere' }),
  fiyatEkle: async () => {
    const s = A(), wc = wcA(), pen = su()
    if (!wc || !webMi(s.url) || s.hata) return not('Önce ürünün sayfasını aç.')
    if (s.gizli) return not('Gizli sekmede fiyat takibi yapılmaz.')
    if (vpnSite(s.url)) return not('Yalnızca VPN ile açılan sitelerde fiyat takibi çalışmaz.')
    if (veri.fiyat.some((x) => x.url === s.url)) return not('Bu ürünü zaten takip ediyorsun.')
    const url = s.url, v = await fiyat.oku(wc)
    if (!v) return not('Bu sayfada fiyat bulunamadı. Ürünün kendi sayfasını açıp yeniden dene.')
    if ((await camSor(pen, { ikon: 'etiket', baslik: `${fiyat.yazi(v.fiyat, v.para)} düşünce haber vereyim mi?`, alt: `${v.ad.slice(0, 90)}. Fiyata Pusula açıkken 6 saatte bir bakılır.`, evet: 'Takip et', hayir: 'Vazgeç' })).evet && fiyat.ekle(url, v)) ic(pen, not, 'Takibe alındı. Hepsi Fiyat takibi panelinde.')
  },
  fiyatAc: (id) => { const u = veri.fiyat.find((x) => x.id === id); if (u) git(sekmeAc(), u.url) },
  ...ses.komutlar, ...kayit.komutlar, ...odak.komutlar, ...fiyat.komutlar,
  yeniliklerAc: () => yeniGoster(true), ...guncelle.komutlar, ...zeka.komutlar, zekaAc: () => { if (Pn.cam.gorunur()) Pn.cam.yolla('zekaAc', {}); else not('Yardımcı, cam görünümde çalışır.') },
  ...eglence.komutlar, ...kasa.komutlar, ...goruntu.komutlar, ...okuma, ...ekler.komutlar, ...siteUyg.komutlar, ...Object.fromEntries(CAM_KOMUT.map((ad) => [ad, (v) => Pn.cam.komutlar[ad]?.(v)])),
  halkaAc: ({ x, y }) => { if (veri.ayarlar.halka) Pn.cam.yolla('halka', { asama: 'ac', sabit: true, x: Number(x) || 0, y: Number(y) || 0 }) },
  arkaSec: async () => {
    const { filePaths: [f] } = await dialog.showOpenDialog(Pn.win, { title: 'Arka plan fotoğrafı seç', filters: [{ name: 'Fotoğraf', extensions: ['jpg', 'jpeg', 'png'] }], properties: ['openFile'] })
    if (f) arkaKoy(f)
  },
  // Mercek'te sürükleyince: başka sekmenin üstüne bırakılırsa gruplanır, boşluğa bırakılırsa oraya taşınır.
  sekmeGrupla: ({ id, hedef }) => {
    const s = bul(id), h = bul(hedef)
    if (!s || !h || s === h || s.alan !== h.alan || s.pen !== h.pen || s.sabit || h.sabit) return
    sekmeler.splice(sekmeler.indexOf(s), 1)
    h.grup ||= Math.max(0, ...sekmeler.map((x) => x.grup || 0)) + 1
    s.grup = h.grup
    sekmeler.splice(sekmeler.findLastIndex((x) => x.grup === h.grup && x.alan === h.alan) + 1, 0, s)
    grupTemizle()
  },
  grupMenu: (g) => {
    const l = () => sekmeler.filter((x) => x.grup === g), m = (label, click) => ({ label, click: () => { click(); bildir() } })
    if (g && l().length) menuAc([m('Grubu dağıt', () => l().forEach((x) => { x.grup = 0 })), m('Gruptaki sekmeleri kapat', () => l().forEach((x) => sekmeKapat(x.id)))])
  },
  sekmeKonum: ({ id, once }) => {
    const s = bul(id), o = bul(once)
    if (!s) return
    sekmeler.splice(sekmeler.indexOf(s), 1)
    const i = o ? sekmeler.indexOf(o) : sekmeler.length, onceki = sekmeler.slice(0, i).findLast((x) => x.pen === s.pen && x.alan === s.alan)
    s.grup = o && onceki && o.grup && o.grup === onceki.grup ? o.grup : 0
    sekmeler.splice(i, 0, s)
    grupTemizle()
  },
  gruptanCikar: (id) => { const s = bul(id); if (!s) return; const l = sekmeler.filter((x) => x.grup && x.grup === s.grup && x !== s); s.grup = 0; if (l.length) { sekmeler.splice(sekmeler.indexOf(s), 1); sekmeler.splice(sekmeler.indexOf(l.at(-1)) + 1, 0, s) } grupTemizle() },
  katman: (k) => Pn.katman.ac(k),
  katmanBoy: (v) => Pn.katman.boy(v),
  katmanKapat: (tur) => Pn.katman.kapat(tur),
  oneriSec: (i) => olay('oneriSec', i),
  bulAc: () => { arayuzeOdaklan(); olay('bulAc') },
  ustRenk: (r) => { if (r === null || (Array.isArray(r) && r.length === 3 && r.every(Number.isFinite))) Pn.win.webContents.send('olay', 'ustRenk', r) },
  yanEn: (en) => { if (Number.isFinite(en)) Pn.win.webContents.send('olay', 'yanEn', en) },
  // Paneller camda açılır. Eğlence ayarı ve camın görünmediği haller pencerenin kendi yan panelini kullanır.
  panelAc: (ad) => { if (!/^eglence/.test(ad || '') && Pn.cam.gorunur()) return Pn.cam.yolla('panel', { ad: ad || '' }); arayuzeOdaklan(); olay('panel', ad) },
  kurulumAc: (ad) => olay('kurulum', ad),
  gelistirici: () => wcA()?.toggleDevTools(),
  tamEkran: () => Pn.win.setFullScreen(!Pn.win.isFullScreen()),
  kaynak: () => { const u = A()?.url; if (webMi(u)) sekmeAc({ url: 'view-source:' + u, yanina: Pn.aktif }) },
  sona: () => wcA()?.executeJavaScript('scrollTo({ top: document.documentElement.scrollHeight })').catch(() => {}),
  sessizAktif: () => KOMUT.sessiz(Pn.aktif),
  hareketKaydet: ({ yol, is }) => {
    if (/^site:/.test(is)) { const u = coz(String(is).slice(5), veri.ayarlar.motor); if (!webMi(u)) return not('Bu adres açılamıyor.'); is = 'site:' + u }
    if (!hareket.gecerli(yol) || !hareket.isVar(is)) return
    veri.ayarlar.hareketEk = hareket.kaydet(veri.ayarlar.hareketEk, yol, is); not('Hareket kaydedildi.')
  },
  hareketSil: (yol) => { if (hareket.gecerli(yol)) veri.ayarlar.hareketEk = hareket.kaydet(veri.ayarlar.hareketEk, yol, '') },
  hareketSifirla: async () => { if (await soruSor('Hareketler ilk haline dönsün mü?', 'Eklediğin ve değiştirdiğin hareketler silinir.', 'Döndür')) veri.ayarlar.hareketEk = {} },
  basa: () => wcA()?.executeJavaScript('scrollTo({ top: 0 })').catch(() => {}),
  evAc: () => { const b = alanSekmeleri().find((s) => !s.url && !s.gizli); if (b) sekmeSec(b.id); else sekmeAc() },
  kapananAc: () => {
    const k = kapananlar.pop()
    if (!k) return not('Geri açılacak sekme yok.')
    if (k.sekmeler) { veri.kapananPen = kapananlar.filter((x) => x.sekmeler); return void pencereAc({ geri: k }) }
    if (Pn.gizli && pencereler.normal()) { const p = pencereler.normal(); kapananlar.push(k); p.win.focus(); return ic(p, KOMUT.kapananAc) }
    if (Pn.gizli) return void pencereAc({ geri: { sekmeler: [k] } })
    const s = sekmeAc({ url: k.url, baslik: k.baslik, sabit: k.sabit, vpnli: k.vpnli, alan: veri.alanlar.some((a) => a.id === k.alan) ? k.alan : Pn.alan, sec: false })
    s.kayit = k.kayit; s.kaydirma = k.kaydirma
    sekmeSec(s.id)
  },
  sekmeCogalt: (id) => { const s = bul(id ?? Pn.aktif); if (!s?.url || s.pdf) return; const n = canli(s) ? s.view.webContents.navigationHistory : null; const y = sekmeAc({ url: s.url, baslik: s.baslik, gizli: s.gizli, vpnli: s.vpnli, yanina: s.id, sec: false }); if (n) y.kayit = { entries: n.getAllEntries(), index: n.getActiveIndex() }; sekmeSec(y.id) },
  sekmeSabitle: (id) => { const s = bul(id); if (!s || (!s.url && !s.sabit)) return; s.sabit = !s.sabit; s.grup = 0; grupTemizle(); sekmeler.splice(sekmeler.indexOf(s), 1); const l = sekmeler.map((x, i) => [x, i]).filter(([x]) => x.pen === s.pen && x.alan === s.alan && x.sabit); sekmeler.splice(l.length ? l.at(-1)[1] + 1 : Math.max(0, sekmeler.findIndex((x) => x.pen === s.pen && x.alan === s.alan)), 0, s) },
  sekmeNo: (n) => { const l = alanSekmeleri(), s = n === 9 ? l.at(-1) : l[n - 1]; if (s) sekmeSec(s.id) },
  alanNo: (n) => { const a = veri.alanlar[n - 1]; if (a) alanSec(a.id) },
  sekmeUyut: (id) => { const s = bul(id); if (s && !gorunenler().includes(id)) return sekmeUyut(s) },
  sekmeMenu: (id) => {
    const s = bul(id)
    if (!s) return
    const l = alanSekmeleri(s.alan), i = l.indexOf(s), kapa = (x) => x.filter((y) => !y.sabit && y !== s).forEach((y) => sekmeKapat(y.id))
    const m = (label, click, enabled = true) => ({ label, enabled, click: () => { Promise.resolve(click()).then(bildir) } })
    const gidebilir = penler.filter((p) => p !== s.pen && (s.gizli || !p.gizli)), yalniz = !sekmeler.some((x) => x !== s && x.pen === s.pen)
    const vk = webMi(s.url) && !s.pdf ? kalkan.kok(s.url) : ''
    menuAc([
      ...(vk ? [m(veri.vpnSiteler.includes(vk) ? 'VPN’den çıkar' : 'Bu siteyi VPN ile aç', () => { sekmeSec(id); return KOMUT.vpnSite(vk) }), { type: 'separator' }] : []),
      m('Yeni sekme', () => sekmeAc({ yanina: id })), m('Çoğalt', () => KOMUT.sekmeCogalt(id), !!s.url), m(s.sabit ? 'Sabitlemeyi kaldır' : 'Sabitle', () => KOMUT.sekmeSabitle(id), !!s.url), m(s.sessiz ? 'Sesi aç' : 'Sesi kapat', () => KOMUT.sessiz(id), canli(s)), m('Uyut', () => sekmeUyut(s), canli(s) && !gorunenler().includes(id)),
      ...(s.grup ? [m('Gruptan çıkar', () => KOMUT.gruptanCikar(id))] : []),
      { type: 'separator' },
      { label: 'Çalışma alanına taşı', submenu: veri.alanlar.map((a) => ({ label: a.ad, type: 'radio', checked: a.id === s.alan, click: () => { alanTasi(s, a.id); bildir() } })) },
      m('Yeni pencereye taşı', () => sekmeAyir(s), !yalniz),
      ...(gidebilir.length ? [{ label: 'Başka pencereye taşı', submenu: gidebilir.map((p) => m(penAdi(p), () => sekmePencereye(s, p))) }] : []),
      m('Alandaki tüm sekmeleri yer imlerine ekle', () => KOMUT.hepsiniImle()),
      { type: 'separator' },
      ...(vk && !s.gizli ? [m('Bu siteyi unut…', () => KOMUT.siteUnut(s.url))] : []), m('Kapat', () => sekmeKapat(id)), m('Diğerlerini kapat', () => kapa(l), l.length > 1), m('Sağdakileri kapat', () => kapa(l.slice(i + 1)), i < l.length - 1), m('Kapatılanı aç', () => KOMUT.kapananAc(), kapananlar.length > 0)
    ], Pn.win)
  },
  kurulumBitti: () => { veri.kurulum = true; if (veri.hesapIste) { delete veri.hesapIste; const p = su(); setTimeout(() => ic(p, () => Pn.cam.ac('profil', { capa: 'pencere', sayfa: 'ac' })), 700) } kaydet() },
  siteIzin: ({ izin, deger }) => { const s = A(); if (!s || !(Object.hasOwn(IZIN_ADI, izin) || /^openExternal:[a-z][a-z0-9+.-]*$/.test(izin))) return; const k = `${s.gizli}|${host(s.url)}|${izin}`; if (s.gizli) izinler.set(k, !!deger); else veri.siteIzin[k] = !!deger },
  siteVeriSil: async () => {
    const s = A(), h = host(s?.url)
    if (!h || !await soruSor(`${h} verileri silinsin mi?`, 'Bu sitenin çerezleri, kayıtlı dosyaları ve izinleri silinir. Siteden çıkış yapılır.', 'Sil')) return
    const ses = session.fromPartition(bolumu(s))
    await ses.clearStorageData({ origin: new URL(s.url).origin })
    for (const c of await ses.cookies.get({})) if (kalkan.kok('https://' + c.domain.replace(/^\./, '')) === kalkan.kok(s.url)) await ses.cookies.remove(`http${c.secure ? 's' : ''}://${c.domain.replace(/^\./, '')}${c.path}`, c.name).catch(() => {})
    for (const k of Object.keys(veri.siteIzin)) if (k.startsWith(`false|${h}|`)) delete veri.siteIzin[k]
    wcA()?.reload(); not('Site verileri silindi.')
  },
  girisYap: (v) => { const g = girisBekleyen; girisBekleyen = null; if (g) { if (v) g(String(v.kul), String(v.sifre)); else g() } },
  indirmeAc: async (id) => {
    const i = indirmeler.find((x) => x.id === id)
    if (i?.durum !== 'bitti') return
    if (!fs.existsSync(i.yol)) return not('Bu dosya artık yerinde değil.')
    if (/\.(exe|msi|bat|cmd|com|scr|ps1|vbs|js|jse|wsf|hta|lnk|reg|jar|msix|appx)$/i.test(i.yol) && !await soruSor(`${i.ad} çalıştırılsın mı?`, `Bu dosya bilgisayarında değişiklik yapabilir. Yalnızca ${host(i.url) || 'kaynağına'} güveniyorsan çalıştır.`, 'Çalıştır')) return
    if (/\.pdf$/i.test(i.yol)) return pdf.dosyaAc(i.yol)
    const h = await shell.openPath(i.yol)
    if (h) not('Dosya açılamadı.')
  },
  indirmeDurakla: (id) => { const i = indirmeler.find((x) => x.id === id); if (!i?.oge) return; if (i.oge.isPaused()) i.oge.resume(); else i.oge.pause(); i.bekliyor = i.oge.isPaused() },
  indirmeYenile: (id) => { const i = indirmeler.find((x) => x.id === id); if (webMi(i?.url)) session.fromPartition(i.vpnli || vpnSite(i.url) ? NORMAL_VPN : NORMAL).downloadURL(i.url) },
  indirmeTemizle: () => { indirmeler = indirmeler.filter((i) => i.durum === 'suruyor'); indirmeSakla() },
  sekmeAc: (v) => sekmeAc({ gizli: !!v?.gizli }),
  sekmeSec: (id) => { const p = bul(id)?.pen; if (p && p !== su()) penOne(p); sekmeSec(id) },
  sekmeKapat: (id) => sekmeKapat(id ?? Pn.aktif),
  sekmeTasi: ({ id, hedef }) => {
    const i = sekmeler.findIndex((s) => s.id === id)
    const j = sekmeler.findIndex((s) => s.id === hedef)
    if (i < 0 || j < 0 || sekmeler[i].sabit !== sekmeler[j].sabit) return
    sekmeler.splice(j, 0, sekmeler.splice(i, 1)[0])
  },
  sekmeSirasi: (yon) => { const l = alanSekmeleri(), i = l.findIndex((s) => s.id === Pn.aktif); sekmeSec(l[(i + yon + l.length) % l.length].id) },
  git: ({ id, girdi, ara: a }) => git(bul(id) || A(), a ? ara(String(girdi), veri.ayarlar.motor) : girdi),
  yeniSekmede: (url) => { const s = sekmeAc({ yanina: Pn.aktif, sec: false }); s.url = coz(url, veri.ayarlar.motor); sekmeSec(s.id) },
  geri: () => gezin(wcA(), -1),
  ileri: () => gezin(wcA(), 1),
  yenile: () => { const s = A(); if (s?.hata) git(s, s.url, true, true); else { suIndir(s); wcA()?.reload() } },
  zorlaYenile: () => { suIndir(A()); wcA()?.reloadIgnoringCache() },
  dur: () => wcA()?.stop(),
  sessiz: (id) => { const s = bul(id); if (canli(s)) { s.sessiz = !s.sessiz; s.view.webContents.setAudioMuted(s.sessiz || !!s.odakta) } },
  bol: () => {
    if (Pn.bolme && gorunenler().length === 2) { Pn.bolme = null; return }
    const sol = Pn.aktif
    const s = sekmeAc({ yanina: sol, gizli: A().gizli, sec: false })
    Pn.bolme = { sol, sag: s.id }
    sekmeSec(s.id)
  },
  pip: () => { const s = A(); if (canli(s)) return videoKucult(s) },
  yerImi: () => {
    const s = A()
    if (!s?.url) return
    const i = veri.yerImleri.findIndex((y) => y.url === s.url)
    if (i >= 0) veri.yerImleri.splice(i, 1)
    else veri.yerImleri.unshift({ url: s.url, baslik: s.baslik || host(s.url), klasor: '' })
    imSurum++
    not(i >= 0 ? 'Yer imi kaldırıldı.' : 'Yer imlerine eklendi.')
  },
  yerImiSil: (url) => { veri.yerImleri = veri.yerImleri.filter((y) => y.url !== url); imSurum++ },
  hizliEkle: ({ ad, url }) => {
    if (!String(url || '').trim()) return
    if (veri.hizli.length >= 14) return not('Başlangıçta 14 site için yer var. Önce birini kaldır.')
    const u = coz(url, veri.ayarlar.motor)
    veri.hizli.push({ ad: String(ad || '').trim() || host(u).replace(/^www\./, ''), url: u })
  },
  hizliSil: (url) => { veri.hizli = veri.hizli.filter((h) => h.url !== url) },
  gecmisSil: ({ zaman, url }) => { veri.gecmis = veri.gecmis.filter((g) => g.zaman !== zaman || g.url !== url); kaydet('gecmis'); olayHepsi('gecmisDegisti') },
  siteKalkani: () => {
    const h = host(A()?.url)
    if (!h) return
    const i = veri.kalkansiz.indexOf(h)
    if (i >= 0) veri.kalkansiz.splice(i, 1)
    else veri.kalkansiz.push(h)
    wcA()?.reload()
  },
  pencereYeni: (v) => void pencereAc({ gizli: !!v?.gizli }),
  pencereKapat: () => Pn.win?.close(),
  // Mercek'te pencerenin dışına sürüklenen sekme: altında başka Pusula varsa oraya geçer, yoksa kendi penceresini açar.
  sekmeAyir: ({ id }) => {
    const s = bul(id), c = screen.getCursorScreenPoint()
    if (!s) return
    const p = penler.find((x) => { const b = x.win.getBounds(); return x !== s.pen && !x.win.isMinimized() && (s.gizli || !x.gizli) && c.x >= b.x && c.x < b.x + b.width && c.y >= b.y && c.y < b.y + b.height })
    if (p) sekmePencereye(s, p); else if (sekmeler.some((x) => x !== s && x.pen === s.pen)) sekmeAyir(s, c)
  },
  sekmeKaydir: (yon) => { const l = alanSekmeleri(), i = l.findIndex((s) => s.id === Pn.aktif), h = l[i + yon]; if (h) KOMUT.sekmeTasi({ id: Pn.aktif, hedef: h.id }) },
  aramaAc: () => { if (A()?.url && Pn.cam.wc()) Pn.cam.ac('yaz', { ara: true }); else adreseOdaklan() },
  menuAc: () => Pn.cam.ac('menu'),
  imlecGez: () => { imlecAcik = !imlecAcik; sekmeler.forEach(imlecKur); not(imlecAcik ? 'Yazı imleci açık. Oklarla gez, Shift ile seç. Kapatmak için F7.' : 'Yazı imleci kapalı.') },
  indirmeYeriSec: async () => { const { filePaths: [f] } = await dialog.showOpenDialog(Pn.win, { title: 'İndirilenlerin kaydedileceği klasör', defaultPath: indirmeYeri(), properties: ['openDirectory'] }); if (f) veri.ayarlar.indirmeYeri = f },
  hepsiniUyut: () => bellek.hepsiniUyut(),
  magaza: () => KOMUT.yeniSekmede(eklentiler.MAGAZA),
  eklentiAyar: (id) => { const e = eklentiler.liste().find((x) => x.id === id); if (e?.ayar) sekmeAc({ url: e.ayar, yanina: Pn.aktif }) },
  // Cam odağı bıraktıktan sonra açılır, yoksa eklenti penceresi hemen kapanır.
  eklentiAc: ({ id, x, y, w, h }) => { const p = su(); setTimeout(() => ic(p, () => eklentiler.ac(String(id), { x: Math.round(x), y: Math.round(y), width: Math.round(w), height: Math.round(h) })), 80) },
  uygSabitle: (id) => { const l = veri.uygSabit; veri.uygSabit = l.includes(id) ? l.filter((x) => x !== id) : eglence.tanim(id) ? [...l, id] : l },
  eklentiSabitle: (id) => { const l = veri.eklentiSabit; veri.eklentiSabit = l.includes(id) ? l.filter((x) => x !== id) : [...l, String(id)] },
  eklentiMenu: (id) => {
    const e = eklentiler.liste().find((x) => x.id === id)
    if (!e) return
    const m = (label, click, enabled = true) => ({ label, enabled, click: () => { Promise.resolve(click()).then(bildir) } })
    menuAc([{ label: e.ad, enabled: false }, { type: 'separator' }, m(veri.eklentiSabit.includes(id) ? 'Sabitlemeyi kaldır' : 'Sabitle', () => KOMUT.eklentiSabitle(id)), m('Eklenti ayarları', () => KOMUT.eklentiAyar(id), !!e.ayar), m('Eklentiyi kaldır', () => eklentiler.kaldir(id))], Pn.win)
  },
  eklentiKur: (id) => eklentiler.yukle(String(id)),
  eklentiKaldir: (id) => eklentiler.kaldir(id),
  girisCerez: ({ kok, izin }) => { cerezSoruldu.add(String(kok)); 
    // Çerezler zaten çalışıyorsa sayfa yenilenmez, girişin ortasında kalınmaz.
    if (cerezGecici.has(kok)) { const l = aile(kok); l.forEach((x) => cerezGecici.delete(x)); if (izin) { veri.cerezli = [...new Set([...veri.cerezli, ...l])]; return kaydet() } l.forEach((x) => cerezRed.add(x)); return cerezSupur() }
    if (izin && kalkan.kok(A()?.url || '') === kok && !cerezSerbest(A().url)) return KOMUT.siteCerezi()
  },
  siteCerezi: async () => {
    const k = kalkan.kok(A()?.url || '')
    if (!k) return
    const acik = cerezliMi(k), l = aile(k)
    l.forEach((x) => { cerezGecici.delete(x); if (acik) cerezRed.add(x); else cerezRed.delete(x) })
    veri.cerezli = veri.cerezli.filter((x) => !l.includes(x))
    if (!acik) veri.cerezli.push(...l)
    cerezSoruldu.add(k)
    kaydet()
    await cerezSupur()
    wcA()?.reload()
  },
  // Yalnızca bu siteyi VPN ile açar ya da vazgeçer.
  vpnSite: async (k) => {
    k ??= kalkan.kok(A()?.url || '')
    if (!k || typeof k !== 'string') return not('Önce bir site aç.')
    const acik = veri.vpnSiteler.includes(k)
    veri.vpnSiteler = acik ? veri.vpnSiteler.filter((x) => x !== k) : [...veri.vpnSiteler, k]
    siteUyg.yenile(k)
    for (const s of [...sekmeler]) if (!s.pdf && webMi(s.url) && kalkan.kok(s.url) === k) { if (canli(s)) sekmeDegistir(s, s.url, !acik); else s.vpnli = !acik }
    await eglence.vekilYenile()
    torAyarla(true)
    not(acik ? `${k} artık doğrudan açılıyor.` : `${k} yalnızca VPN ile açılacak.`)
  },
  varsayilanYap: async () => {
    try { await varsayilan.sec(); not('Açılan Windows ekranında “Varsayılan yap” düğmesine bas.', 9000) } catch (e) { console.error('Varsayılan', e.message); not('Windows’a kayıt yapılamadı.') }
  },
  pdfAc: async () => { const { filePaths: [f] } = await dialog.showOpenDialog(Pn.win, { title: 'PDF aç', filters: [{ name: 'PDF', extensions: ['pdf'] }], properties: ['openFile'] }); if (f) pdf.dosyaAc(f) },
  yazdir: () => (A()?.pdf && canli(A()) ? pdf.soyle(A(), 'yazdir') : ekler.komutlar.yazdir()),
  pdf: () => (A()?.pdf && canli(A()) ? pdf.soyle(A(), 'farkli') : ekler.komutlar.pdf()),
  sayfaKaydet: () => (A()?.pdf && canli(A()) ? pdf.soyle(A(), 'kaydet') : ekler.komutlar.sayfaKaydet()),
  pdfDuzenle: () => pdf.sekmeden(A()),
  vpn: () => KOMUT.ayar({ ad: 'vpn', deger: !veri.ayarlar.vpn }),
  ayar: async ({ ad, deger }) => {
    if (!Object.hasOwn(veri.ayarlar, ad)) return
    veri.ayarlar[ad] = deger
    if (ad === 'hizliAc') require('./isit').ayarla(deger)
    if (ad === 'sizintiBak' && deger) kasa.haftalik()
    if (ad === 'siteTema') nativeTheme.themeSource = deger
    if (ad === 'vpn') { await vpnUygula(); if (!deger) { for (const s of sekmeler) if (s.hata && canli(s)) git(s, s.url, false, true); eglence.yenidenDene() } }
    if (ad === 'cerezEngelle' && deger) await cerezSupur()
  },
  verileriSil: async ({ sure = 0, gecmis = true, indirme = true, cerez = true, onbellek = true } = {}) => {
    const ne = [gecmis && 'geçmiş', indirme && 'indirme listesi', cerez && 'çerezler ve site verileri', onbellek && 'önbellek'].filter(Boolean)
    if (!ne.length) return not('Silinecek bir şey seçmedin.')
    if (!await soruSor('Seçilen veriler silinsin mi?', `Silinecekler: ${ne.join(', ')}. ${cerez ? 'Sitelerden ve uygulamalardan çıkış yapılır. ' : ''}Bu işlem geri alınamaz.`, 'Sil')) return
    const sinir = sure ? Date.now() - sure : 0
    if (gecmis) { veri.gecmis = sinir ? veri.gecmis.filter((g) => g.zaman < sinir) : []; kapananlar.length = 0; veri.kapananPen = []; veri.video = veri.video.filter((v) => sinir && v.zaman < sinir); depo.yaz('gecmis'); if (!sure) { veri.engel = {}; depo.yaz('engel') } }
    if (indirme) { indirmeler = indirmeler.filter((i) => i.durum === 'suruyor' || (sinir && Number(String(i.id).split('-')[0]) < sinir)); indirmeSakla() }
    const n = [NORMAL, NORMAL_VPN].map((p) => session.fromPartition(p))
    if (cerez) await Promise.all([...n.map((x) => x.clearStorageData()), eglence.herSeyiSil()])
    if (onbellek) await Promise.all(n.map((x) => x.clearCache()))
    olayHepsi('gecmisDegisti')
    not('Seçtiğin veriler silindi.')
  },
  indirmeIptal: (id) => indirmeler.find((i) => i.id === id)?.oge?.cancel(),
  indirmeGoster: (id) => { const i = indirmeler.find((x) => x.id === id); if (i?.yol) shell.showItemInFolder(i.yol) },
  ara: ({ metin, geri, yeni }) => { if (A()?.pdf && canli(A())) return pdf.soyle(A(), 'ara', { metin, geri, yeni }); if (metin) wcA()?.findInPage(metin, { forward: !geri, findNext: !!yeni }); else wcA()?.stopFindInPage('clearSelection') },
  araBitir: () => { const w = wcA(); if (A()?.pdf && w) { pdf.soyle(A(), 'ara', {}); return w.focus() } w?.stopFindInPage('keepSelection'); w?.focus() },
  yakinlik: (d) => { const s = A(), w = wcA(); if (w && s.pdf) return pdf.soyle(s, 'yakinlik', d); if (w) { s.yakin = olcekle(w, d); Pn.cam?.yolla('olcek', { yuzde: s.yakin }) } },
  alanlar: (l) => { Pn.alanlar = Array.isArray(l) ? l : []; yerlestir(); eglence.sigdir(Pn.alanlar) }
}

function arkaKoy(f) {
  let g = nativeImage.createFromPath(f)
  if (g.isEmpty()) return not('Bu fotoğraf açılamadı.')
  if (g.getSize().width > 2200) g = g.resize({ width: 2200, quality: 'best' })
  fs.writeFileSync(path.join(app.getPath('userData'), 'arka.jpg'), g.toJPEG(86))
  Object.assign(veri.ayarlar, { arka: 'foto', arkaNo: Date.now(), arkaRenk: fotoRengi(g) }); kaydet(); bildir()
}
const fotoRengi = (g) => require('./renk').baskin(g.resize({ width: 64, height: 64, quality: 'good' }).toBitmap())
function alanTasi(s, id) {
  if (s.alan === id) return
  if (Pn.aktif === s.id) { const l = alanSekmeleri(s.alan).filter((x) => x !== s); if (l.length) sekmeSec(l.at(-1).id); else sekmeAc({ alan: s.alan }) }
  s.alan = id
}
let girisBekleyen = null
app.on('login', (e, wc, _d, bilgi, cb) => {
  const s = wcSekmesi(wc)
  if (!s || bilgi.isProxy || !Pn.win) return
  e.preventDefault()
  ic(s.pen, girisSor, bilgi, cb)
})
function girisSor(bilgi, cb) {
  girisBekleyen?.()
  girisBekleyen = cb
  Pn.katman.ac({ tur: 'giris', orta: true, y: 120, odak: true, veri: { host: bilgi.host, alan: bilgi.realm }, kapaninca: () => setTimeout(() => { if (girisBekleyen === cb) KOMUT.girisYap(null) }, 300) })
}

async function temizle() {
  veri.gecmis = []
  veri.video = []
  veri.engel = {}
  veri.indirmeler = []
  await Promise.all([...[NORMAL, NORMAL_VPN].map((p) => session.fromPartition(p)).flatMap((n) => [n.clearStorageData(), n.clearCache()]), eglence.herSeyiSil()])
  depo.yaz()
}

function sagMenu(s, p) {
  const wc = s.view.webContents
  const m = []
  const ayrac = () => m.length && m.push({ type: 'separator' })
  const ac = (url, gizli) => { const y = sekmeAc({ gizli, yanina: s.id, sec: false }); y.url = url; viewHazirla(y) }
  if (webMi(p.linkURL)) {
    m.push({ label: 'Bağlantıyı yeni sekmede aç', click: () => ac(p.linkURL, s.gizli) },
      { label: 'Bağlantıyı yeni pencerede aç', click: () => pencereAc({ gizli: s.gizli, url: p.linkURL }) },
      { label: 'Bağlantıyı gizli sekmede aç', click: () => ac(p.linkURL, true) },
      { label: 'Bağlantıyı kopyala', click: () => clipboard.writeText(p.linkURL) })
  }
  if (p.mediaType === 'image' && p.srcURL) {
    ayrac()
    m.push({ label: 'Resmi yeni sekmede aç', enabled: webMi(p.srcURL), click: () => ac(p.srcURL, s.gizli) }, { label: 'Resmi kaydet', click: () => wc.downloadURL(p.srcURL) }, { label: 'Resim adresini kopyala', click: () => clipboard.writeText(p.srcURL) },
      { label: 'Resmi kopyala', click: () => wc.copyImageAt(p.x, p.y) })
  }
  if (p.mediaType === 'video' && bul(s.id)) { ayrac(); m.push({ label: 'Küçük pencerede oynat', click: () => videoKucult(s) }) }
  if (p.isEditable) {
    ayrac()
    if (p.misspelledWord) { for (const o of p.dictionarySuggestions.slice(0, 5)) m.push({ label: o, click: () => wc.replaceMisspelling(o) }); m.push({ label: `"${p.misspelledWord}" sözcüğünü sözlüğe ekle`, click: () => wc.session.addWordToSpellCheckerDictionary(p.misspelledWord) }, { type: 'separator' }) }
    m.push({ label: 'Kes', role: 'cut' }, { label: 'Kopyala', role: 'copy' }, { label: 'Yapıştır', role: 'paste' }, { label: 'Tümünü seç', role: 'selectAll' })
  } else if (p.selectionText.trim()) {
    ayrac()
    const t = p.selectionText.trim()
    m.push({ label: 'Kopyala', role: 'copy' },
      { label: `"${t.slice(0, 24)}${t.length > 24 ? '…' : ''}" için ara`, click: () => ac(ara(t, veri.ayarlar.motor), s.gizli) },
      { label: 'Türkçeye çevir', click: () => ac('https://translate.google.com/?sl=auto&tl=tr&text=' + encodeURIComponent(t.slice(0, 3000)), s.gizli) })
    if (bul(s.id)) m.push({ label: 'Notlara ekle', click: () => { KOMUT.notEkle({ sayfa: true, metin: t }); not('Notlara eklendi.'); bildir() } })
  }
  if (!m.length) {
    m.push({ label: 'Geri', enabled: wc.navigationHistory.canGoBack(), click: () => gezin(wc, -1) }, { label: 'İleri', enabled: wc.navigationHistory.canGoForward(), click: () => gezin(wc, 1) },
      { label: 'Yenile', click: () => wc.reload() }, { type: 'separator' }, { label: 'Yazdır', click: () => wc.print() })
    if (bul(s.id) && webMi(s.url)) m.push({ label: 'Okuma modu', click: () => okuma.okuma() }, { label: 'Tüm sayfanın görüntüsünü al', click: () => goruntu.komutlar.goruntu('tam') }, { label: 'Masaüstüne uygulama olarak ekle', click: () => siteUyg.komutlar.siteUygEkle().then(bildir) }, { type: 'separator' }, { label: 'Sayfa kaynağını göster', click: () => KOMUT.kaynak() })
  }
  const ek = bul(s.id) && !s.gizli ? eklentiler.menu(wc, p) : []
  if (ek.length) m.push({ type: 'separator' }, ...ek)
  m.push({ type: 'separator' }, { label: 'İncele', click: () => wc.inspectElement(p.x, p.y) })
  menuAc(m, BrowserWindow.fromWebContents(wc) || Pn.win)
}

// Menü seçimi, menünün açıldığı pencerede çalışır.
function solUstMenu() {
  const m = (label, d) => ({ label, type: 'radio', checked: veri.ayarlar.solUst === d, click: () => { veri.ayarlar.solUst = d; bildir() } })
  menuAc([{ label: 'Medya denetimi', enabled: false }, m('Otomatik', 'oto'), m('Kapalı', 'kapali')], Pn.win)
}
function menuAc(l, window) {
  const p = su(), bagla = (x) => ({ ...x, ...(x.click ? { click: (...a) => ic(p, x.click, ...a) } : {}), ...(Array.isArray(x.submenu) ? { submenu: x.submenu.map(bagla) } : {}) })
  Menu.buildFromTemplate(l.map((x) => (x instanceof MenuItem ? x : bagla(x)))).popup({ window })
}

// Görünmeyen menü: kısayollar sayfa odaktayken de çalışsın diye.
function kisayollar() {
  // Site uygulaması penceresinde yalnızca o sayfaya uyan tuşlar çalışır.
  const tusla = (w, komut, f) => {
    const p = pencereler.bul(w)
    if (p || !w || w.isDestroyed()) return ic(p, f)
    const wc = w.webContents
    ;({ sekmeKapat: () => w.close(), pencereKapat: () => w.close(), yenile: () => wc.reload(), zorlaYenile: () => wc.reloadIgnoringCache(), geri: () => wc.navigationHistory.goBack(), ileri: () => wc.navigationHistory.goForward(), tamEkran: () => w.setFullScreen(!w.isFullScreen()), gelistirici: () => wc.toggleDevTools(), yazdir: () => wc.print(), pencereYeni: f, sekmeAc: f })[komut]?.()
  }
  const k = (accelerator, komut, v) => ({
    label: komut, accelerator, click: (_m, w) => tusla(w, komut, () => {
      // Odak paneldeyken Ctrl+W sekmeyi değil paneli kapatır, Ctrl+R uygulamayı yeniler.
      const u = eglence.odakta()
      const es = u && { sekmeKapat: 'uygAc', yenile: 'uygYenile', geri: 'uygGeri', yakinlik: 'uygYakin' }[komut]
      Promise.resolve(es ? KOMUT[es](komut === 'yakinlik' ? { id: u, d: v } : u) : KOMUT[komut](v)).catch((e) => console.error(komut, e)); bildir()
    })
  })
  const o = (accelerator, ad, v) => ({ label: ad, accelerator, click: (_m, w) => tusla(w, ad, () => { if (ad === 'adres') return adreseOdaklan(); arayuzeOdaklan(); olay(ad, v) }) })
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'Düzen', submenu: ['undo', 'redo', 'cut', 'copy', 'paste', 'selectAll'].map((role) => ({ role })) },
    {
      label: 'Pusula', submenu: [
        k('Ctrl+T', 'sekmeAc'), k('Ctrl+N', 'pencereYeni'), k('Ctrl+Shift+N', 'pencereYeni', { gizli: true }), k('Ctrl+W', 'sekmeKapat'), k('Ctrl+Shift+W', 'pencereKapat'), k('Ctrl+K', 'aramaAc'), k('Ctrl+E', 'aramaAc'), k('Ctrl+Shift+K', 'komutAc'), k('Ctrl+Shift+Y', 'zekaAc'), k('Alt+F', 'menuAc'), k('F7', 'imlecGez'), k('Ctrl+Shift+PageDown', 'sekmeKaydir', 1), k('Ctrl+Shift+PageUp', 'sekmeKaydir', -1),
        k('Ctrl+Tab', 'sekmeSirasi', 1), k('Ctrl+Shift+Tab', 'sekmeSirasi', -1),
        k('Alt+Left', 'geri'), k('Alt+Right', 'ileri'), k('Ctrl+R', 'yenile'), k('F5', 'yenile'), k('Ctrl+Shift+R', 'zorlaYenile'), k('Ctrl+F5', 'zorlaYenile'), k('Shift+F5', 'zorlaYenile'),
        k('Ctrl+D', 'yerImi'), k('Ctrl+Shift+D', 'hepsiniImle'), k('Ctrl+Shift+T', 'kapananAc'), k('Ctrl+P', 'yazdir'), k('Ctrl+O', 'pdfAc'), k('Ctrl+S', 'sayfaKaydet'), k('Ctrl+U', 'kaynak'), k('Ctrl+Shift+X', 'goruntu', 'tam'), k('Alt+R', 'okuma'), k('Alt+Home', 'evAc'), k('Ctrl+F4', 'sekmeKapat'), k('Ctrl+PageDown', 'sekmeSirasi', 1), k('Ctrl+PageUp', 'sekmeSirasi', -1), k('Ctrl+Shift+Z', 'notGeri'),
        ...Array.from({ length: 9 }, (_, i) => k(`Ctrl+${i + 1}`, 'sekmeNo', i + 1)), ...Array.from({ length: 9 }, (_, i) => k(`Alt+${i + 1}`, 'alanNo', i + 1)), k('Ctrl+Shift+S', 'bol'), k('Ctrl+Shift+P', 'pip'), k('Ctrl+Shift+E', 'uygSon'),
        k('Ctrl+Plus', 'yakinlik', 0.5), k('Ctrl+=', 'yakinlik', 0.5), k('Ctrl+-', 'yakinlik', -0.5), k('Ctrl+0', 'yakinlik', 0),
        o('Ctrl+L', 'adres'), o('Ctrl+F', 'bulAc'), o('Ctrl+H', 'panel', 'gecmis'), o('Ctrl+Shift+B', 'panel', 'yerimleri'), o('Ctrl+J', 'panel', 'indirilenler'), o('Ctrl+Shift+A', 'panel', 'sekmeler'), o('Shift+Escape', 'panel', 'gorevler'), o('Alt+D', 'adres'), o('F6', 'adres'), o('F3', 'bulSonraki', 1), o('Shift+F3', 'bulSonraki', -1), o('Ctrl+G', 'bulSonraki', 1), o('Ctrl+Shift+G', 'bulSonraki', -1), o('Ctrl+Shift+O', 'panel', 'yerimleri'), o('Ctrl+Shift+Delete', 'panel', 'ayarlar:gizlilik'),
        k('F11', 'tamEkran'), k('F12', 'gelistirici'), k('Ctrl+Shift+I', 'gelistirici'), k('Ctrl+Shift+J', 'gelistirici')
      ]
    }
  ]))
}

// ---------- Başlangıç ----------
const icinde = (p, f) => () => ic(p, f)
ipcMain.on('yap', (e, komut, v) => {
  const p = pencereler.kimin(e.sender)
  if (!p || !Object.hasOwn(KOMUT, komut)) return
  ic(p, () => (/^(cam|pencere)/.test(komut) ? Promise.resolve() : hazirlik).then(icinde(p, () => KOMUT[komut](v))).catch((h) => console.error(komut, h))
    .finally(() => { if (!/^(alanlar|katman|cam|pencere)/.test(komut)) bildir() }))
})
// Adres satırı önerileri: açık sekmeler, yer imleri, geçmiş ve istenirse arama önerileri.
async function oner(q) {
  const k = q.trim().toLocaleLowerCase('tr'), kel = k.split(/\s+/)
  const uyar = (x) => { const m = `${x.baslik || ''} ${x.url.replace(/^https?:\/\/(www\.)?/, '')}`.toLocaleLowerCase('tr'); return kel.every((w) => m.includes(w)) }
  const l = [], var_ = new Set()
  const ekle = (tur, x) => { if (var_.has(x.url)) return; var_.add(x.url); l.push({ tur, url: x.url, baslik: x.baslik || x.url, id: x.id }) }
  for (const s of sekmeler) if (s.id !== Pn.aktif && webMi(s.url) && !s.gizli && !Pn.gizli && l.length < 2 && uyar(s)) ekle('sekme', s)
  for (const y of veri.yerImleri) { if (l.length >= 4) break; if (uyar(y)) ekle('yerimi', y) }
  const puan = new Map()
  for (const g of veri.gecmis) { if (!uyar(g)) continue; const p = puan.get(g.url) || { ...g, n: 0 }; p.n += host(g.url).replace(/^www\./, '').startsWith(k) ? 4 : 1; puan.set(g.url, p); if (puan.size > 300) break }
  for (const g of [...puan.values()].sort((a, b) => b.n - a.n)) { if (l.length >= 7) break; ekle('gecmis', g) }
  let arama = []
  if (veri.ayarlar.oneriAc && !A()?.gizli && !webMi(q) && !/^\S+\.\S+$/.test(q.trim())) {
    try {
      const y = await Promise.race([session.fromPartition(NORMAL).fetch('https://duckduckgo.com/ac/?type=list&q=' + encodeURIComponent(q.slice(0, 100))), new Promise((_t, r) => setTimeout(r, 700))])
      const j = await y.json(); arama = (Array.isArray(j[1]) ? j[1] : []).filter((x) => typeof x === 'string').slice(0, 4)
    } catch {}
  }
  const M = { tur: 'arama', baslik: q.trim(), url: ara(q.trim(), veri.ayarlar.motor) }
  return [...l.slice(0, arama.length ? 5 : 7), M, ...arama.filter((x) => x !== q.trim()).map((x) => ({ tur: 'arama', baslik: x, url: ara(x, veri.ayarlar.motor) }))]
}
function gorevler() {
  const ad = new Map()
  const koy = (wc, t) => { if (wc && !wc.isDestroyed()) { const p = wc.getOSProcessId(); ad.set(p, [...(ad.get(p) || []), t]) } }
  for (const p of penler) { koy(p.win.webContents, { ad: 'Pusula arayüzü' }); koy(p.cam.wc(), { ad: 'Cam arayüz' }); koy(p.katman.wc(), { ad: 'Bildirimler' }) }
  for (const s of sekmeler) if (canli(s)) koy(s.view.webContents, { ad: s.baslik || host(s.url) || 'Sekme', sekme: s.id })
  for (const c of eglence.canlilar()) koy(c.view.webContents, { ad: host(c.url) })
  for (const w of siteUyg.sayfalar()) koy(w, { ad: w.getTitle() })
  const T = { Browser: 'Pusula çekirdeği', GPU: 'Grafik', Utility: 'Yardımcı' }
  return app.getAppMetrics().map((m) => { const l = ad.get(m.pid); return { ad: l ? l.map((x) => x.ad).join(', ') : m.type === 'Tab' ? 'Sayfa içi çerçeve ya da eklenti' : (T[m.type] || m.type) + (m.name && m.type === 'Utility' ? ` (${m.name})` : ''), sekme: l?.find((x) => x.sekme)?.sekme, mb: Math.round(m.memory.privateBytes / 1024), islemci: Math.round(m.cpu.percentCPUUsage) } }).sort((a, b) => b.mb - a.mb)
}
ipcMain.handle('sor', (e, konu, v) => { const p = pencereler.kimin(e.sender); return p ? ic(p, cevapla, konu, v) : null })
function cevapla(konu, v) {
  if (konu === 'onizleme') return resimler.get(v) || null
  if (konu === 'arka') { try { return 'data:image/jpeg;base64,' + fs.readFileSync(path.join(app.getPath('userData'), 'arka.jpg')).toString('base64') } catch { return null } }
  if (konu === 'oner') return oner(String(v || '').slice(0, 300))
  if (konu === 'profiller') { profiller.oku(); return profiller.durum() }
  if (konu === 'hesapAc') return hesap.olustur(v || {})
  if (konu === 'hesapGir') return hesap.giris(v || {})
  if (konu === 'hesapParola') return hesap.parola(v || {})
  if (konu === 'hava') return hava.durum()
  if (konu === 'sehir') return hava.sehirler(v).catch(() => null)
  if (konu === 'ozet') return engelOzet()
  if (konu === 'yedekler') return yedek.liste()
  if (konu === 'video') return video.durum(wcA())
  if (konu === 'kasa') return kasa.liste()
  if (konu === 'kimlikler') return kasa.kimlikler()
  if (konu === 'kasaGoster') return kasa.goster(v)
  if (konu === 'tarayicilar') return ekler.tarayicilar()
  if (konu === 'aktar') return ekler.aktarYap(v || {}).finally(bildir)
  if (konu === 'gorevler') return gorevler()
  if (konu === 'gecmis') {
    const q = String(v || '').toLocaleLowerCase('tr')
    return veri.gecmis.filter((g) => !q || `${g.baslik} ${g.url}`.toLocaleLowerCase('tr').includes(q)).slice(0, 200)
  }
  if (konu === 'tamamla') {
    const q = String(v || '').toLowerCase()
    if (q.length < 2) return null
    for (const g of [...veri.hizli, ...veri.yerImleri, ...veri.gecmis]) {
      const h = host(g.url).replace(/^www\./, '')
      if (h.startsWith(q)) return h
    }
  }
  return null
}

app.on('second-instance', (_e, argv, klasor) => {
  const u = siteUyg.argdan(argv)
  if (u && siteUyg.ac(u)) return
  disaridanAl(argv, klasor || '.')
  const p = pencereler.normal()
  if (p) { penOne(p); if (p.geriYuklendi) ic(p, bekleyenAc) } else if (penler.length) pencereAc(); else acilis()
})

// Sayfa içi reklam kuralları. İstek web sayfasından gelir: yalnızca kendi sekmesini etkileyebilir.
// Reklam listesinin sayfa içi betikleri (kalkan.gizleme().scripts) bilerek verilmez: birbirleriyle çakışıp YouTube'u açılmaz hale getiriyorlar.
ipcMain.on('kalkan-betik', (e, url) => { e.returnValue = wcSekmesi(e.sender) && googleGiris(url) ? [`Object.defineProperty(Navigator.prototype,'userAgent',{get:()=>${JSON.stringify(TAM_KIMLIK)},configurable:true})`] : wcSekmesi(e.sender) && webMi(url) && !girisMi(url) ? [medya.BETIK] : [] })
ipcMain.on('kalkan-dom', (e, v) => {
  const s = wcSekmesi(e.sender)
  if (!s || !kalkanAcik(s)) return
  const l = (x) => Array.isArray(x) ? x.filter((y) => typeof y === 'string').slice(0, 5000) : []
  try {
    const css = kalkan.gizleme(s.url, { classes: l(v?.classes), ids: l(v?.ids), hrefs: l(v?.hrefs) }).styles
    if (css) e.sender.insertCSS(css, { cssOrigin: 'user' }).catch(() => {})
  } catch (h) { console.error('Gizleme', h.message) }
})

// Pencere hemen görünür. Oturumlar, VPN ve eklentiler hazır olmadan hiçbir site açılmaz, komutlar da o ana kadar bekler.
let hazirOldu = null
const hazirlik = new Promise((r) => { hazirOldu = r })
app.whenReady().then(async () => {
  const uyg = siteUyg.argdan(process.argv)
  oturumKur(session.defaultSession, false)
  pdf.kur()
  for (const p of BOLUMLER) session.fromPartition(p).registerPreloadScript({ type: 'frame', id: 'kalkan', filePath: path.join(__dirname, 'sayfa-preload.js') })
  nativeTheme.themeSource = veri.ayarlar.siteTema
  session.fromPartition(NORMAL).setSpellCheckerLanguages(['tr', 'en-US'].filter((d) => session.defaultSession.availableSpellCheckerLanguages.includes(d)))
  // Eklenti düğmeleri arayüz yüklenmeden önce kaydedilmeli, bu yüzden pencereden önce başlar.
  const eklentili = eklentiler.kur(session.fromPartition(NORMAL)).catch((e) => console.error('Eklentiler', e))
  const vekil = vpnUygula() // sekmelerden önce: açılışta IP sızmasın
  if (veri.ayarlar.vpn) await vekil
  odak.kur()
  if (!uyg) acilis()
  await vekil
  cerezSupur().catch(() => {})
  oturumKur(session.fromPartition(NORMAL), false)
  oturumKur(session.fromPartition(GIZLI), true)
  oturumKur(session.fromPartition(NORMAL_VPN), false)
  oturumKur(session.fromPartition(GIZLI_VPN), true)
  disaridanAl(process.argv, process.cwd())
  await eklentili
  hazirOldu()
  if (uyg && !siteUyg.ac(uyg)) acilis()
  // Liste okunana kadar site istekleri kendiliğinden bekler. Pencerenin çizilmesini geciktirmesin diye sona kalır.
  setImmediate(() => kalkan.yukle(listeGetir).then(bildir))
  setTimeout(() => {
    yedek.baslat(); hesap.baslat(); guncelle.kur(); yeniGoster(); fiyat.baslat()
    setTimeout(() => kasa.haftalik(), 90000)
    if (veri.ayarlar.arka === 'foto' && !veri.ayarlar.arkaRenk) { const g = nativeImage.createFromPath(path.join(app.getPath('userData'), 'arka.jpg')); if (!g.isEmpty()) { veri.ayarlar.arkaRenk = fotoRengi(g); bildir() } }
    if (yerles.yaninda) { siteUyg.onar(); if (!yerles.profil) { yerles.kisayolOnar(); varsayilan.onar().catch((e) => console.error('Kayıt', e.message)) } }
  }, 4000)
})

// Güncellemeden sonraki ilk açılışta neler eklendiğini gösterir. Atlanan sürümlerin yenilikleri de listelenir. Yeni kurana gösterilmez.
function yenilikler(hepsi = false) {
  let l = []
  try { l = JSON.parse(fs.readFileSync(path.join(__dirname, 'yenilikler.json'), 'utf8')) } catch {}
  const no = (v) => String(v).split('.').reduce((a, x) => a * 1000 + (Number(x) || 0), 0), son = veri.sonSurum
  return hepsi ? l.slice(0, 5) : son ? l.filter((x) => no(x.surum) > no(son)).slice(0, 5) : l.slice(0, 1)
}
function yeniGoster(hepsi = false) {
  const surum = app.getVersion()
  if (!hepsi && (veri.sonSurum === surum || !veri.kurulum)) { if (veri.sonSurum !== surum) { veri.sonSurum = surum; kaydet() } return }
  const l = yenilikler(hepsi), p = pencereler.normal() || penler[0]
  if (!l.length || !p) return
  if (p.cam.kart('yeni', { tur: 'yeni', sagda: true, veri: { surum, l } }) && !hepsi) { veri.sonSurum = surum; kaydet() }
}

// ---------- Pencereler ----------
const konumu = (p) => ({ ...p.win.getNormalBounds(), ...(p.win.isMaximized() ? { buyuk: true } : {}), alan: p.alan })
const sekmeKaydi = (s) => ({ url: s.url, baslik: s.baslik, alan: s.alan, sabit: s.sabit, ...(s.grup ? { grup: s.grup } : {}), ...(s.vpnli ? { vpnli: true } : {}), ...(s.id === s.pen.aktif ? { a: 1 } : {}) })
const kalici = (p) => sekmeler.filter((s) => s.pen === p && !s.gizli && s.url)
// Gizli pencereler yazılmaz. Kayıtlı sekmeler geri yüklenmeden önce üzerlerine boş liste yazılmaz.
function oturumSakla() {
  const l = penler.filter((p) => !p.gizli && !p.win.isDestroyed())
  if (!l.length || l.some((p) => !p.geriYuklendi)) return
  veri.sekmeler = l.flatMap((p, i) => kalici(p).map((s) => ({ ...sekmeKaydi(s), ...(i ? { p: i } : {}) })))
  veri.pencereler = l.map(konumu)
}
// Ekranı değişmiş ya da çıkarılmış olabilir: kayıtlı yer görünmüyorsa kullanılmaz.
const yerSec = (k) => {
  if (![k?.x, k?.y, k?.width, k?.height].every(Number.isFinite)) return { width: 1280, height: 820 }
  const gorunur = screen.getAllDisplays().some(({ workArea: a }) => k.x < a.x + a.width - 120 && k.x + k.width > a.x + 120 && k.y >= a.y - 10 && k.y < a.y + a.height - 80)
  return { width: k.width, height: k.height, ...(gorunur ? { x: k.x, y: k.y } : {}) }
}
const penOne = (p) => { if (p.win.isMinimized()) p.win.restore(); p.win.show(); p.win.focus() }

// Kaldığı yerden başlar: her pencere kendi yerinde, kendi sekmeleriyle açılır.
function acilis() {
  const eski = veri.ayarlar.sekmeleriAc && !veri.ayarlar.cikistaSil ? veri.sekmeler : []
  const n = Math.min(12, 1 + Math.max(0, ...eski.map((e) => Number(e.p) || 0))), l = Array.from({ length: n }, (_x, i) => ({ ...veri.pencereler[i], sekmeler: eski.filter((e) => (Number(e.p) || 0) === i) }))
  const dolu = l.filter((k) => k.sekmeler.length)
  for (const geri of dolu.length ? dolu : l.slice(0, 1)) pencereAc({ geri })
}

let bellekBasladi = false
function pencereAc({ gizli = false, geri = null, url = '', ust = su(), konum = null } = {}) {
  const p = pencereler.yeni({ gizli, alan: [geri?.alan, ust.alan, veri.alan].find((a) => veri.alanlar.some((x) => x.id === a)) })
  // Yeni pencere, açıldığı pencerenin biraz sağında ve altında durur.
  const u = ust.win && !ust.win.isDestroyed() ? ust.win.getNormalBounds() : null
  const yer = konum || (geri ? geri : u && { ...u, x: u.x + 36, y: u.y + 36 })
  p.win = new BrowserWindow({
    ...yerSec(yer), minWidth: 720, minHeight: 480, show: false, title: 'Pusula', icon: path.join(__dirname, '..', 'ui', 'pusula.ico'),
    backgroundColor: gizli ? '#16111f' : '#0b1f24', titleBarStyle: 'hidden',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), sandbox: true, contextIsolation: true }
  })
  if (yerles.profil) p.win.setAppDetails({ appId: 'Pusula.Tarayici.' + yerles.profil, appIconPath: path.join(__dirname, '..', 'ui', 'pusula.ico'), relaunchCommand: `"${process.execPath}"${app.isPackaged ? '' : ` "${app.getAppPath()}"`} --profil=${yerles.profil}`, relaunchDisplayName: 'Pusula, ' + (profiller.durum().liste.find((x) => x.id === yerles.profil)?.ad || 'profil') })
  const w = p.win, icte = (f) => (...a) => ic(p, f, ...a), dinle = (ad, f) => w.on(ad, icte(f))
  const odakGeri = icte(() => { const x = wcA(); if (x && A().url && !A().hata) x.focus(); else w.webContents.focus() })
  const ortak = { pencere: () => (w.isDestroyed() ? null : w), durum: icte(() => durumYap(true)), odakGeri }
  // Kutular ve bir alana bağlı öneriler camda açılır. Cam görünmüyorsa (tam ekran) ayrı görünüm kullanılır.
  const duz = require('./katman')(ortak), CAMLI = { goruntu: 'kutu', kasaKaydet: 'kutu', girisCerez: 'kutu', kasaSec: 'liste', formSec: 'liste' }, camda = {} // yer -> açık kutunun türü
  p.katman = { ...duz,
    ac: (k) => { const y = CAMLI[k.tur]; if (y && p.cam.kart(y, { ...k, kapaninca: () => { delete camda[y]; k.kapaninca?.() } })) camda[y] = k.tur; else return duz.ac(k) },
    kapat: (tur) => { for (const y of Object.keys(camda)) if (!tur || tur === camda[y]) p.cam.kartKapat(y); duz.kapat(tur) },
    acikTur: () => camda.kutu || camda.liste || duz.acikTur()
  }
  p.cam = require('./cam')({
    ...ortak, hazirlik, ayar: (k) => veri.ayarlar[k], tamEkran: () => !!p.tamEkran, kapaniyor: () => p.kapaniyor,
    // Sayfaların kapladığı yatay aralık. Yan panel açılınca cam sayfanın ortasında kalır.
    sayfa: () => { const l = p.alanlar.filter((a) => typeof a.id === 'number'); return l.length ? { x0: Math.min(...l.map((a) => a.x)), x1: Math.max(...l.map((a) => a.x + a.w)) } : { x0: 0, x1: w.getContentSize()[0] } },
    // Camın arkasındaki görüntü: açık sayfa, yoksa başlangıç ekranı
    kaynak: () => {
      const s = bul(p.aktif), [en, boy] = w.getContentSize()
      if (canli(s) && s.url && !s.hata && s.view.getVisible()) { const b = s.view.getBounds(); return { wc: s.view.webContents, alan: { x: b.x, y: b.y, w: b.width, h: b.height } } }
      return { wc: w.webContents, alan: { x: 0, y: 0, w: en, h: boy } }
    }
  })
  if (penler.length === 1) kisayollar()
  w.setMenuBarVisibility(false)
  p.cam.kur()
  w.on('page-title-updated', (e) => e.preventDefault())
  w.webContents.on('will-navigate', (e) => e.preventDefault())
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  // Pencere küçülürken gelen bildirim bazen eski boyu taşır, bu yüzden sayfa alanı bir kez daha sorulur.
  dinle('enter-full-screen', () => { yerlestir(); oturt() })
  dinle('leave-full-screen', () => {
    oturt()
    if (p.tamEkran) wcSekmeTamEkranCik(); setTimeout(() => olay('alanlarYenile'), 200) })
  dinle('focus', varsayilanBak)
  let yerZaman = null
  for (const ad of ['move', 'resize', 'maximize', 'unmaximize']) w.on(ad, () => { clearTimeout(yerZaman); yerZaman = setTimeout(bildir, 500) })
  dinle('close', (e) => {
    const k = sekmeler.filter((s) => s.pen === p && s.pdf?.kirli)
    if (k.length && dialog.showMessageBoxSync(w, { type: 'question', buttons: ['Kaydetmeden kapat', 'Vazgeç'], defaultId: 1, cancelId: 1, noLink: true, message: 'Kaydedilmemiş PDF var. Pencere kapatılsın mı?', detail: k.map((s) => s.pdf.ad).join(', ') }) !== 0) { e.preventDefault(); return }
    // Süren kayıt önce dosyaya tamamlanır.
    if (kayit.suruyor() && !p.kayitBekle) { e.preventDefault(); p.kayitBekle = true; kayit.bekle().finally(() => { if (!w.isDestroyed()) w.close() }); return }
    if (!p.kapaniyor && !p.gizli) {
      const l = kalici(p)
      if (l.length && penler.length > 1) kapananlar.push({ ...konumu(p), sekmeler: l.map(sekmeKaydi) })
      veri.kapananPen = kapananlar.filter((x) => x.sekmeler).slice(-3)
      oturumSakla()
    }
    p.kapaniyor = true
    if (penler.length === 1) { bellek.durdur(); bellekBasladi = false }
    eglence.kapat(p)
  })
  dinle('resize', () => {
    if (p.tamEkran) yerlestir()
    clearTimeout(p.oturtZ); p.oturtZ = setTimeout(icte(oturt), 200)
    if (p.katman.acikTur() !== 'giris') p.katman.kapat() })
  w.on('closed', () => {
    for (const s of sekmeler) if (s.pen === p && canli(s)) s.view.webContents.close()
    p.katman.wc()?.close()
    sekmeler = sekmeler.filter((s) => s.pen !== p)
    pencereler.sil(p)
    if (penler.length) { gizliTemizle(); bildir() } else { ses.kapat(); isci.kapat() }
  })
  w.webContents.once('did-finish-load', () => hazirlik.then(icte(() => {
    if (w.isDestroyed()) return
    p.giden = { im: 0, ikon: 0 } // sayfa yüklenmeden gönderilenler kaybolmuştur
    let sec = null
    for (const e of geri?.sekmeler || []) if (webMi(e.url) || /^file:.*\.pdf$/i.test(e.url)) {
      const s = sekmeAc({ pdf: /^file:/.test(e.url) ? pdf.geri(e.url) : null, url: e.url, baslik: e.baslik, sabit: !!e.sabit, grup: Number(e.grup) || 0, vpnli: !!e.vpnli, alan: veri.alanlar.some((a) => a.id === e.alan) ? e.alan : p.alan, sec: false })
      if (e.kayit) { s.kayit = e.kayit; s.kaydirma = e.kaydirma }
      if (e.a) sec = s
    }
    p.geriYuklendi = true
    if (url) sekmeAc({ url })
    else if (!p.aktif) { const son = sec || alanSekmeleri().at(-1); if (son) sekmeSec(son.id); else sekmeAc() }
    if (!p.gizli) bekleyenAc()
    bildir()
    varsayilanBak()
    if (yerles.tasindi) { yerles.tasindi = false; setTimeout(() => ic(p, not, 'Sekmelerin, şifrelerin ve ayarların yeni yerine taşındı.', 7000), 2500) }
  })))
  if (geri?.buyuk) w.maximize()
  w.show()
  w.loadFile(path.join(__dirname, '..', 'ui', 'index.html'))
  if (!bellekBasladi) { bellekBasladi = true; bellek.baslat() }
  return p
}
app.on('browser-window-focus', (_e, w) => { const p = pencereler.bul(w); if (p) pencereler.odaklandi(p) })

// Sekme, sayfası kapanmadan öbür pencereye geçer: video ve yarım kalan form sürer.
function sekmePencereye(s, p) {
  const eski = s.pen
  if (!p || p === eski || (p.gizli && !s.gizli)) return
  const kardes = ic(eski, alanSekmeleri, s.alan), k = kardes.indexOf(s)
  let komsu = kardes[k + 1] || kardes[k - 1]
  if (eski.tamEkran === s.id) { eski.tamEkran = null; eski.win.setFullScreen(false) }
  if (eski.bolme && [eski.bolme.sol, eski.bolme.sag].includes(s.id)) { komsu = bul(eski.bolme.sol === s.id ? eski.bolme.sag : eski.bolme.sol) || komsu; eski.bolme = null }
  sekmeler.splice(sekmeler.indexOf(s), 1); sekmeler.push(s)
  s.pen = p; s.grup = 0
  grupTemizle()
  if (canli(s)) { s.view.setVisible(false); eski.win.contentView.removeChildView(s.view); p.win.contentView.addChildView(s.view); if (eklentili(s)) eklentiler.sekmeTasindi(s.view.webContents, p.win) }
  if (eski.aktif === s.id) {
    eski.aktif = null
    if (!sekmeler.some((x) => x.pen === eski)) eski.win.close()
    else ic(eski, () => (komsu ? sekmeSec(komsu.id) : sekmeAc({ alan: s.alan })))
  }
  ic(p, sekmeSec, s.id)
  if (p.win.isVisible()) penOne(p)
}
function sekmeAyir(s, c = null) {
  const b = s.pen.win.getNormalBounds()
  sekmePencereye(s, pencereAc({ gizli: s.pen.gizli, ust: s.pen, konum: c && { ...b, x: c.x - 120, y: c.y - 40 } }))
}

function wcSekmeTamEkranCik() {
  const s = bul(Pn.tamEkran) || eglence.canlilar().find((c) => c.id === Pn.tamEkran)
  if (canli(s)) s.view.webContents.executeJavaScript('document.exitFullscreen().catch(() => {})', true).catch(() => {})
}

app.on('window-all-closed', () => app.quit())
let silindi = false
app.on('will-quit', (e) => {
  zeka.kapat(); ses.kapat()
  vpn.kapat()
  if (silindi) return
  if (!veri.ayarlar.cikistaSil) { try { depo.yaz() } catch {} return }
  e.preventDefault()
  silindi = true
  veri.sekmeler = []
  temizle().catch((h) => console.error('Temizleme', h)).finally(() => app.quit())
})
