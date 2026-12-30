// Cam arayüz: ana pencereyle birlikte gezen saydam bir pencere. Yalnızca damlaların olduğu yer tıklanır,
// kalan her yer alttaki sayfaya geçer (setShape). Camın büktüğü görüntü sekmenin canlı yayınından gelir.
const path = require('node:path')
const { BrowserWindow, screen } = require('electron')

module.exports = function cam(o) {
  let k = null
  let hazir = false
  let kaynak = '' // yayını verilen sayfa
  let alanlar = ''
  let ust = null
  let ustAcik = false
  let ustSon = 0
  let suruk = null
  let oynadi = false // pencere gerçekten sürüklendi mi, yoksa yalnızca tıklandı mı
  let odakli = false
  let yenile = null
  let deneme = 0
  let durakli = false // tam sayfa görüntüsü alınırken yayın sayfanın boyunu kilitlemesin
  let sayfa = ''
  let sekilL = [] // son tıklanabilir bölge
  let icerde = false
  let bekle = null // yayını istenen sayfa
  let gecisSonu = null // sekme geçişinde eski görüntü donunca çağrılır
  const kartlar = {} // camda açık soru ve kutular
  let kartNo = 0
  let perde = false // kurulum ekranı açıkken yalnızca pencere düğmeleri görünür
  const w = () => { const p = o.pencere(); return p && !p.isDestroyed() ? p : null }
  const wc = () => (k && !k.isDestroyed() && !k.webContents.isDestroyed() ? k.webContents : null)
  const yolla = (tur, v = {}) => { if (hazir) wc()?.send('cam', { tur, ...v }) }

  function boy() {
    const p = w()
    if (!p || !wc() || p.isMinimized()) return
    const b = p.getContentBounds(), e = k.getBounds()
    if (['x', 'y', 'width', 'height'].some((a) => b[a] !== e[a])) k.setBounds(b)
    yolla('boy', { W: b.width, H: b.height, buyuk: p.isMaximized() })
  }
  function goster() {
    const p = w()
    if (!p || !wc()) return
    const gor = hazir && p.isVisible() && !p.isMinimized() && !o.tamEkran()
    if (gor !== k.isVisible()) { if (gor) { boy(); k.showInactive() } else k.hide() }
    if (!gor) birak()
  }
  function birak() { if (kaynak) { kaynak = alanlar = ''; yolla('kaynak', { id: null }) } }
  // Yayın yalnızca "Tam cam" seçiliyken ve pencere görünürken açılır.
  function guncelle() {
    goster()
    const p = w()
    if (!p || !wc() || !hazir || !k.isVisible()) return
    const sa = JSON.stringify(o.sayfa())
    if (sa !== sayfa) { sayfa = sa; yolla('sayfa', JSON.parse(sa)) }
    const n = o.kaynak()
    if (durakli || o.ayar('cam') !== 'tam' || !n?.wc || n.wc.isDestroyed()) birak()
    else if (kaynak !== String(n.wc.id)) { bekle = { wc: n.wc, son: Date.now() + 15000 }; kaynak = String(n.wc.id); alanlar = JSON.stringify(n.alan); yolla('kaynak', { id: n.wc.getMediaSourceId(wc()), alan: n.alan }) }
    else if (alanlar !== JSON.stringify(n.alan)) {
      const eski = JSON.parse(alanlar)
      alanlar = JSON.stringify(n.alan); yolla('kaynak', { alan: n.alan })
      // Boyut değişince yayın yeni en boy oranıyla yeniden açılır.
      if (eski.w !== n.alan.w || eski.h !== n.alan.h) { clearTimeout(yenile); yenile = setTimeout(() => { kaynak = ''; guncelle() }, 350) }
    }
  }
  // Pencere düğmeleri, fare pencerenin üst kenarına gelince görünür.
  function ustBak() {
    const p = w()
    if (!p || !k?.isVisible() || suruk) return
    const c = screen.getCursorScreenPoint(), b = p.getContentBounds(), x = c.x - b.x, y = c.y - b.y
    // Fare camdan çıktığında tarayıcı bazen haber vermez, buradan bildirilir.
    const ic = sekilL.some((a) => x >= a.x && y >= a.y && x < a.x + a.width && y < a.y + a.height)
    if (icerde && !ic) yolla('cik')
    icerde = ic
    const icte = x >= 0 && x < b.width && y >= 0
    if (icte && y <= 5) ustSon = Date.now()
    else if (ustAcik && icte && y < 64 && x > b.width - 660) ustSon = Date.now()
    const yeni = Date.now() - ustSon < 1100
    if (yeni !== ustAcik) { ustAcik = yeni; yolla('ust', { acik: yeni }) }
  }
  const gorunur = () => hazir && !!wc() && k.isVisible()
  // Soru ya da bilgi kutusu. Cam görünmüyorsa false döner, çağıran başka yol bulur.
  function kart(yer, v) {
    if (!gorunur()) return false
    kartKapat(yer)
    const b = kartlar[yer] = { no: ++kartNo, kapaninca: v.kapaninca }
    if (v.sure) b.zaman = setTimeout(() => kartKapat(yer), v.sure)
    yolla('kart', { yer, no: b.no, ad: v.tur, veri: v.veri || {}, sagda: !!v.sagda, x: v.x, y: v.y })
    return true
  }
  function kartKapat(yer, sonuc) {
    const b = kartlar[yer]
    if (!b) return
    delete kartlar[yer]
    clearTimeout(b.zaman)
    yolla('kart', { yer })
    b.kapaninca?.(sonuc)
  }
  const kartlarKapat = () => { for (const y of Object.keys(kartlar)) kartKapat(y) }
  function kur() {
    const p = w()
    hazir = false; kaynak = alanlar = sayfa = ''; odakli = ustAcik = false
    k = new BrowserWindow({
      parent: p, transparent: true, frame: false, hasShadow: false, resizable: false, minimizable: false, maximizable: false, fullscreenable: false,
      focusable: false, skipTaskbar: true, show: false, title: 'Pusula', ...p.getContentBounds(),
      webPreferences: { preload: path.join(__dirname, 'preload.js'), sandbox: true, contextIsolation: true }
    })
    k.setShape([{ x: 0, y: 0, width: 1, height: 1 }])
    const c = k.webContents
    c.on('will-navigate', (e) => e.preventDefault())
    c.setWindowOpenHandler(() => ({ action: 'deny' }))
    c.on('render-process-gone', () => { hazir = false; kartlarKapat(); kaynak = ''; setTimeout(() => wc()?.reload(), 500) })
    c.on('did-finish-load', async () => { await o.hazirlik; if (c.isDestroyed()) return; hazir = true; kaynak = alanlar = sayfa = ''; c.send('durum', o.durum()); yolla('perde', { acik: perde }); boy(); guncelle() })
    k.on('blur', () => { if (odakli) { odakli = false; k.setFocusable(false); yolla('kapat') } })
    // Alt+F4 camı değil Pusula'yı kapatır.
    k.on('close', (e) => { if (w() && !o.kapaniyor()) { e.preventDefault(); w().close() } })
    k.loadFile(path.join(__dirname, '..', 'ui', 'cam.html'))
    for (const ad of ['move', 'resize', 'maximize', 'unmaximize']) p.on(ad, boy)
    for (const ad of ['show', 'hide', 'minimize', 'restore', 'enter-full-screen', 'leave-full-screen']) p.on(ad, () => setImmediate(guncelle))
    clearInterval(ust); ust = setInterval(ustBak, 110)
    p.on('closed', () => { hazir = false; kartlarKapat(); clearInterval(ust); clearInterval(suruk); suruk = null; k = null; hazir = false })
  }

  function odakBirak() { if (!odakli || !wc()) return; odakli = false; w()?.focus(); k.setFocusable(false); yolla('kapat') }

  // Eski sayfayı dondurur, hazır olunca f çağrılır. Olmuyorsa false döner ve geçiş animasyonsuz sürer.
  function gecis(f, ters = false, sure = 0, su = false) {
    if (!hazir || !kaynak || durakli || perde || o.ayar('cam') !== 'tam' || o.ayar('animasyon') === false || !k?.isVisible() || !wc()) return false
    const c = screen.getCursorScreenPoint(), b = w().getContentBounds(), x = c.x - b.x, y = c.y - b.y
    const z = setTimeout(() => son(false), 160)
    const son = (oldu) => { if (gecisSonu !== son) return; clearTimeout(z); gecisSonu = null; f(oldu) }
    gecisSonu = son
    yolla('gecis', x >= 0 && y >= 0 && x < b.width && y < b.height ? { x, y, ters, sure, su } : { ters, sure, su })
    return true
  }

  let sonYenileme = 0
  const komutlar = {
    camYenile: () => { const bekle = Math.max(1200, sonYenileme + 15000 - Date.now()); sonYenileme = Date.now() + bekle; hazir = false; kartlarKapat(); setTimeout(() => wc()?.reload(), bekle) },
    camKart: ({ yer, no, sonuc }) => { if (kartlar[yer]?.no === no) kartKapat(yer, sonuc) },
    camGecisHazir: (oldu) => gecisSonu?.(!!oldu),
    // Sayfa yüklenirken yayın bazen açılamaz, birkaç kez yeniden denenir. Bu sırada cam sade görünür.
    camYayinOlmadi: (ad) => { if (++deneme > 5) return console.error('Cam yayını', ad); clearTimeout(yenile); yenile = setTimeout(() => { kaynak = ''; guncelle() }, 700 * deneme) },
    // Hareketsiz sayfa kendiliğinden yeni kare göndermez, cam önceki sayfayı göstermeye devam ederdi: sayfa birkaç kez yeniden çizdirilir.
    camYayinda: () => { deneme = 0; const c = bekle?.wc; for (const ms of [0, 150, 600]) setTimeout(() => { if (c && !c.isDestroyed() && kaynak === String(c.id)) c.invalidate() }, ms) },
    camPerde: (v) => { perde = !!v; yolla('perde', { acik: perde }) },
    camSekil: (l) => {
      if (!wc() || !Array.isArray(l) || l.length > 80) return
      const r = l.map((a) => ({ x: Math.max(0, Math.floor(a.x)), y: Math.max(0, Math.floor(a.y)), width: Math.ceil(a.w), height: Math.ceil(a.h) })).filter((a) => Object.values(a).every(Number.isFinite) && a.width > 0 && a.height > 0)
      sekilL = r
      // Tek parça dikdörtgen olursa Windows alttaki pencereyi örtülmüş sayıp sayfayı durdurabilir: şekil hep çok parçalıdır.
      const { width: W, height: H } = k.getBounds()
      if (r.some((a) => a.width >= W && a.height >= H)) return k.setShape([{ x: 0, y: 0, width: W, height: H - 1 }, { x: 0, y: H - 1, width: W - 1, height: 1 }])
      k.setShape([...r, { x: 0, y: 0, width: 1, height: 1 }, { x: W - 1, y: H - 1, width: 1, height: 1 }])
    },
    // Yalnızca yazı yazılacağı zaman odak alınır, yoksa sayfa odağını hiç kaybetmez.
    camOdak: (ac) => {
      if (!wc() || !!ac === odakli) return
      if (ac) { k.setFocusable(true); k.focus(); k.webContents.focus(); odakli = true } else { odakBirak(); o.odakGeri() }
    },
    pencere: (ne) => { const p = w(); if (ne === 'kucult') p?.minimize(); else if (ne === 'buyut') { if (p?.isMaximized()) p.unmaximize(); else p?.maximize() } else if (ne === 'kapat') p?.close() },
    pencereSurukle: (bas) => {
      const p = w()
      clearInterval(suruk)
      if (!p) return
      if (!bas) {
        if (!suruk) return
        suruk = null
        if (!oynadi) return
        const c = screen.getCursorScreenPoint(), a = screen.getDisplayNearestPoint(c).workArea
        if (p.isMaximized()) return
        if (c.y <= a.y + 1) p.maximize()
        else if (c.x <= a.x + 1) p.setBounds({ ...a, width: Math.round(a.width / 2) })
        else if (c.x >= a.x + a.width - 2) p.setBounds({ ...a, x: a.x + Math.floor(a.width / 2), width: Math.ceil(a.width / 2) })
        return
      }
      const c0 = screen.getCursorScreenPoint()
      let b0 = p.getBounds()
      oynadi = false
      suruk = setInterval(() => {
        if (p.isDestroyed()) return clearInterval(suruk)
        const c = screen.getCursorScreenPoint()
        if (!oynadi) {
          if (Math.hypot(c.x - c0.x, c.y - c0.y) < 5) return
          oynadi = true
          if (p.isMaximized()) { const g = b0; p.unmaximize(); const n = p.getBounds(); b0 = { ...n, x: Math.round(c0.x - (c0.x - g.x) / g.width * n.width), y: g.y } }
        }
        p.setBounds({ ...b0, x: b0.x + c.x - c0.x, y: Math.max(screen.getDisplayNearestPoint(c).workArea.y, b0.y + c.y - c0.y) })
      }, 8)
    }
  }
  return {
    duraklat: async (v) => { durakli = v; guncelle(); if (v) await new Promise((r) => setTimeout(r, 200)) },
    bekleniyor: (x) => !!x && bekle?.wc === x && Date.now() < bekle.son,
    kur, wc, guncelle, gorunur: () => gorunur() && !perde, kart, kartKapat, komutlar, yolla, odakBirak, gecis,
    pencere: () => k,
    hazirMi: () => hazir && !!wc(),
    durum: (d) => { if (hazir) wc()?.send('durum', d) },
    ac: (mod, v) => yolla('ac', { mod, v }),
    not: (metin, sure) => { if (!hazir || !k?.isVisible()) return false; yolla('not', { metin: String(metin), sure }); return true }
  }
}
