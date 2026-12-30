'use strict'
// Sayfanın üstünde yüzen cam arayüz. D, aktif, yap ve menü içerikleri katman.js'ten gelir.
const tuval = $('cam'), kat = $('kat')
const sinir = (v, a, b) => Math.max(a, Math.min(Math.max(a, b), v))
const HIZ = { sakin: [160, 24, 130, 420], normal: [290, 32, 80, 340], hizli: [560, 45, 30, 220] } // yay, sönüm, açılma ve kapanma beklemesi
const motor = window.camMotor(tuval)
const damlalar = new Map()
const OZ = ['x', 'y', 'w', 'h', 'r', 'v']
const fare = { x: -900, y: -900 }
let W = 0, H = 0, dpr = 1, buyuk = false, renk = [1, 0.7, 0.4], perde = false
const st = { mod: null, q: null, ustunde: false, yakin: false, on: null, tut: null, halka: null, secili: null, ust: false, x0: 0, x1: 0, tost: null, kay: 0, mx: 0.5, my: 1 }
try { const e = JSON.parse(localStorage.getItem('damlaYeri')); if (Number.isFinite(e?.mx) && Number.isFinite(e?.my)) Object.assign(st, e) } catch {}
const ay = (k) => D.ayarlar[k]
const hiz = () => HIZ[ay('camHiz')] || HIZ.sakin
// Kullanıcının tıklayıp açtığı menüler, üstüne gelince açılan çubuktan daha çevik.
const yaylar = () => { const [y, s] = hiz(); return st.mod || st.halka ? [y * 1.9, s * 1.38] : [y, s] }
// Sabitlenenler her zaman başta durur.
const sekmeler = () => D.sekmeler.filter((s) => s.alan === D.alan).sort((a, b) => !!b.sabit - !!a.sabit)
const ad = (s) => s.baslik || site(s.url) || (s.gizli ? 'Gizli sekme' : 'Yeni sekme')
const kucukMu = () => ay('camKucuk') || (ay('camKucul') && !!aktif()?.url && aktif().kucul)

// ---------- Site rengi ----------
// Her damla kendi sitesinin rengini taşır. Renk, sitenin simgesindeki en baskın canlı renktir.
const renkler = new Map()
function siteRengi(url) {
  if (!ay('siteRenk') || !url || !/^http/.test(url)) return null
  const h = site(url), v = D.ikonlar[h]
  if (!v) return null
  const e = renkler.get(h)
  if (e?.v === v.length) return e.r
  const k = { v: v.length, r: null }
  renkler.set(h, k)
  const g = new Image()
  g.onload = () => {
    const n = 24, c = new OffscreenCanvas(n, n).getContext('2d', { willReadFrequently: true }), t = Array.from({ length: 18 }, () => [0, 0, 0, 0])
    c.drawImage(g, 0, 0, n, n)
    const p = c.getImageData(0, 0, n, n).data
    let dolu = 0
    for (let i = 0; i < p.length; i += 4) {
      if (p[i + 3] < 128) continue
      dolu++
      const [r, gr, b] = [p[i], p[i + 1], p[i + 2]], en = Math.max(r, gr, b), az = Math.min(r, gr, b), f = en - az
      if (f < 45) continue
      const ton = ((en === r ? (gr - b) / f + 6 : en === gr ? (b - r) / f + 2 : (r - gr) / f + 4) % 6) * 3 | 0, w = f / 255, x = t[ton]
      x[0] += r * w; x[1] += gr * w; x[2] += b * w; x[3] += w
    }
    const s = t.reduce((a, b) => (b[3] > a[3] ? b : a))
    if (s[3] > dolu * 0.06) { k.r = [s[0] / s[3] / 255, s[1] / s[3] / 255, s[2] / s[3] / 255]; uyan() }
  }
  g.src = v
  return null
}
// Üst üste binen renkler yavaşça karışır, sekme değişince cam bir anda boyanmaz.
function damlaRengi(i, d) {
  const s = i[0] === 's' && /^s\d+$/.test(i) ? D.sekmeler.find((x) => x.id === +i.slice(1)) : d.kart ? D.sekmeler.find((x) => x.id === d.kart) : aktif()
  const r = i === 'tost' || i.startsWith('kt') ? null : siteRengi(s?.url), g = !r && i !== 'tost' && !i.startsWith('kt') && (gunRengi() || (arkaRengi()?.r && [...arkaRengi().r, 0.24])), h = r ? [...r, /^s\d/.test(i) ? 0.42 : d.h.h > 260 && d.h.w > 200 ? 0.2 : 0.34] : g || [...(d.t || [0, 0, 0]).slice(0, 3), 0]
  if (!d.t || d.t[3] < 0.01) d.t = [h[0], h[1], h[2], d.t?.[3] || 0]
  let surer = false
  for (let j = 0; j < 4; j++) { const f = h[j] - d.t[j]; if (Math.abs(f) > 0.004) { d.t[j] += azMi() ? f : f * 0.1; surer = true } else d.t[j] = h[j] }
  return surer
}

// ---------- Küçük parçalar ----------
const dug = (i, t, f, oz = {}) => { const b = dugme(i, t, f, 'cd' + (oz.acik ? ' acik' : '')); b.disabled = !!oz.kapali; return b }
function simge(s) {
  const e = el('span', { className: 'im' + (s.uykuda ? ' uyku' : '') }, s.yukleniyor ? el('span', { className: 'yuk' }) : s.gizli ? ikon('maske') : s.pdf ? ikon('dosya') : s.url ? siteSimge(site(s.url), s.ikon) : ikon('arti'))
  if (s.vpnli || ay('vpn')) e.classList.add('vpnli', D.vpn.ad)
  if (s.sesli && !s.sessiz) e.append(el('i', { className: 'nota' }))
  return e
}
const simgeAnahtar = (s) => [s.yukleniyor, s.ikon, s.url && site(s.url), s.uykuda, s.vpnli || ay('vpn'), D.vpn.ad, s.sesli, s.sessiz, s.gizli, !!s.pdf].join()
const magaza = (s) => /^https:\/\/chromewebstore\.google\.com\/(?:[^?#]*\/)?detail\/(?:[^/?#]+\/)?([a-p]{32})(?:[/?#]|$)/.exec(s.url)?.[1]
const pdfMi = (s) => !s.pdf && s.url && !s.hata && (s.pdfMi || /^[^?#]+\.pdf(?:[?#]|$)/i.test(s.url))
// Sayfaya özel düğmeler: PDF düzenle, eklenti kur
function ekDugmeler(s) {
  const m = !s.gizli && magaza(s)
  return [pdfMi(s) && dug('kalem', 'PDF’i düzenle', () => { kapa(); P.yap('pdfDuzenle') }), m && !D.eklentiler.some((e) => e.id === m) && dug('yapboz', D.kuruluyor ? 'Eklenti indiriliyor' : 'Bu eklentiyi kur', () => P.yap('eklentiKur', m), { kapali: !!D.kuruluyor })]
}
const ekSay = (s) => ekDugmeler(s).filter(Boolean).length
const yenileDug = (s) => dug(s.yukleniyor ? 'kapat' : 'yenile', s.yukleniyor ? 'Durdur (Esc)' : 'Yenile (Ctrl+R)', () => P.yap(aktif().yukleniyor ? 'dur' : 'yenile'), { kapali: !s.url })
const kapatDug = (s) => dug('kapat', 'Sekmeyi kapat (Ctrl+W)', () => P.yap('sekmeKapat', s.id))
const ortaKapat = (id) => (e) => { if (e.button === 1) P.yap('sekmeKapat', id) }
const kucultDug = () => dug(ay('camKucuk') ? 'buyuyen' : 'kuculen', ay('camKucuk') ? 'Açık tut' : 'Küçült', () => { st.ustunde = st.yakin = false; P.yap('ayar', { ad: 'camKucuk', deger: !ay('camKucuk') }) })
IKON.menu = 'M5 9h14M5 15h9'
IKON.kuculen = 'M19 5l-9 9M10 8v6h6M5 19h.01'
IKON.buyuyen = 'M10 14l9-9M13 5h6v6M5 19h.01'

// ---------- Cam panel: ayarlar, geçmiş, notlar ve ötekiler ----------
// İçerikleri paneller.js çizer. Sol kenardaki simge kapsülü panele bir damlayla bağlanır, damla açık bölüme kayar.
let panel = null, panelKay = 0
const sekmeAdi = ad
const BOLUM = [['sekmeler', 'sekmeler', 'Sekmeler'], ['yerimleri', 'yildiz', 'Yer imleri ve okuma listesi'], ['gecmis', 'saat', 'Geçmiş'], ['indirilenler', 'indir', 'İndirilenler'], ['notlar', 'not', 'Notlar'], ['sifreler', 'anahtar', 'Şifreler'], ['fiyat', 'etiket', 'Fiyat takibi'], ['gorevler', 'nabiz', 'Görev yöneticisi'], ['ayarlar', 'ayar', 'Ayarlar']]
const pnl = el('div', { id: 'pnl' }, el('div', { id: 'panelBas' }, el('h2', { id: 'panelAd' }), dugme('kapat', 'Kapat (Esc)', () => panelAc(null), 'cd')), el('div', { id: 'panelIc' }))
document.body.append(pnl)
$('panelIc').onscroll = (e) => { if (pnl.parentElement !== document.body) panelKay = e.target.scrollTop }
// Yazı kutusuna basılınca klavye camın olur, sayfaya basınca geri döner.
pnl.addEventListener('pointerdown', (e) => { if (e.target.closest('input:not([type=checkbox]), textarea')) P.yap('camOdak', true) })
window.kurulumAc = (a) => { panelAc(null); P.yap('kurulumAc', a) }
function panelAc(k) {
  const [asil, alt] = String(k || '').split(':'), yeni = PANEL[asil] ? asil : null
  if (yeni && yeni === panel && !alt && st.mod === null) return panelAc(null)
  if (alt) panelAlt = { ...panelAlt, [asil]: alt }
  if (yeni !== panel) { panelKay = 0; $('panelIc').scrollTop = 0 }
  panel = yeni
  panelAnahtar = ''
  if (D && panel) panelCiz()
  if (st.mod) kapa()
  uygula()
  if (!panel) return P.yap('camOdak', false)
  if (['sekmeler', 'gecmis', 'yerimleri'].includes(panel)) { P.yap('camOdak', true); setTimeout(() => $('panelIc').querySelector('input[type=text]')?.focus(), 60) }
}
const panelVar = () => panel && !perde && st.mod !== 'sekme' && !(acik && st.capa === 'pencere')
const panelEn = () => Math.min(412, W - 100)
const panelSol = () => W - 14 - panelEn() - 66 // camın kullanabileceği yerin sonu
const rayKap = () => kat.querySelector('.d:not(.gidiyor) .ray')
const raySira = (y) => sinir(Math.round((y - 52 - 22 - 6 - 21) / 42), 0, BOLUM.length - 1)
function rayIz(e) { if (st.tut !== 'ray' && azMi()) return; st.rayY = e.clientY; st.rayX = e.clientX; const s = raySira(e.clientY); [...rayKap().children].forEach((b, i) => b.classList.toggle('altinda', i === s)); uygula() }
function rayBas(e) { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); st.tut = 'ray'; rayIz(e) }
const raySal = () => { st.salla = performance.now() + 1100; st.tut = null }
function rayBirak() { if (st.tut === 'ray') raySal(); st.rayY = null; for (const b of rayKap()?.children || []) b.classList.remove('altinda'); uygula() }
function raySec(e) {
  if (st.tut !== 'ray') return
  const id = BOLUM[raySira(e.clientY)][0], r = rayKap().getBoundingClientRect(), icte = e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom
  raySal()
  if (!icte || azMi()) rayBirak()
  if (id !== panel) panelAc(id); else uygula()
}
// Mercek tutulurken fare camın dışına çıksa da kaybolmasın diye bütün pencere dinlenir.
window.kayanOlay = (v) => { if (v) st.tut = 'kay'; else if (st.tut === 'kay') st.tut = null; uygula() }
function panelDamla() {
  const w = panelEn(), h = H - 66, x = W - 14 - w / 2, rx = W - 14 - w - 33, rh = BOLUM.length * 42 + 12, ry = 52 + 22 + rh / 2, i = BOLUM.findIndex((b) => b[0] === panel)
  // Tutulan çubuk çekilen yöne uzar, öbür yönde incelir.
  const tutK = st.tut === 'ray' && !azMi(), ux = tutK ? esne(tasan(st.rayX, rx - 23, rx + 23), st.rayX < rx ? 66 : 12) : 0, uy = tutK ? esne(tasan(st.rayY, ry - rh / 2, ry + rh / 2), 44) : 0, UX = Math.abs(ux), UY = Math.abs(uy)
  const my = st.rayY == null ? ry - rh / 2 + 27 + i * 42 : azMi() ? ry - rh / 2 + 27 + raySira(st.rayY) * 42 : sinir(st.rayY, ry - rh / 2 + 27 + Math.min(0, uy), ry + rh / 2 - 27 + Math.max(0, uy))
  document.body.classList.toggle('rayTut', tutK)
  pnl.style.width = w + 'px'; pnl.style.height = h + 'px'
  return [{ id: 'pn', ana: 'pencere', x, y: 52 + h / 2, w, h, r: 30, anahtar: 'pn', ic: () => { requestAnimationFrame(() => { $('panelIc').scrollTop = panelKay }); return pnl } },
    { id: 'pr', ana: 'pn', bekle: 60, x: rx + ux / 2, y: ry + uy / 2, w: 46 + UX - UY * 0.12, h: rh + UY - UX * 0.35, r: 23 + UX * 0.18, anahtar: 'pr' + panel + D.indirmeler.some((d) => d.durum === 'suruyor'), ic: () => el('div', { className: 'cubukC dik ray', onpointerdown: rayBas, onpointermove: rayIz, onpointerleave: () => { if (st.tut !== 'ray') rayBirak() }, onpointerup: raySec, onpointercancel: rayBirak }, ...BOLUM.map(([id, im, t]) => { const b = dug(im, t, () => { if (id !== panel) panelAc(id) }); if (id === panel) b.setAttribute('aria-current', 'true'); if (id === 'indirilenler' && D.indirmeler.some((d) => d.durum === 'suruyor')) b.classList.add('isaret'); return b })) },
    // Mercek: fareyi izler, tutulunca büyüyüp kapsülden taşar ve panele uzanan köprüyü de yanında götürür.
    { id: 'pb', ana: 'pr', x: rx + ux / 2 + (tutK ? 11 : 14), y: my, w: tutK ? 84 : st.rayY == null ? 68 : 74, h: tutK ? 56 : st.rayY == null ? 42 : 47, r: 28, anahtar: 'pb', ic: () => { const m = el('i', { className: 'mercek rayMercek' }); requestAnimationFrame(() => kirikCam(m, 9, 13, 0)); return m } }]
}

// ---------- Sorular ve bilgi kutuları ----------
const kartlarA = {}
let kartTik = null
const kartCevap = (yer, sonuc) => { const b = kartlarA[yer]; if (b) P.yap('camKart', { yer, no: b.no, sonuc }) }
TUR.soru = [396, ({ simge: resim, ikon: im, baslik, alt, evet, hayir, sorma, tehlike }) => {
  const kutucuk = sorma && el('input', { type: 'checkbox', className: 'anahtar' })
  return el('div', { className: 'soru', role: 'alertdialog', 'aria-label': baslik },
    el('div', { className: 'soruBas' }, el('span', { className: 'soruIm' + (resim ? ' resim' : '') }, resim ? el('img', { src: resim, alt: '' }) : ikon(im || 'soru')), el('div', {}, el('h3', {}, baslik), alt && el('p', {}, alt))),
    kutucuk && el('label', { className: 'soruSorma' }, sorma, kutucuk),
    el('div', { className: 'soruAlt' }, isD(hayir || 'Vazgeç', () => kartCevap('soru', { evet: false })), isD(evet, () => kartCevap('soru', { evet: true, sorma: !!kutucuk?.checked }), tehlike ? 'tehlike' : 'ana')))
}]
TUR.popup = [340, ({ site: s, adet, url, hedef }) => el('div', { className: 'soru', role: 'status' },
  el('div', { className: 'soruBas' }, el('span', { className: 'soruIm' }, ikon('kalkan')), el('div', {}, el('h3', {}, adet > 1 ? `${adet} pop-up engellendi` : 'Pop-up engellendi'), el('p', {}, hedef && hedef !== s ? `${s}, ${hedef} sitesini açmak istedi.` : `${s} yeni pencere açmak istedi.`))),
  el('div', { className: 'soruAlt' }, url && isD('Bir kez aç', () => kartCevap('popup', { ac: true })), isD('Bu sitede izin ver', () => kartCevap('popup', { izin: true })), dugme('kapat', 'Kapat', () => kartCevap('popup', null), 'cd')))]
TUR.yeni = [360, ({ surum, l }) => el('div', { className: 'soru yeniK', role: 'status' },
  el('div', { className: 'soruBas' }, el('span', { className: 'soruIm' }, ikon('yardimci')), el('div', {}, el('h3', {}, 'Neler yeni'), el('p', {}, `Pusula ${surum}`))),
  el('div', { className: 'yeniL' }, ...l.flatMap((x) => [l.length > 1 && el('b', {}, x.surum), el('ul', {}, ...x.neler.map((n) => el('li', {}, n)))]).filter(Boolean)),
  el('div', { className: 'soruAlt' }, isD('Tamam', () => kartCevap('yeni', null), 'ana')))]
function kartDamla() {
  // Ana damla yukarıdaysa kutular onun altından başlar.
  let y = ay('duzen') === 'damla' && !perde && st.my * H < 150 ? 96 : 26, ys = 52
  const l = []
  if (cubukVar()) y += 46
  for (const yer of ['soru', 'kutu', 'odak', 'fiyat', 'sizinti', 'popup', 'yeni', 'liste']) {
    const b = kartlarA[yer]
    // Sağdaki kart, aynı yerde açılan kutu ya da panel kapanana kadar bekler.
    if (!b || (b.sagda && (panelVar() || (acik && st.capa === 'pencere')))) continue
    const w = b.e.offsetWidth + 16, h = b.e.offsetHeight + 16
    if (h < 40) continue
    // Şifre ve adres önerileri, yazılan kutunun hemen altında açılır. Altta yer yoksa üstüne çıkar.
    if (yer === 'liste') { const ustte = b.y + h > H - 10 && b.y > h + 60; l.push({ id: 'ktliste', x: sinir(b.x + w / 2 - 6, w / 2 + 8, W - w / 2 - 8), y: ustte ? b.y - h / 2 - 50 : sinir(b.y + h / 2, h / 2 + 8, H - h / 2 - 8), w, h, r: 24, anahtar: 'kt' + b.no, ic: () => b.e }); continue }
    l.push({ id: 'kt' + yer, x: b.sagda ? W - 14 - w / 2 : sinir((st.x0 + (st.x1 || W)) / 2, w / 2 + 14, W - w / 2 - 14), y: (b.sagda ? ys : y) + h / 2, w, h, r: 30, anahtar: 'kt' + b.no, ic: () => b.e })
    if (b.sagda) ys += h + 14; else y += h + 14
  }
  return l
}
function kartKoy(v) {
  const eski = kartlarA[v.yer]
  delete kartlarA[v.yer]
  if (eski?.e.parentElement === document.body) eski.e.remove()
  if (v.ad && D) {
    const [en, icerik] = TUR[v.ad], e = el('div', { className: 'kartIc' }, ...[icerik(v.veri)].flat().filter(Boolean))
    e.style.width = en + 'px'
    // Kutudaki düğmeler menülerle ortak: bastıklarında menü değil bu kutu kapanır.
    e.addEventListener('click', () => { kartTik = v.yer; setTimeout(() => { kartTik = null }, 0) }, true)
    document.body.append(e)
    kartlarA[v.yer] = { ...v, e }
    new ResizeObserver(() => { if (kartlarA[v.yer]?.e === e) uygula() }).observe(e)
  }
  uygula()
}

// ---------- Durum geçişleri ----------
const kalici = () => st.mod && !st.halka
function kapa() {
  if (!st.mod && !st.halka && !st.ustunde && !st.yakin) return
  Object.assign(st, { mod: null, capa: null, halka: null, secili: null, on: null, q: null, kay: 0 })
  acik = null
  P.yap('camOdak', false)
  uygula()
  // Dışına tıklanarak kapandıysa uzun çubuk da toplanır.
  if (![...damlalar.values()].some((d) => icinde(d, 12))) ustune(false)
}
window.camKapat = () => (kartTik ? kartCevap(kartTik) : kapa())
window.camAc = (m) => ac(m, { capa: st.capa })
function ac(mod, v) {
  if (!D || perde) return
  if (mod !== 'yaz') st.halka = null
  // Kutunun bağlandığı yer: pencere çubuğu, yüzen uygulama ya da (boşsa) ana çubuk
  st.capa = v?.capa || (mod === 'eklentiler' ? 'pencere' : null)
  st.klasorX = v?.x
  Object.assign(st, { mod, on: null, kay: 0, ara: mod === 'yaz' && !!v?.ara, komut: mod === 'yaz' && !!v?.komut })
  acik = KUTU.has(mod) ? { tur: mod, veri: v || {}, enBoy: H - 150 } : null
  kutu.replaceChildren()
  if (acik) ciz()
  if (mod === 'yaz') oneriSay = st.komut ? 6 : Math.min(6, D.hizli.length)
  P.yap('camOdak', true)
  uygula()
  setTimeout(() => { const g = kat.querySelector('.yaz input'); if (g) { g.focus(); g.select() } else if (acik) kutu.querySelector('input[type=text], button:not(:disabled)')?.focus({ focusVisible: false }) }, 40)
}
const KUTU = new Set(['klasor', 'video', 'profil', 'menu', 'site', 'alanlar', 'eklentiler', 'araclar', 'eglence'])
const degis = (mod, v) => (st.mod === mod ? kapa() : ac(mod, v))
const sec = (id) => { kapa(); P.yap('sekmeSec', id) }

// ---------- Adres yazma ----------
let oneriSay = 0
function yazIc() {
  const s = aktif(), liste = el('div', { className: 'yazListe' })
  const g = el('input', { type: 'text', value: st.ara || st.komut ? '' : s.url, placeholder: st.komut ? 'Ne yapmak istiyorsun?' : st.ara ? `${D.motorlar.find((m) => m.id === ay('motor'))?.ad || 'Arama motoru'} ile ara` : 'Ara ya da adres yaz', 'aria-label': 'Adres veya arama', spellcheck: false, autocomplete: 'off' })
  oneriBagla(g, liste, {
    komutlu: st.komut,
    bos: () => st.komut ? komutBul('', 6) : D.hizli.slice(0, 6).map((h) => ({ tur: 'hizli', url: h.url, baslik: h.ad })),
    degisti: (n) => { if (n !== oneriSay) { oneriSay = n; uygula() } },
    git: (o, girdi, yeni) => { const a = st.ara; kapa(); oneriGit(o, girdi, yeni, a) }
  })
  return el('div', { className: 'yaz' }, g, liste)
}
const yazBoy = () => 62 + oneriSay * 40 + (oneriSay ? 10 : 0)

// ---------- Sekme kartı ----------
const resimler = new Map()
function sekmeKarti(s) {
  const r = resimler.get(s.id)
  if (r?.surum !== s.resim && s.resim) { resimler.set(s.id, { surum: s.resim, veri: r?.veri }); P.sor('onizleme', s.id).then((veri) => { resimler.set(s.id, { surum: s.resim, veri }); for (const d of damlalar.values()) if (d.kart === s.id) d.anahtar = null; uygula() }) }
  return el('div', { className: 'kartS', oncontextmenu: (e) => { e.preventDefault(); P.yap('sekmeMenu', s.id) }, onauxclick: (e) => { if (e.button === 1) P.yap('sekmeKapat', s.id) } },
    el('button', { type: 'button', className: 'git', 'aria-label': `${ad(s)} sekmesine geç`, title: s.url, onclick: () => sec(s.id) }, r?.veri ? el('img', { src: r.veri, alt: '' }) : el('span', { className: 'buyukIm' }, simge(s)),
      el('span', { className: 'altYazi' }, simge(s), el('span', {}, ad(s)))),
    (s.sesli || s.sessiz) && el('button', { type: 'button', className: 'kKucuk ses', title: s.sessiz ? 'Sesi aç' : 'Sesi kapat', onclick: () => P.yap('sessiz', s.id) }, ikon(s.sessiz ? 'sessiz' : 'ses')),
    s.url && el('button', { type: 'button', className: 'kKucuk igneK', title: s.sabit ? 'Sabitlemeyi kaldır' : 'Sekmeyi sabitle', 'aria-label': s.sabit ? 'Sabitlemeyi kaldır' : 'Sekmeyi sabitle', onclick: () => P.yap('sekmeSabitle', s.id) }, ikon('igne')),
    el('button', { type: 'button', className: 'kKucuk x', title: 'Sekmeyi kapat', 'aria-label': 'Sekmeyi kapat', onclick: () => P.yap('sekmeKapat', s.id) }, ikon('kapat')))
}
// Sabitlenen sekme: kartların üstündeki kısa damla
const sabitKarti = (s) => [el('button', { type: 'button', className: 'uzun', title: s.url, 'aria-label': `${ad(s)} sekmesine geç`, onclick: () => sec(s.id), oncontextmenu: (e) => { e.preventDefault(); P.yap('sekmeMenu', s.id) }, onauxclick: ortaKapat(s.id) }, simge(s), el('b', {}, ad(s))),
  el('button', { type: 'button', className: 'kKucuk uzX', title: 'Sabitlemeyi kaldır', 'aria-label': 'Sabitlemeyi kaldır', onclick: () => P.yap('sekmeSabitle', s.id) }, ikon('igne'))]
const kartAnahtar = (s) => ad(s) + simgeAnahtar(s) + s.resim

// ---------- Ortak damlalar ----------
const ARAC = [['yildiz', 'Yer imleri', () => P.yap('panelAc', 'yerimleri')], ['indir', 'İndirme', () => P.yap('panelAc', 'indirilenler')], ['saat', 'Geçmiş', () => P.yap('panelAc', 'gecmis')], ['not', 'Notlar', () => P.yap('panelAc', 'notlar')], ['anahtar', 'Şifreler', () => P.yap('panelAc', 'sifreler')], ['oyun', 'Eğlence', (c) => ac('eglence', { capa: c })], ['yardimci', 'Yardımcı', () => zekaAc()], ['odak', 'Odak modu', () => P.yap('odakKutu')], ['etiket', 'Fiyat takibi', () => P.yap('panelAc', 'fiyat')], ['hareket', 'Hareketler', () => P.yap('panelAc', 'ayarlar:hareketler')], ['ayar', 'Ayarlar', () => P.yap('panelAc', 'ayarlar')], ['menu', 'Daha', (c) => ac('menu', { capa: c })]]
// Sağa sabitlenen uygulamanın yanında sayfa daralır, yoksa uygulama sayfanın üstünde yüzer.
const sagaSabitle = () => P.yap('ayar', { ad: 'eglenceYeri', deger: 'yan' })
const aracCalistir = (a) => { const c = st.capa; if (!['Daha', 'Eğlence'].includes(a[1])) kapa(); a[2](c) }
// Videonun hızı ve sesi. Değerler sayfadan okununca kutu dolar.
TUR.video = [330, () => {
  const ic = el('div', { className: 'kart' }, el('h3', {}, 'Video ve ses'), el('p', { className: 'aciklama' }, 'Bakılıyor'))
  P.sor('video').then((v) => {
    if (!ic.isConnected) return
    const satir = (ad, alt, s) => el('div', { className: 'ayar dik' }, el('span', {}, ad, alt && el('small', {}, alt)), s), yakin = (l, x) => l.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a))
    ic.replaceChildren(el('h3', {}, 'Video ve ses'), ...(!v ? [el('p', { className: 'aciklama' }, 'Bu sayfada video ya da ses bulunamadı. Önce oynatmayı başlat.')] : [
      satir('Hız', '', dilim([0.75, 1, 1.25, 1.5, 2].map((x) => [x, String(x).replace('.', ',') + 'x']), yakin([0.75, 1, 1.25, 1.5, 2], v.hiz), (x) => P.yap('videoHiz', x), 'Hız', ' bes')),
      v.gucOlur ? satir('Ses yükseltme', 'Çok yükseltirsen hoparlör zorlanabilir.', dilim([[1, 'Normal'], [1.5, '%150'], [2, '%200'], [3, '%300']], yakin([1, 1.5, 2, 3], v.guc), (x) => P.yap('videoGuc', x), 'Ses yükseltme')) : el('p', { className: 'aciklama' }, 'Bu sitenin sesi yükseltilemiyor.')]))
    uygula()
  })
  return [ic, cizgi(), madde('altyazi', ssV.altyazi ? 'Altyazıyı kapat' : 'Canlı altyazı', () => { kapa(); P.yap('altyazi') }, { alt: 'Konuşmayı yazıya çevirir. Ses bu bilgisayarda kalır.', kapali: !aktif()?.url }), anahtarSatiri('Sponsorlu kısımları atla', 'YouTube videolarında kendiliğinden geçer.', ay('sponsorAtla'), () => P.yap('ayar', { ad: 'sponsorAtla', deger: !ay('sponsorAtla') }))]
}]
// Profiller ve hesap: liste, yeni profil, profil düzenleme, hesap açma, giriş ve parola değiştirme aynı kutuda
TUR.profil = [324, () => {
  const { liste, simdi } = D.profil, h = D.hesap, v = acik.veri, gec = (sayfa, ek) => { Object.assign(v, { sayfa, hata: '', ...ek }); ciz(); uygula(); setTimeout(() => kutu.querySelector('input')?.focus(), 60) }
  const top = (p) => { const e = el('span', { className: 'profTop' }, (p.ad[0] || '?').toLocaleUpperCase('tr')); renkUygula(p.renk, e); return e }
  const girdi = (ad, ek) => el('input', { type: 'text', placeholder: ad, 'aria-label': ad, required: true, spellcheck: false, ...ek }), hata = v.hata && el('p', { className: 'aciklama uyari' }, v.hata)
  const form = (baslik, ...ic) => kart(el('h3', {}, baslik), ...ic)
  const alt = (metin, geri = '') => alt2(isD('Geri', () => gec(geri)), el('button', { className: 'ana', disabled: !!v.bekle }, v.bekle ? 'Bekle' : metin))
  const yolla = (konu, veri, bitti) => async (e) => {
    e.preventDefault()
    if (v.bekle) return
    const b = e.target.querySelector('.ana'), g = veri()
    if (typeof g === 'string') { v.hata = g; hataYaz(e.target, g); return }
    v.bekle = true; b.disabled = true; b.textContent = 'Bekle'
    const s = await P.sor(konu, g)
    v.bekle = false
    if (acik?.veri !== v) return
    if (s?.hata) { b.disabled = false; b.textContent = b.dataset.ad; hataYaz(e.target, s.hata) } else { bitti(); gec('') }
  }
  const hataYaz = (f, m) => { let p = f.querySelector('.uyari'); if (!p) { p = el('p', { className: 'aciklama uyari' }); f.querySelector('.alt2').before(p) } p.textContent = m; uygula() }
  const renkler = (secili, sec) => { const k = el('div', { className: 'renkler' }); k.append(...Object.entries(RENKLER).map(([id, [t]]) => { const b = el('button', { type: 'button', className: 'renk' + (id === secili ? ' acik' : ''), title: t, onclick: () => { sec(id); for (const x of k.children) x.classList.toggle('acik', x === b) } }); renkUygula(id, b); return b })); return k }
  if (v.sayfa === 'yeni') {
    let renk = Object.keys(RENKLER)[liste.length % Object.keys(RENKLER).length], hesapli = false
    const ad = girdi('Profilin adı', { maxLength: 24 })
    return [form('Yeni profil', el('form', { className: 'dikey', onsubmit: (e) => { e.preventDefault(); kapa(); P.yap('profilEkle', { ad: ad.value, renk, hesap: hesapli }) } }, ad, renkler(renk, (x) => { renk = x }),
      dilim([['yok', 'Hesapsız'], ['var', 'Hesaplı']], 'yok', (x) => { hesapli = x === 'var' }, 'Hesap'), el('p', { className: 'aciklama' }, 'Kendi penceresinde açılır. Yer imleri, şifreler ve oturumlar bu profille karışmaz.'), alt('Oluştur')))]
  }
  if (v.sayfa === 'duzenle') {
    const p = liste.find((x) => x.id === v.id)
    if (!p) return [form('Bu profil artık yok', alt2(isD('Geri', () => gec(''))))]
    let renk = p.renk
    const ad = girdi('Profilin adı', { maxLength: 24, value: p.ad })
    return [form('Profili düzenle', el('form', { className: 'dikey', onsubmit: (e) => { e.preventDefault(); P.yap('profilDuzenle', { id: p.id, ad: ad.value, renk }); gec('') } }, ad, renkler(renk, (x) => { renk = x }), alt('Kaydet'))),
      p.id !== 'ana' && p.id !== simdi && madde('cop', 'Profili kaldır', () => { kapa(); P.yap('profilSil', p.id) })]
  }
  if (v.sayfa === 'ac' || v.sayfa === 'gir') {
    if (!h.hazir) return [form('Hesap', el('p', { className: 'aciklama' }, 'Hesap sunucusu henüz kurulmadı. Kurulunca buradan hesap açabilirsin.'), alt2(isD('Geri', () => gec(''))))]
    const yeni = v.sayfa === 'ac', ad = girdi('Kullanıcı adı', { maxLength: 32, autocomplete: 'off' }), p1 = girdi('Parola', { type: 'password' }), p2 = yeni && girdi('Parola, bir daha', { type: 'password' }), a = alt(yeni ? 'Hesap aç' : 'Giriş yap')
    a.querySelector('.ana').dataset.ad = yeni ? 'Hesap aç' : 'Giriş yap'
    return [form(yeni ? 'Hesap aç' : 'Giriş yap', el('form', { className: 'dikey', onsubmit: yolla(yeni ? 'hesapAc' : 'hesapGir', () => (yeni && p1.value !== p2.value ? 'İki parola aynı değil.' : { ad: ad.value, parola: p1.value }), () => {}) }, ad, p1, p2,
      el('p', { className: 'aciklama' }, yeni ? 'E-posta gerekmez. Parolanı unutma: verilerin onunla şifrelenir ve kimse, sunucu bile, onu geri getiremez.' : 'Hesaptaki yer imleri, notlar ve ayarlar bu profildekilerle birleşir.'), hata, a)),
    madde('kisi', yeni ? 'Zaten hesabım var' : 'Yeni hesap aç', () => gec(yeni ? 'gir' : 'ac'))]
  }
  if (v.sayfa === 'parola') {
    const e1 = girdi('Şimdiki parola', { type: 'password' }), p1 = girdi('Yeni parola', { type: 'password' }), p2 = girdi('Yeni parola, bir daha', { type: 'password' }), a = alt('Değiştir')
    a.querySelector('.ana').dataset.ad = 'Değiştir'
    return [form('Parolayı değiştir', el('form', { className: 'dikey', onsubmit: yolla('hesapParola', () => (p1.value !== p2.value ? 'İki yeni parola aynı değil.' : { eski: e1.value, yeni: p1.value }), () => {}) }, e1, p1, p2, el('p', { className: 'aciklama' }, 'Öteki bilgisayarlarında yeni parolayla yeniden giriş yaparsın.'), hata, a))]
  }
  const ne = h.suruyor ? 'Eşitleniyor' : h.hata || (h.son ? `Son eşitleme ${new Date(h.son).toLocaleTimeString('tr', { hour: '2-digit', minute: '2-digit' })}` : 'Birazdan eşitlenecek')
  return [...liste.map((p) => {
    const m = madde(top(p), p.ad, () => (p.id === simdi ? gec('duzenle', { id: p.id }) : (kapa(), P.yap('profilAc', p.id))), { alt: p.hesap ? 'Hesaplı' : 'Hesapsız', kisa: p.id === simdi ? 'bu pencere' : '' })
    return el('div', { className: 'profSatir' }, m, dugme('kalem', `${p.ad} profilini düzenle`, () => gec('duzenle', { id: p.id })))
  }), madde('arti', 'Yeni profil', () => gec('yeni')), cizgi(),
    ...(h.ad ? [kart(el('h3', {}, h.ad), el('p', { className: 'aciklama' + (h.hata ? ' uyari' : '') }, ne), alt2(isD('Çıkış yap', () => { kapa(); P.yap('hesapCik') }), isD('Şimdi eşitle', () => P.yap('hesapEsitle'), 'ana'))), madde('anahtar', 'Parolayı değiştir', () => gec('parola')), madde('cop', 'Hesabı internetten sil', () => { kapa(); P.yap('hesapSil') })]
      : [kart(el('h3', {}, 'Bu profilde hesap yok'), el('p', { className: 'aciklama' }, 'İstersen aç: yer imlerin, notların ve ayarların öteki bilgisayarlarına da gelir. Açmazsan her şey burada kalır.'), alt2(isD('Giriş yap', () => gec('gir')), isD('Hesap aç', () => gec('ac'), 'ana')))])]
}]
// Üç noktanın açtığı menü
TUR.araclar = [216, () => ARAC.map((a) => madde(a[0], a[1], () => aracCalistir(a)))]
// Eğlence kutusu: uygulamalar ve nerede duracakları
TUR.eglence = [312, () => {
  const u = acik.izin && D.eglence.liste.find((x) => x.id === acik.izin)
  if (u) return [kart(el('h3', {}, `${u.ad} çerez kullansın mı?`), el('p', { className: 'aciklama' }, 'Giriş yapabilmen için gerekir. Bu çerezler yalnızca bu uygulamada kalır.' + (u.korumali ? ' Korumalı şarkılar bu Pusula sürümünde çalmayabilir.' : '')),
    alt2(...[['Çerezsiz aç', false, 'ikincil'], ['İzin ver ve aç', true, 'ana']].map(([t, cerez, c]) => isD(t, () => { kapat(); P.yap('uygIzin', { id: u.id, cerez }); if (D.eglence.acik !== u.id) P.yap('uygAc', u.id) }, c))))]
  if (acik.ekle) {
    const url = el('input', { type: 'text', placeholder: 'ornek.com', 'aria-label': 'Uygulama adresi', required: true }), adi = el('input', { type: 'text', placeholder: 'Ad (istersen)', 'aria-label': 'Uygulama adı' }), ekle = (v) => { kapa(); P.yap('uygEkle', v) }
    setTimeout(() => url.focus(), 60)
    return [kart(el('h3', {}, 'Uygulama ekle'), el('form', { className: 'dikey', onsubmit: (e) => { e.preventDefault(); ekle({ ad: adi.value, url: url.value }) } }, url, adi, alt2(isD('Geri', () => { acik.ekle = false; ciz() }), el('button', { className: 'ana' }, 'Ekle')))),
      el('div', { className: 'hizliUyg' }, ...ONERI.filter(([, h]) => !D.eglence.liste.some((x) => site(x.url) === h.replace(/^www\./, ''))).map(([a, h]) => isD(a, () => ekle({ ad: a, url: h })))), D.eglence.eksikHazir && madde('yenile', 'Kaldırdıklarımı geri getir', () => { kapa(); P.yap('uygGeriGetir') })]
  }
  return [...D.eglence.liste.map((x) => {
    const sabit = D.uygSabit.includes(x.id), a = madde(x.url ? el('span', { className: 'simge' }, siteSimge(x.ad, x.ikon)) : 'oyun', x.ad, () => { if (x.izinGerek) { acik.izin = x.id; return ciz() } uygGec(x) }, { kisa: x.id === D.eglence.acik ? 'açık' : x.calisiyor ? 'arkada' : '' })
    a.oncontextmenu = (e) => { e.preventDefault(); P.yap('uygMenu', x.id) }
    return el('div', { style: 'display:flex;align-items:center' }, a, dugme('igne', sabit ? 'Sağ üstten kaldır' : 'Sağ üste sabitle', () => P.yap('uygSabitle', x.id), 'dugme' + (sabit ? ' acik' : '')))
  }), madde('arti', 'Uygulama ekle', () => { acik.ekle = true; ciz() }), cizgi(),
  anahtarSatiri('Sağa sabitle', 'Sayfa daralır, uygulama yanında durur.', ay('eglenceYeri') === 'yan', () => P.yap('ayar', { ad: 'eglenceYeri', deger: ay('eglenceYeri') === 'yan' ? 'ust' : 'yan' }))]
}]
// Açık uygulamaya basınca gizlenir, kapalıysa açılır.
const uygGec = (x) => { kapa(); P.yap('uygAc', x.id === D.eglence.acik ? null : x.id) }
// Pencere çubuğundaki uygulama logoları: önce sabitlenenler, sonra çalışanlar
const camUyg = () => { const L = perde ? [] : D.eglence.liste; return [...D.uygSabit.map((id) => L.find((x) => x.id === id)).filter(Boolean), ...L.filter((x) => (x.calisiyor || x.id === D.eglence.acik) && !D.uygSabit.includes(x.id))].slice(0, 6) }
const uygLogo = (x) => el('button', { type: 'button', className: 'cd uygC' + (x.id === D.eglence.acik ? ' acik' : '') + (x.calisiyor ? ' calisiyor' : ''), title: x.ad, 'aria-label': x.ad, onclick: () => { if (!x.izinGerek) return uygGec(x); ac('eglence', { capa: 'pencere' }); acik.izin = x.id; ciz() }, oncontextmenu: (e) => { e.preventDefault(); P.yap('uygMenu', x.id) } }, x.url ? el('span', { className: 'im' }, siteSimge(x.ad, x.ikon)) : ikon('oyun'))
// Pencere çubuğundaki eklentiler. Gizli sekmede eklentiler kapalıdır.
const camEklenti = () => (perde || aktif()?.gizli ? null : D.eklentiSabit.map((id) => D.eklentiler.find((e) => e.id === id)).filter(Boolean).slice(0, 6))
window.eklentiAc = (id) => {
  const r = (kat.querySelector(`[data-ek="${id}"]`) || kat.querySelector('[data-ek=hepsi]'))?.getBoundingClientRect()
  kapa()
  if (r) P.yap('eklentiAc', { id, x: r.x, y: r.y, w: r.width, h: r.height })
}
function ekCubugu(l) {
  const hepsi = dug('yapboz', 'Eklentiler', () => degis('eklentiler'), { acik: st.mod === 'eklentiler' })
  hepsi.dataset.ek = 'hepsi'
  return [...l.map((e) => {
    const b = el('button', { type: 'button', className: 'cd', title: e.ad, 'aria-label': e.ad, 'data-ek': e.id, onclick: () => window.eklentiAc(e.id), oncontextmenu: (o) => { o.preventDefault(); P.yap('eklentiMenu', e.id) } }, el('span', { className: 'im' }, siteSimge(e.ad, e.simge)))
    if (e.rozet) b.append(el('i', { className: 'rozet' }, e.rozet))
    return b
  }), hepsi]
}
function sabitler() {
  const l = []
  const s = aktif()
  const e = camEklenti(), u = camUyg(), w = 166 + (e ? (e.length + 1) * 36 : 0) + u.length * 36
  // Sağa sabitli uygulamanın üstü bu çubuğa ayrılmıştır, sığıyorsa hep orada durur.
  const yanda = D.eglence.acik && !yuzenUyg() && w < 340
  if (perde || st.ust || yanda || (!s?.url && !st.mod) || s?.hata || s?.odakta || st.capa === 'pencere') {
    l.push({ id: 'pencere', x: W - 4 - w / 2, y: 21, w, h: 38, r: 19, anahtar: 'p' + buyuk + !!e + (st.mod === 'eklentiler') + (e || []).map((x) => x.id + x.rozet + x.simge).join() + '|' + D.eglence.acik + u.map((x) => [x.id, x.calisiyor, x.izinGerek, x.ikon?.length].join()).join('|'), ic: () => {
      const tut = el('div', { className: 'tutamak', role: 'button', 'aria-label': 'Menü', title: 'Menü. Sürükleyince pencere taşınır.', onclick: (e) => { if (Math.hypot(e.screenX - tut.bx, e.screenY - tut.by) < 5) degis('araclar', { capa: 'pencere' }) }, ondblclick: () => P.yap('pencere', 'buyut') }, el('i'), el('i'), el('i'))
      tut.onpointerdown = (e) => { if (e.button) return; tut.bx = e.screenX; tut.by = e.screenY; tut.setPointerCapture(e.pointerId); P.yap('pencereSurukle', true) }
      tut.onpointerup = tut.onlostpointercapture = () => P.yap('pencereSurukle', false)
      return el('div', { className: 'cubukC pen' }, tut, ...u.map(uygLogo), ...(e ? ekCubugu(e) : []), dug('eksi', 'Küçült', () => P.yap('pencere', 'kucult')), dug('kare', buyuk ? 'Önceki boyut' : 'Ekranı kapla', () => P.yap('pencere', 'buyut')), dug('kapat', 'Kapat', () => P.yap('pencere', 'kapat')))
    } })
  }
  if (!perde && st.medya) l.push(medyaDamla(l.some((x) => x.id === 'pencere')))
  const yu = !perde && yuzenUyg()
  if (yu) l.push(...yuzenDamla(yu))
  if (cubukVar()) l.push(cubukDamla())
  if (st.bul) l.push(bulDamla())
  if (st.zk && !perde) l.push(zekaDamla())
  l.push(...ekDamlalar())
  if (!perde && yandaUyg() && !(acik && st.capa === 'pencere')) l.push(...yandaDamla(yandaUyg()))
  if (acik && st.capa === 'yi') l.push(kutuDamla('yi', st.klasorX - 20, 46, false, true))
  else if (acik && st.capa) { const r = st.capa === 'yuz' && yu && yuzYer(); l.push(st.capa === 'md' && st.medya ? kutuDamla('md', damlalar.get('md')?.h.x || W - 180, 56) : r ? kutuDamla('yb', r.x + 170, r.y - 2) : kutuDamla('pencere', W - 180, 48)) }
  if (!perde) { l.push(...(panelVar() ? panelDamla() : []), ...kartDamla()) }
  if (st.hrk && !perde) l.push(hareketDamla())
  if (st.olc && !perde) l.push(olcekDamla())
  if (st.tost) l.push({ id: 'tost', x: W / 2, y: 42 + (cubukVar() ? 46 : 0) + (st.bul ? 56 : 0), w: Math.min(W - 40, st.tost.en), h: st.tost.boy, r: 22, anahtar: 't' + st.tost.no, ic: () => el('div', { className: 'tost', role: 'status' }, st.tost.metin) })
  return l
}
// ---------- Yer imi çubuğu ----------
// Sayfanın üstündeki şeritte duran cam çubuk. Sığmayanlar çubuğa konmaz, panelde durur.
const cubukVar = () => !perde && ay('cubuk') && D.yerImleri?.length > 0
function cubukDamla() {
  const e = camEklenti(), pw = 166 + (e ? (e.length + 1) * 36 : 0) + camUyg().length * 36, v = st.medya, sol = ay('duzen') === 'mercek' ? 72 : 14, yer = W - pw - 18 - sol - (v ? (damlalar.get('md')?.h.w || 46) + 12 : 0)
  const kl = [...new Set(D.yerImleri.map((y) => y.klasor).filter(Boolean).map((k) => k.split(' / ')[0]))].map((k) => ({ k, t: k })), l = []
  let w = 12
  for (const x of [...kl, ...D.yerImleri.filter((y) => !y.klasor).map((y) => ({ y, t: y.baslik }))]) { const g = Math.min(150, olcum(x.t) * 0.97) + 42; if (w + g > yer) break; w += g; l.push({ ...x, g }) }
  if (!l.length) w = 46
  return { id: 'yi', ana: 'pencere', x: sol + w / 2, y: 23, w, h: 36, r: 18, anahtar: 'yi' + JSON.stringify(l.map((x) => [x.t, x.y?.url, D.ikonlar[site(x.y?.url || '')]?.length])), ic: () => el('div', { className: 'cubukC imler' }, ...l.map((x) => {
    const b = el('button', { type: 'button', title: x.y ? `${x.y.baslik}\n${x.y.url}` : x.k, style: `width:${x.g}px`, onclick: (o) => (x.k ? degis('klasor', { ad: x.k, capa: 'yi', x: b.getBoundingClientRect().x }) : P.yap(o.ctrlKey ? 'yeniSekmede' : 'git', o.ctrlKey ? x.y.url : { girdi: x.y.url })), onauxclick: (o) => { if (o.button === 1 && x.y) P.yap('yeniSekmede', x.y.url) } },
      el('span', { className: 'simge' }, x.k ? ikon('klasor') : siteSimge(x.y.baslik, D.ikonlar[site(x.y.url)], site(x.y.url))), el('span', {}, x.t))
    return b
  }), !l.length && dug('yildiz', 'Yer imleri', () => P.yap('panelAc', 'yerimleri'))) }
}

// ---------- Sayfada bul ----------
const bulKutu = el('form', { className: 'bul', onsubmit: (e) => { e.preventDefault(); bulAra() }, onkeydown: (e) => { if (e.key === 'Escape') { e.stopPropagation(); bulKapat() } else if (e.key === 'Enter' && e.shiftKey) { e.preventDefault(); bulAra(true) } } },
  el('input', { type: 'text', placeholder: 'Sayfada bul', 'aria-label': 'Sayfada bul', spellcheck: false, oninput: (e) => { bulYaz(''); P.yap('ara', { metin: e.target.value, yeni: true }) } }), el('span', { 'aria-live': 'polite' }),
  dugme('yukari', 'Önceki (Shift+Enter)', () => bulAra(true), 'cd'), dugme('asagi', 'Sonraki (Enter)', () => bulAra(), 'cd'), dugme('kapat', 'Kapat (Esc)', () => bulKapat(), 'cd'))
const bulYaz = (m) => { bulKutu.querySelector('span').textContent = m }
const bulAra = (geri, yeni) => P.yap('ara', { metin: bulKutu.querySelector('input').value, geri: !!geri, yeni: !!yeni })
function bulAc() {
  if (!aktif().url) return
  if (st.mod) kapa()
  st.bul = true; uygula(); P.yap('camOdak', true)
  setTimeout(() => { const g = bulKutu.querySelector('input'); g.focus(); g.select(); if (g.value) bulAra(false, true) }, 40)
}
function bulKapat() { if (!st.bul) return; st.bul = false; P.yap('camOdak', false); P.yap('araBitir'); uygula() }
const bulDamla = () => ({ id: 'bul', x: sinir((st.x0 + (st.x1 || W)) / 2, 220, W - 220), y: 38 + (cubukVar() ? 46 : 0), w: 400, h: 48, r: 24, anahtar: 'bul', ic: () => bulKutu })
bulKutu.addEventListener('pointerdown', (e) => { if (e.target.closest('input')) P.yap('camOdak', true) })

// ---------- Sağa sabitli uygulama ----------
const yandaUyg = () => { const u = !yuzenUyg() && D.eglence.liste.find((x) => x.id === D.eglence.acik); return u && !u.izinGerek && !u.hata ? u : null }
function yandaDamla(u) {
  const x0 = (st.x1 || W) + 8, w = W - 8 - x0, sabit = D.uygSabit.includes(u.id)
  if (w < 120 || w > W * 0.8) return []
  return [{ id: 'yd', ana: 'pencere', x: x0 + w / 2, y: 78 + (cubukVar() ? 36 : 0), w: w - 4, h: 40, r: 20, anahtar: ['yd', u.yuzde, u.id, u.yukleniyor, u.sesli, u.sessiz, u.ikon?.length, sabit, w > 300].join(), ic: () => el('div', { className: 'cubukC yuzBas dur' },
    el('button', { type: 'button', className: 'ad', title: 'Uygulamalar', onclick: () => ac('eglence', { capa: 'pencere' }), oncontextmenu: (e) => { e.preventDefault(); P.yap('uygMenu', u.id) } }, el('span', { className: 'im' }, u.url ? siteSimge(u.ad, u.ikon) : ikon('oyun')), el('b', {}, u.ad)),
    u.url && w > 300 && dug('geri', 'Geri', () => P.yap('uygGeri', u.id)), u.url && dug('yenile', 'Yenile', () => P.yap('uygYenile', u.id)), u.url && dug(u.sessiz ? 'sessiz' : 'ses', u.sessiz ? 'Sesi aç' : 'Sesi kapat', () => P.yap('uygSessiz', u.id)),
    u.url && w > 300 && olcekDug(u), u.url && dug('pip', 'Sitenin üstünde yüzdür', () => P.yap('ayar', { ad: 'eglenceYeri', deger: 'ust' })), dug('kapat', 'Gizle (arkada çalışmaya devam eder)', () => P.yap('uygAc', null))) },
  { id: 'yt', x: st.yanX ?? x0 - 4, y: H / 2, w: 16, h: st.yanX == null ? 70 : 100, r: 8, anahtar: 'yt', ic: () => el('div', { className: 'yanTut', title: 'Sürükle: genişlik ayarla', onpointerdown: (e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); st.tut = 'yan' }, onpointermove: (e) => { if (st.tut !== 'yan') return; st.yanX = sinir(e.clientX, 300, W - 262); P.yap('yanEn', W - 8 - st.yanX - 4); uygula() }, onlostpointercapture: () => { st.tut = null; st.yanX = null; uygula() } }) }]
}
IKON.kare = 'M7.500 7.500h9v9h-9z'
// Menü, site bilgisi ve çalışma alanları kutusu
function kutuDamla(ana, x, y, yukari, soldan) {
  const w = kutu.offsetWidth + 12 || 300, h = Math.min(kutu.offsetHeight + 12, H - 90) || 200
  return { id: 'kutu', ana, x: sinir(soldan ? x + w / 2 : x, w / 2 + 14, W - w / 2 - 14), y: sinir(yukari ? y - h / 2 : y + h / 2, h / 2 + 14, H - h / 2 - 14), w, h, r: 24, anahtar: 'kutu' + st.mod, ic: () => kutu }
}

// ---------- Sağ üst köşe: çalan medya ya da sabitlenen uygulama ----------
// Başka yerde çalarken adı ve düğmeleriyle durur, baktığın sayfada çalarken üstüne gelene kadar küçük kalır.
const cubukEn = () => 166 + ((e) => (e ? (e.length + 1) * 36 : 0))(camEklenti()) + camUyg().length * 36
function medyaDamla(cubukAcik) {
  const v = st.medya, m = v.medya, genis = st.mdAc || (m && !v.gorunur), g = (ne) => () => P.yap('camMedya', { ne, tur: v.tur, id: v.id })
  const say = m ? 1 + m.onceki + m.sonraki + !!m.goruntu : 0, baslik = m?.baslik || v.ad || 'Medya', alt = m ? m.sanatci || (m.baslik ? v.ad : m.oynuyor ? 'Çalıyor' : 'Duraklatıldı') : 'Aç'
  // Pencere düğmeleriyle aynı boyda, aynı hizada durur.
  const w = genis ? 40 + Math.min(150, Math.max(olcum(baslik), olcum(alt) * 0.88) + 14) + say * 34 + (st.mdAc ? (v.tur === 'sekme' && v.gorunur ? 68 : 34) : 4) : 38
  // Pencere düğmeleri görününce onlara yer açıp sola kayar.
  const sag = cubukAcik || cubukVar() ? W - 10 - cubukEn() : W - 4
  return { id: 'md', x: sag - w / 2, y: 21, w, h: 38, r: 19, anahtar: ['md', m?.goruntu, m?.pip, genis, !!st.mdAc, v.tur, v.id, baslik, alt, m?.oynuyor, say, m?.kapak.length, v.ikon.length].join('|'), ic: () => el('div', { className: 'medya', oncontextmenu: (e) => { e.preventDefault(); P.yap('camMedya', { ne: 'menu' }) } },
    el('button', { type: 'button', className: 'mdAna', title: v.tur === 'uyg' ? `${v.ad}: aç ya da gizle` : `${v.ad} sekmesine geç`, onclick: g('ac') }, el('span', { className: 'mdKapak' + (m?.oynuyor ? ' calar' : '') }, siteSimge(v.ad, m?.kapak || v.ikon)), genis && el('span', { className: 'mdAd' }, el('b', {}, baslik), el('small', {}, alt))),
    genis && m?.onceki && dug('onceki', 'Önceki', g('onceki')), genis && m && dug(m.oynuyor ? 'duraklat' : 'oynat', m.oynuyor ? 'Duraklat' : 'Oynat', g('oynat')), genis && m?.sonraki && dug('sonraki', 'Sonraki', g('sonraki')), genis && m?.goruntu && dug('pip', m.pip ? 'Küçük pencereyi kapat' : 'Küçük pencerede izle (Ctrl+Shift+P)', g('pip'), { acik: m.pip }), st.mdAc && v.tur === 'sekme' && v.gorunur && dug('ayar', 'Hız ve ses', () => degis('video', { capa: 'md' })), st.mdAc && dug('kapat', 'Köşeden kaldır', g('gizle'))) }
}

// ---------- Sayfanın üstünde yüzen uygulama ----------
// Uygulamanın kendisi ayrı bir görünümdür. Cam onun başlığını ve boyutlandırma köşelerini çizer.
let yuz = null, yuzGiden = ''
try { yuz = JSON.parse(localStorage.getItem('yuzen')) } catch {}
if (!['x', 'y', 'w', 'h'].every((k) => Number.isFinite(yuz?.[k]))) yuz = null
function yuzYer() {
  const r = yuz || { x: W - 384, y: 112, w: 360, h: Math.min(560, H - 200) }
  const w = sinir(r.w, 300, W - 28), h = sinir(r.h, 220, H - 128)
  return { w, h, x: sinir(r.x, 14, W - w - 14), y: sinir(r.y, 112, H - h - 16) }
}
function yuzenDamla(u) {
  const r = yuzYer(), j = JSON.stringify(r), sabit = D.uygSabit.includes(u.id)
  if (j !== yuzGiden) { yuzGiden = j; P.yap('camUyg', r) }
  const kose = (id, x, yon) => ({ id, arka: true, x, y: r.y + r.h + 1, w: 30, h: 30, anahtar: id, ic: () => el('div', { className: 'yuzKose ' + yon, 'data-yuz': yon, title: 'Sürükle: boyutlandır' }, ikon('kose')) })
  return [{ id: 'yb', x: r.x + r.w / 2, y: r.y - 26, w: r.w, h: 42, r: 21, anahtar: ['yb', u.yuzde, u.id, u.yukleniyor, u.sesli, u.sessiz, u.ikon.length, sabit].join(), ic: () => el('div', { className: 'cubukC yuzBas', 'data-yuz': 'tasi' },
    el('button', { type: 'button', className: 'ad', 'data-yuz': 'tasi', title: 'Uygulamalar. Sürükleyince taşınır.', onclick: () => degis('eglence', { capa: 'yuz' }), oncontextmenu: (e) => { e.preventDefault(); P.yap('uygMenu', u.id) } }, el('span', { className: 'im' }, u.yukleniyor ? el('span', { className: 'yuk' }) : siteSimge(u.ad, u.ikon)), el('b', {}, u.ad)),
    dug('geri', 'Geri', () => P.yap('uygGeri', u.id)), dug('yenile', 'Yenile', () => P.yap('uygYenile', u.id)), dug(u.sessiz ? 'sessiz' : 'ses', u.sessiz ? 'Sesi aç' : 'Sesi kapat', () => P.yap('uygSessiz', u.id)),
    olcekDug(u), dug('igne', sabit ? 'Sağ üstten kaldır' : 'Sağ üste sabitle', () => P.yap('uygSabitle', u.id), { acik: sabit }), dug('yan', 'Sağa sabitle (sayfa daralır)', sagaSabitle), dug('kapat', 'Gizle (arkada çalışmaya devam eder)', () => P.yap('uygAc', null))) },
  kose('yzr', r.x + r.w + 1, 'sagAlt'), kose('yzl', r.x - 1, 'solAlt')]
}
function yuzTasi() {
  const r = { ...bas.r }, dx = fare.x - bas.x, dy = fare.y - bas.y
  if (bas.yuz === 'tasi') { r.x = sinir(r.x + dx, 14, W - r.w - 14); r.y = sinir(r.y + dy, 112, H - r.h - 16) }
  else {
    r.h = sinir(r.h + dy, 220, H - r.y - 16)
    if (bas.yuz === 'sagAlt') r.w = sinir(r.w + dx, 300, W - r.x - 14)
    else { const sag = r.x + r.w; r.w = sinir(r.w - dx, 300, sag - 14); r.x = sag - r.w }
  }
  yuz = r; st.tut = 'yuz'; uygula()
  // Çerçeve uygulamayla birlikte, gecikmeden gider.
  for (const i of ['yb', 'yzr', 'yzl']) { const d = damlalar.get(i); if (d) { d.c = { ...d.h }; for (const p of OZ) d.z[p] = 0 } }
}

// ---------- Yerleşimler ----------
const KAVRAM = {
  damla() {
    const s = aktif(), l = [], m = st.capa ? null : st.mod, ufak = kucukMu(), genis = st.ustunde || (m && m !== 'yaz')
    if (ufak && !st.ustunde && !m) return [yuvarlak(s)]
    const X0 = st.x0, G = (panelVar() ? Math.min(st.x1 || W, panelSol()) : st.x1) - st.x0 || W // sayfanın kapladığı aralık
    const w = m === 'yaz' ? Math.min(600, G - 32) : genis ? Math.min(600 + ekSay(s) * 42, G - 32) : 230, h = m === 'yaz' ? yazBoy() : 54
    const yan = genis || m ? 0 : 64
    const cx = ufak ? 16 + w / 2 : sinir(X0 + st.mx * G, X0 + w / 2 + 16 + yan, X0 + G - w / 2 - 16 - yan)
    const ust0 = ufak ? H - 44 : sinir(st.my * H, 46, H - 44), alt = ust0 > H * 0.45
    const cy = m === 'yaz' ? (alt ? ust0 + 27 - h / 2 : ust0 - 27 + h / 2) : ust0
    const yil = D.yerImleri?.some((y) => y.url === s.url)
    l.push({ id: 'ana', x: cx, y: cy, w, h, r: 27, tasinir: !ufak && m !== 'yaz', anahtar: m === 'yaz' ? 'yaz' + s.id + st.ara : [genis, ad(s), simgeAnahtar(s), s.geri, s.ileri, yil, m, ekSay(s), D.kuruluyor, ay('camKucuk')].join('|'),
      ic: () => m === 'yaz' ? yazIc() : genis ? el('div', { className: 'cubukC' },
        dug('geri', 'Geri (Alt+Sol)', () => P.yap('geri'), { kapali: !s.geri }), dug('ileri', 'İleri (Alt+Sağ)', () => P.yap('ileri'), { kapali: !s.ileri }), yenileDug(s),
        el('button', { type: 'button', className: 'cd', title: s.url ? 'Site bilgisi ve izinler' : 'Ara ya da adres yaz', onclick: () => (s.url ? degis('site') : ac('yaz')) }, simge(s)),
        el('button', { type: 'button', className: 'ad', title: s.url || 'Ara ya da adres yaz', oncontextmenu: (e) => { e.preventDefault(); P.yap('sekmeMenu', s.id) }, onclick: () => ac('yaz') }, el('b', {}, ad(s)), s.url && el('small', {}, site(s.url))), kapatDug(s),
        ...ekDugmeler(s), dug('yildiz', yil ? 'Yer iminden çıkar' : 'Yer imlerine ekle (Ctrl+D)', () => P.yap('yerImi'), { acik: yil, kapali: !s.url }),
        dug('sekmeler', 'Sekmeler', () => degis('sekme'), { acik: m === 'sekme' }), dug('arti', 'Yeni sekme (Ctrl+T)', () => { kapa(); P.yap('sekmeAc') }), dug('menu', 'Menü', () => degis('arac'), { acik: m === 'arac' }), kucultDug())
        : el('button', { type: 'button', className: 'ad tek', title: s.url || 'Ara ya da adres yaz', oncontextmenu: (e) => { e.preventDefault(); P.yap('sekmeMenu', s.id) }, onauxclick: ortaKapat(s.id), onclick: () => ac('yaz') }, simge(s), el('b', {}, s.url ? ad(s) : 'Ara ya da adres yaz')) })
    if (!genis && !m) {
      const n = sekmeler().length
      l.push({ id: 'sy', ana: 'ana', x: cx - w / 2 - 34, y: cy, w: 50, h: 50, anahtar: 's' + n, ic: () => el('button', { type: 'button', className: 'orta sayi', title: `Sekmeler (${n})`, onclick: () => ac('sekme') }, String(n)) },
        { id: 'ye', ana: 'ana', x: cx + w / 2 + 34, y: cy, w: 50, h: 50, anahtar: '+', ic: () => el('button', { type: 'button', className: 'orta', title: 'Yeni sekme (Ctrl+T)', 'aria-label': 'Yeni sekme', onclick: () => P.yap('sekmeAc') }, ikon('arti')) })
    }
    const yon = alt ? -1 : 1
    if (m === 'sekme') l.push(...kartlar(cx, cy, yon))
    if (m === 'arac') {
      const n = ARAC.length, ad = Math.min(84, (W - 20) / n), bx = sinir(cx, n * ad / 2 + 10, W - n * ad / 2 - 10)
      ARAC.forEach((a, i) => { const t = (i - (n - 1) / 2) / ((n - 1) / 2); l.push({ id: 'm' + i, ana: 'ana', bekle: Math.abs(i - (n - 1) / 2) * 12, x: bx + (i - (n - 1) / 2) * ad, y: cy + yon * (92 + (1 - t * t) * 44), w: ad - 6, h: 78, anahtar: a[1], ic: () => el('button', { type: 'button', className: 'kucukad', onclick: () => aracCalistir(a) }, ikon(a[0]), a[1]) }) })
    }
    if (acik && m) l.push(kutuDamla('ana', m === 'site' ? cx - w / 2 + 170 : cx + w / 2 - 170, cy + yon * 40, alt))
    return l
  },
  mercek() {
    const s = aktif(), l = [], m = st.capa ? null : st.mod, ufak = kucukMu()
    if (ufak && !st.ustunde && !m) return [yuvarlak(s)]
    const T = sekmeler(), yak = st.yakin && !m
    // Alttan üste: araç kapsülü, gezinme kapsülü, sekmeler
    const ek = ekSay(s)
    l.push({ id: 'alt', ana: 'ana', x: 37, y: H - 74, w: 46, h: 122, anahtar: ['a', m === 'arac' || m === 'menu', ay('camKucuk')].join(), ic: () => el('div', { className: 'cubukC dik' }, dug('arti', 'Yeni sekme (Ctrl+T)', () => { kapa(); P.yap('sekmeAc') }), dug('menu', 'Menü', () => degis('arac'), { acik: m === 'arac' || m === 'menu' }), kucultDug()) })
    const gh = 122 + ek * 38, gy = H - 74 - 61 - 12 - gh / 2
    l.push({ id: 'gez', ana: 'alt', x: 37, y: gy, w: 46, h: gh, anahtar: ['g', s.geri, s.ileri, s.yukleniyor, !!s.url, ek, D.kuruluyor].join(), ic: () => el('div', { className: 'cubukC dik' }, ...ekDugmeler(s), dug('geri', 'Geri (Alt+Sol)', () => P.yap('geri'), { kapali: !s.geri }), dug('ileri', 'İleri (Alt+Sağ)', () => P.yap('ileri'), { kapali: !s.ileri }), yenileDug(s)) })
    const taban = gy - gh / 2 - 16, ayri = (i) => (i && N[i].grup && N[i].grup === N[i - 1].grup ? 41 : 60)
    // Sabitlenenler üstte kendi kapsülünde durur ve kaymaz. Yarıdan fazlasını kaplarsa kalanı öbür sekmelerle kayar.
    const ps = Math.min(T.filter((x) => x.sabit).length, Math.max(0, Math.floor((taban * 0.5 - 38) / 42))), N = T.slice(ps), sh = ps ? 36 + ps * 42 : 0, pay = ps ? sh + 18 : 0
    // Sığmayan sekmeler tekerlekle kayar.
    let top = N.length ? 46 : 0; N.forEach((_t, i) => { if (i) top += ayri(i) })
    const kenar = st.medya ? 62 : ps ? 14 : 26, yer = taban - kenar - pay, tasan = Math.max(0, top - yer)
    if (st.sonAktif !== s.id || st.sonSay !== T.length) { st.sonAktif = s.id; st.sonSay = T.length; let y = 0; for (let i = 0; i <= N.indexOf(s); i++) y += i ? ayri(i) : 0; if (y - st.mk < 0 || y - st.mk > yer - 46) st.mk = y - yer / 2 }
    st.mk = sinir(st.mk || 0, 0, tasan)
    const tum = top + pay, bas0 = tasan ? kenar : ufak ? taban - tum : Math.max(kenar, Math.min(H / 2, taban - tum / 2) - tum / 2)
    let y = bas0 + pay + 23 - st.mk
    st.Y = [...T.slice(0, ps).map((_t, i) => bas0 + 51 + i * 42), ...N.map((_t, i) => (y += ayri(i) * (i ? 1 : 0)))]
    st.sabAlt = ps ? bas0 + sh + 6 : 0
    if (ps) l.push({ id: 'sab', arka: true, x: 37, y: bas0 + sh / 2, w: 46, h: sh, anahtar: 'sab', ic: () => el('div', { className: 'sabBas', title: 'Sabitlenenler' }, ikon('igne')) })
    // Aynı gruptaki sekmeler tek su birikintisinde durur.
    for (let i = 0; i < N.length; i++) {
      const g = N[i].grup
      if (!g) continue
      let j = i
      while (N[j + 1]?.grup === g) j++
      const gor = (k) => st.Y[ps + k] > bas0 + pay - 6 && st.Y[ps + k] < taban - 14
      let a = i, b = j
      while (a <= j && (!gor(a) || N[a].id === st.tut)) a++
      while (b >= a && (!gor(b) || N[b].id === st.tut)) b--
      if (j > i && a <= b) l.push({ id: 'g' + g, arka: true, ana: 'gez', x: 36, y: (st.Y[ps + a] + st.Y[ps + b]) / 2, w: 54, h: st.Y[ps + b] - st.Y[ps + a] + 54, r: 27, anahtar: 'g' + (j - i), ic: () => el('div', { className: 'havuz', title: `${j - i + 1} sekmelik grup`, oncontextmenu: (e) => { e.preventDefault(); P.yap('grupMenu', g) } }) })
      i = j
    }
    // Gruptan çekilen sekmenin ardında incelen boyun. Yeterince uzaklaşınca kopar.
    const cek = st.tut && T.find((x) => x.id === st.tut)
    if (cek?.grup && !st.koptu) {
      const hy = st.Y[T.indexOf(cek)], u = Math.hypot(fare.x - 36, fare.y - hy)
      if (u > 150) { st.koptu = true; dalga(['g' + cek.grup, 's' + cek.id], 260) } else if (u > 24) for (const k of [0.17, 0.33, 0.5, 0.67, 0.83]) { const c = 11 + 27 * (1 - u / 150) + 16 * (k - 0.5) ** 2; l.push({ id: 'kop' + k, ana: 'g' + cek.grup, x: 36 + (fare.x - 36) * k, y: hy + (fare.y - hy) * k, w: c, h: c, anahtar: 'kop', ic: () => [] }) }
    }
    T.forEach((t, i) => {
      const sb = i < ps, gorunur = sb || (st.Y[i] > bas0 + pay - 6 && st.Y[i] < taban - 14), tut = st.tut === t.id
      if (!gorunur && !tut) return
      const u = yak && !azMi() ? Math.max(0, 1 - Math.abs(fare.y - st.Y[i]) / 120) : 0, hd = st.hedef === t.id, hv = !sb && t.grup, b = (sb ? 36 : hv ? 40 : 44) + 18 * u * u + (hd ? 16 : 0), cx = hd ? sinir((fare.x - 36) * 0.3, -8, 26) : 0, cy = hd ? sinir((fare.y - st.Y[i]) * 0.3, -10, 10) : 0, sol = sb ? 19 : hv ? 16 : 14, ak = t.id === s.id, uz = ak && yak && !st.tut && (!st.on || st.on === s.id)
      l.push({ id: 's' + t.id, ana: 'gez', bekle: ufak ? i * 18 : 0, x: tut ? fare.x : uz ? sol + (b + 200) / 2 : sol + b / 2 + cx, y: tut ? fare.y : st.Y[i] + cy, w: tut ? 60 : uz ? b + 200 : b, h: tut ? 60 : b, r: 40, v: ak ? 0.55 : 0, anahtar: simgeAnahtar(t) + (uz ? ad(t) : '') + !!t.sabit,
        ic: () => [el('button', { type: 'button', 'data-s': t.id, className: uz ? 'uzun' : 'orta', title: uz ? 'Adres yaz' : '', 'aria-label': ad(t), oncontextmenu: (e) => { e.preventDefault(); P.yap('sekmeMenu', t.id) }, onauxclick: (e) => { if (e.button === 1) P.yap('sekmeKapat', t.id) }, onclick: (e) => { if (!e.detail) mercekTikla(t.id) } }, simge(t), uz && el('b', {}, ad(t))), uz && el('button', { type: 'button', className: 'kKucuk uzX', title: 'Sekmeyi kapat (Ctrl+W)', 'aria-label': 'Sekmeyi kapat', onclick: () => P.yap('sekmeKapat', t.id) }, ikon('kapat'))] })
    })
    const o = st.on && !st.tut && !m && T.find((x) => x.id === st.on)
    if (o && o.id !== s.id) l.push({ id: 'on', ana: 's' + o.id, kart: o.id, x: 82 + 140, y: sinir(st.Y[T.indexOf(o)], 118, H - 118), w: 262, h: 204, r: 24, anahtar: 'on' + o.id + kartAnahtar(o), ic: () => sekmeKarti(o) })
    const ay0 = st.Y[T.indexOf(s)] ?? H / 2
    if (m === 'yaz') { const h = yazBoy(), w = Math.min(560, W - 110); l.push({ id: 'yz', ana: 's' + s.id, x: 82 + w / 2, y: sinir(ay0 - 27 + h / 2, h / 2 + 16, H - h / 2 - 16), w, h, r: 26, anahtar: 'yaz' + s.id + st.ara, ic: yazIc }) }
    if (m === 'arac') { const h = ARAC.length * 40 + 14; l.push({ id: 'ml', ana: 'alt', x: 82 + 112, y: H - 14 - h / 2, w: 224, h, r: 24, anahtar: 'ml', ic: () => el('div', { className: 'yaz' }, ...ARAC.map((a) => madde(a[0], a[1], () => aracCalistir(a)))) }) }
    if (m === 'sekme') l.push(...kartlar(W / 2 + 40, H - 40, -1))
    if (acik && m) l.push(kutuDamla(m === 'site' ? 's' + s.id : 'alt', 82, m === 'site' ? ay0 - 30 : H - 14, m !== 'site', true))
    return l
  }
}
const yuvarlak = (s) => ({ id: 'ana', x: 43, y: H - 43, w: 54, h: 54, r: 27, anahtar: 'yv' + simgeAnahtar(s), ic: () => el('button', { type: 'button', className: 'orta', title: ad(s), 'aria-label': 'Pusula’yı aç', oncontextmenu: (e) => { e.preventDefault(); P.yap('sekmeMenu', s.id) }, onclick: () => { st.ustunde = true; uygula() } }, simge(s)) })
// Bütün sekmelerin kartları. Sığmayanlar tekerlekle kayar.
function kartlar(cx, cy, yon) {
  const hep = sekmeler(), S = hep.filter((s) => s.sabit), T = hep.filter((s) => !s.sabit), n = T.length, enS = Math.max(1, Math.floor((W - 40) / 196)), sut = Math.max(1, Math.min(n, enS)), sat = Math.ceil(n / sut)
  const ss = Math.min(S.length, enS), sr = ss ? Math.ceil(S.length / ss) : 0, sh = sr ? 48 + sr * 58 + 8 : 0, sigan = Math.max(1, Math.floor((H - 130 - sh) / 160))
  st.kay = sinir(st.kay, 0, sat - sigan)
  const bx = sinir(cx, sut * 98 + 14, W - sut * 98 - 14)
  // Bölüm her iki yönde de kartların üstünde kalır.
  const kSat = Math.min(sat, sigan), ust = yon > 0 ? cy + 45 : cy - 45 - kSat * 160 + (kSat ? 12 : 0) - sh
  const l = [], sx = sinir(cx, ss * 98 + 14, W - ss * 98 - 14)
  if (sr) l.push({ id: 'kb', ana: 'ana', x: sx, y: ust + 18, w: 158, h: 36, anahtar: 'kb', ic: () => el('div', { className: 'bolumAd' }, ikon('igne'), 'Sabitlenenler') })
  S.forEach((s, i) => { const r = Math.floor(i / ss), bu = r === sr - 1 ? S.length - r * ss : ss; l.push({ id: 'k' + s.id, ana: 'ana', bekle: Math.min(110, i * 10), x: sx + (i % ss - (bu - 1) / 2) * 194, y: ust + 48 + 25 + r * 58, w: 182, h: 50, v: s.id === D.aktif ? 0.5 : 0, anahtar: 'sabit' + kartAnahtar(s), ic: () => sabitKarti(s) }) })
  return [...l, ...T.map((s, i) => {
    const r = Math.floor(i / sut) - st.kay, gr = yon < 0 ? Math.min(sat, sigan) - 1 - r : r
    if (r < 0 || r >= sigan) return null
    const bu = Math.floor(i / sut) === sat - 1 ? n - (sat - 1) * sut : sut
    // Aynı gruptaki komşu kartlar birbirine uzanıp tek su gibi birleşir.
    const es = (o) => s.grup && o?.grup === s.grup, a = i % sut && es(T[i - 1]) ? 8 : 0, b = (i + 1) % sut && es(T[i + 1]) ? 8 : 0, tut = st.tut === s.id, hd = st.hedef === s.id ? 12 : 0
    return { id: 'k' + s.id, ana: 'ana', kart: s.id, bekle: Math.min(110, i * 10), x: tut ? fare.x : bx + (i % sut - (bu - 1) / 2) * 194 + (b - a) / 2, y: tut ? fare.y : cy + yon * (27 + 18 + 74 + gr * 160) + (yon > 0 ? sh : 0), w: tut ? 150 : 182 + a + b + hd, h: tut ? 122 : 148 + hd, r: 20, v: s.id === D.aktif ? 0.5 : 0, anahtar: kartAnahtar(s), ic: () => sekmeKarti(s) }
  }).filter(Boolean)]
}

// ---------- Halka: imlecin çevresinde açılan pusula ----------
const HK = [['buyutec', 'Adres', 'Ara ya da adres yaz', () => ac('yaz')], ['arti', 'Yeni', 'Yeni sekme aç', () => P.yap('sekmeAc')], ['ileri', 'İleri', 'İleri git', () => P.yap('ileri')], ['kapat', 'Kapat', 'Sekmeyi kapat', () => P.yap('sekmeKapat')],
  ['kalkan', 'VPN', 'Bu siteyi VPN ile aç ya da vazgeç', () => P.yap('vpnSite')], ['yildiz', 'İmle', 'Yer imlerine ekle ya da çıkar', () => P.yap('yerImi')], ['geri', 'Geri', 'Geri git', () => P.yap('geri')], ['yenile', 'Yenile', 'Sayfayı yenile', () => P.yap('yenile')]]
const halkaSekme = () => { const l = sekmeler(), i = l.findIndex((s) => s.id === D.aktif); return l.length <= 11 ? l : l.slice(sinir(i - 5, 0, l.length - 11)).slice(0, 11) }
function halkaDuzen() {
  const o = st.halka, i = st.secili, l = []
  l.push({ id: 'hm', x: o.x, y: o.y, w: 100, h: 100, anahtar: 'hm', ic: () => el('div', { className: 'ibre' }, el('i'), el('i')) })
  HK.forEach((k, n) => { const t = n / 8 * Math.PI * 2 - Math.PI / 2, s = i === 'c' + n, R = s ? 121 : 112; l.push({ id: 'c' + n, ana: 'hm', x: o.x + Math.cos(t) * R, y: o.y + Math.sin(t) * R, w: s ? 84 : 72, h: s ? 84 : 72, v: s ? 1 : 0, anahtar: k[1], ic: () => el('button', { type: 'button', className: 'kucukad', onclick: () => halkaYap('c' + n) }, ikon(k[0]), k[1]) }) })
  const T = halkaSekme(), ar = Math.min(0.42, Math.PI * 2 / T.length)
  T.forEach((s, n) => { const t = -Math.PI / 2 + (n - (T.length - 1) / 2) * ar, e = i === 's' + s.id; l.push({ id: 'h' + s.id, ana: 'hm', x: o.x + Math.cos(t) * 212, y: o.y + Math.sin(t) * 212, w: e ? 72 : 54, h: e ? 72 : 54, v: e ? 1 : s.id === D.aktif ? 0.45 : 0, anahtar: simgeAnahtar(s), ic: () => el('button', { type: 'button', className: 'orta', title: ad(s), 'aria-label': ad(s), onclick: () => halkaYap('s' + s.id) }, simge(s)) }) })
  if (i) { const m = (i[0] === 'c' ? HK[+i.slice(1)][2] : ad(T.find((s) => s.id === +i.slice(1)) || {})).slice(0, 44); l.push({ id: 'he', ana: 'hm', x: sinir(o.x, 160, W - 160), y: o.y + 205 > H - 20 ? o.y - 262 : o.y + 188, w: olcum(m) + 44, h: 42, anahtar: m, ic: () => el('div', { className: 'tost' }, m) }) }
  return l
}
function halkaAc(x, y, sabit) {
  if (perde || !ay('halka')) return
  Object.assign(st, { mod: null, secili: null, on: null, halka: { x: sinir(x, 245, W - 245), y: sinir(y, 245, H - 180), sabit } })
  acik = null
  uygula()
}
function halkaIz() {
  const o = st.halka
  if (!o) return
  const dx = fare.x - o.x, dy = fare.y - o.y, r = Math.hypot(dx, dy)
  let i = null
  if (r > 54 && r < 162) i = 'c' + ((Math.round((Math.atan2(dy, dx) + Math.PI / 2) / (Math.PI / 4)) + 8) % 8)
  else if (r >= 162) { let en = 46; for (const s of halkaSekme()) { const d = damlalar.get('h' + s.id); if (d) { const q = Math.hypot(d.h.x - fare.x, d.h.y - fare.y); if (q < en) { en = q; i = 's' + s.id } } } }
  const n = kat.querySelector('.ibre')
  if (n && r > 4) n.style.transform = `rotate(${Math.atan2(dy, dx) + Math.PI / 2}rad)`
  if (i !== st.secili) { st.secili = i; uygula() } else uyan()
}
function halkaYap(i) { kapa(); if (i[0] === 'c') HK[+i.slice(1)][3](); else P.yap('sekmeSec', +i.slice(1)) }

// ---------- Hareket ----------
const olcG = new OffscreenCanvas(1, 1).getContext('2d')
function olcum(m) { olcG.font = '600 13.5px "Segoe UI Variable Text","Segoe UI",sans-serif'; return olcG.measureText(m).width }
let calis = false, son = 0, basili = null
function duzen() {
  if (perde) return [...sabitler(), ...kartDamla()]
  if (st.halka && st.mod !== 'yaz') return [...sabitler(), ...halkaDuzen()]
  return [...sabitler(), ...KAVRAM[ay('duzen') === 'mercek' ? 'mercek' : 'damla']()]
}
function uygula() {
  if (!W || !D || !aktif()) return
  const l = duzen(), var_ = new Set(), an = performance.now()
  for (const s of l) {
    var_.add(s.id)
    let d = damlalar.get(s.id)
    const h = { x: s.x, y: s.y, w: s.w, h: s.h, r: Math.min(s.r ?? s.h / 2, s.w / 2, s.h / 2), v: s.v || 0 }
    if (!d || d.olu) {
      d?.el.remove()
      const a = damlalar.get(s.ana)
      const c = a ? { x: a.c.x, y: a.c.y, w: Math.min(a.c.w, s.w) * 0.5, h: Math.min(a.c.h, s.h) * 0.5, r: 8, v: 0 } : { ...h, w: h.w * 0.3, h: h.h * 0.3 }
      d = { c, z: { x: 0, y: 0, w: 0, h: 0, r: 0, v: 0 }, el: el('div', { className: 'd' }), anahtar: null, dogum: an + (azMi() ? 0 : s.bekle || 0) }
      s.arka ? kat.prepend(d.el) : kat.append(d.el); damlalar.set(s.id, d)
    }
    d.h = h; d.ana = s.ana; d.kart = s.kart; d.tasinir = s.tasinir
    // Üstüne basılmış damla bırakılana kadar yenilenmez, yoksa düğme değişir ve tıklama kaybolur.
    if (d.anahtar !== s.anahtar && basili !== d) {
      // Yazı yazılan kutu yeniden kurulmaz, odak kaybolmasın.
      d.anahtar = s.anahtar
      const od = d.el.contains(document.activeElement) && document.activeElement.title
      d.el.replaceChildren(...[s.ic()].flat().filter(Boolean))
      if (od) [...d.el.querySelectorAll('button')].find((b) => b.title === od)?.focus({ focusVisible: false })
    }
  }
  for (const [i, d] of damlalar) if (!var_.has(i) && !d.olu) {
    d.olu = true; d.el.classList.add('gidiyor')
    if (d.el.contains(kutu)) document.body.append(kutu)
    if (d.el.contains(bulKutu)) bulKutu.remove()
    if (d.el.contains(pnl)) document.body.append(pnl)
    const a = damlalar.get(d.ana) || d
    d.h = { x: a.h.x, y: a.h.y, w: 10, h: 10, r: 5, v: 0 }
  }
  sekil(); uyan()
}
// Sekme geçişi. Önce eski sayfa dondurulur (r 0), alttaki sayfa değişince damla büyür.
const GECIS = { sakin: 620, normal: 500, hizli: 400 }
let gecis = null
function gecisBitir() { if (!gecis) return; clearTimeout(gecis.bekci); gecis = null; motor.birak(); uygula() }
function gecisAdim(t) {
  if (!gecis) return
  if (gecis.su) gecis.x = (t - gecis.t0) / 210
  // Yeni sayfa beklenirken perde yukarıdan sarkar, böylece tuşa basıldığı an görülür.
  if (!gecis.bas) { if (gecis.su) gecis.r = gecis.r0 = 40 * (1 - Math.exp(-(((t - gecis.t0) / 210) ** 2))); gecis.k = Math.min(1, (t - gecis.t0) / 320); return }
  const g = Math.min(1, (t - gecis.bas) / ((GECIS[ay('camHiz')] || 500) * (gecis.su ? 0.85 : 1)))
  const e = g * g * (3 - 2 * g)
  gecis.r = Math.max(1, gecis.tam * (gecis.ters ? 1 - e : e))
  if (gecis.su) { gecis.r = gecis.r0 + (gecis.tam - gecis.r0) * e; gecis.k = Math.min(1, (t - gecis.t0) / 320) * Math.min(1, (1 - g) * 3.5) }
  if (g >= 1) gecisBitir()
}
// Tıklanabilir bölge: açık menüde bütün pencere (dışına tıklamak kapatır), yoksa yalnızca damlalar.
let sonSekil = ''
function sekil(dingin) {
  const hepsi = gecis || kalici() || (st.halka && st.halka.sabit) || st.tut
  const P2 = 17, l = []
  if (hepsi) l.push({ x: 0, y: 0, w: W, h: H })
  else for (const d of damlalar.values()) {
    if (d.olu && dingin) continue
    const a = dingin ? d.h : { x0: 1, ...d.c }, b = d.h
    const x0 = Math.min(a.x - a.w / 2, b.x - b.w / 2) - P2, y0 = Math.min(a.y - a.h / 2, b.y - b.h / 2) - P2, x1 = Math.max(a.x + a.w / 2, b.x + b.w / 2) + P2, y1 = Math.max(a.y + a.h / 2, b.y + b.h / 2) + P2
    l.push({ x: x0, y: y0, w: x1 - Math.max(0, x0), h: y1 - Math.max(0, y0) })
  }
  const j = JSON.stringify(l, (_k, v) => (typeof v === 'number' ? Math.round(v) : v))
  if (j !== sonSekil) { sonSekil = j; P.yap('camSekil', JSON.parse(j)) }
}
// Birleşen ya da kopan damlalar bir kez dalgalanıp durulur.
function dalga(l, g) { if (azMi()) return; for (const i of l) { const d = damlalar.get(i); if (!d) continue; d.salla = performance.now() + 1000; d.z.w += g; d.z.h -= g * 0.8 } uyan() }
function uyan() { if (!calis) { calis = true; son = performance.now(); requestAnimationFrame(adim) } }
function adim(t) {
  const dt = Math.min((t - son) / 1000, 0.034) || 0.016, [yay, sonum] = yaylar()
  son = t
  let hareket = false
  for (let k = 0; k < 2; k++) for (const d of damlalar.values()) {
    if (d.dogum > t) { hareket = true; continue }
    for (const p of OZ) {
      const f = d.h[p] - d.c[p]
      if (azMi()) { d.c[p] = d.h[p]; d.z[p] = 0; continue }
      // Kapanış biraz daha hızlı, taşınan damla parmağa yapışık.
      // Çekilip bırakılan çubuk su gibi salınır.
      if (!d.olu && !st.tut && (t < d.salla || (t < st.salla && (d.ana === 'pn' || d.ana === 'pr')))) { d.z[p] += (f * 300 - d.z[p] * 15) * dt / 2; d.c[p] += d.z[p] * dt / 2; hareket = true; continue }
      const y = d.olu ? yay * 1.7 : st.tut ? 420 : yay, s = d.olu ? sonum * 1.35 : st.tut ? 38 : p === 'v' ? sonum * 1.3 : sonum
      d.z[p] += (f * y - d.z[p] * s) * dt / 2; d.c[p] += d.z[p] * dt / 2
      if (Math.abs(f) > 0.2 || Math.abs(d.z[p]) > 2) hareket = true; else { d.c[p] = d.h[p]; d.z[p] = 0 }
    }
  }
  for (const [i, d] of damlalar) {
    const c = d.c
    if (d.olu && c.w < 18 && c.h < 18) { d.el.remove(); damlalar.delete(i); continue }
    d.el.style.cssText = `width:${Math.max(0, c.w)}px;height:${Math.max(0, c.h)}px;border-radius:${c.r}px;transform:translate(${c.x - c.w / 2}px,${c.y - c.h / 2}px)`
  }
  gecisAdim(performance.now())
  const isik = cizim()
  motor.hizlan(hareket || st.ustunde || st.yakin || !!st.mod || !!st.halka)
  if (hareket || isik || gecis) requestAnimationFrame(adim); else { calis = false; sekil(true) }
}
let sonUst = 'null'
function cizim() {
  let surer = false
  const l = [], gun = gunEsik()
  for (const [i, d] of damlalar) {
    if (d.c.w < 2 || d.c.h < 2) continue
    if (damlaRengi(i, d)) surer = true
    const L = motor.isik(d.c)
    if (d.ak === undefined) { d.ak = L > 0.55 + gun; d.a = +d.ak } else if (d.ak ? L < 0.45 + gun : L > 0.6 + gun) d.ak = !d.ak
    d.a += (+d.ak - d.a) * (azMi() ? 1 : 0.16)
    if (Math.abs(d.ak - d.a) > 0.01) surer = true; else d.a = +d.ak
    d.el.classList.toggle('acikZemin', d.ak)
    l.push({ ...d.c, a: d.a, t: d.t })
  }
  // Sayfa bütün pencereyi kaplamıyorsa kalan şeritler sayfanın rengini alır.
  const u = JSON.stringify(aktif()?.url && !aktif().hata && !aktif().odakta && (cubukVar() || yandaUyg()) ? motor.ustRenk() : null)
  if (u !== sonUst) { sonUst = u; P.yap('ustRenk', JSON.parse(u)) }
  motor.ciz({ l, dpr, fare, mod: ay('cam'), renk, gecis, yagmur: yagmurlu() })
  return surer
}
// Ekran kartı görüntüyü düşürürse cam boş kalır, sayfa baştan kurulur.
tuval.addEventListener('webglcontextlost', () => P.yap('camYenile'))
motor.dinle(() => { if (!calis && D) uyan() })

// ---------- Girdi ----------
let bas = null, ac_ = null, kapa_ = null, on_ = null
function ustune(d) {
  // Yanından geçerken açılmasın diye kısa bir bekleme var.
  if (d) { clearTimeout(kapa_); kapa_ = null; if (!st.ustunde) ac_ ??= setTimeout(() => { ac_ = null; st.ustunde = true; uygula() }, hiz()[2]) }
  else { clearTimeout(ac_); ac_ = null; if (st.ustunde || st.yakin || st.on) kapa_ ??= setTimeout(() => { kapa_ = null; clearTimeout(on_); on_ = null; Object.assign(st, { ustunde: false, yakin: false, on: null }); uygula() }, hiz()[3]) }
}
const icinde = (d, p = 8) => d && !d.olu && Math.abs(fare.x - d.c.x) < d.c.w / 2 + p && Math.abs(fare.y - d.c.y) < d.c.h / 2 + p
function mercekIz() {
  const on = damlalar.get('on'), kartta = icinde(on, 14), T = sekmeler()
  const kenar = (fare.x < 78 && !(st.medya && fare.y < 60)) || (st.yakin && icinde(damlalar.get('s' + D.aktif), 10))
  ustune(kenar || kartta || icinde(damlalar.get('ana')))
  if (kenar && st.Y) st.yakin = true
  if (kenar && st.Y && !st.tut) {
    let en = 32, k = null
    T.forEach((s, i) => { const q = Math.abs(st.Y[i] - fare.y); if (q < en) { en = q; k = s.id } })
    if (k !== st.on) { clearTimeout(on_); on_ = setTimeout(() => { on_ = null; st.on = k; uygula() }, st.on ? 90 : 240) }
  } else if (kartta) { clearTimeout(on_); on_ = null }
}
function birlestir(id, hedef) {
  P.yap('sekmeGrupla', { id, hedef })
  setTimeout(() => { const g = D.sekmeler.find((x) => x.id === hedef)?.grup; dalga(['g' + g, ...D.sekmeler.filter((x) => x.grup === g).flatMap((x) => ['s' + x.id, 'k' + x.id])], 240) }, 90)
}
// Kart görünümünde sürüklenen kartın altındaki kart
function kartHedef(id) {
  const t = sekmeler().find((x) => x.id === id)
  if (!t || t.sabit) return null
  for (const [i, d] of damlalar) if (/^k\d/.test(i) && i !== 'k' + id && !d.olu && Math.abs(fare.x - d.h.x) < 75 && Math.abs(fare.y - d.h.y) < 60) { const x = D.sekmeler.find((s) => 'k' + s.id === i); if (x && !x.sabit && !(t.grup && x.grup === t.grup)) return x.id }
  return null
}
function mercekTikla(id) { if (id === D.aktif) ac('yaz'); else sec(id) }
addEventListener('pointerdown', (e) => {
  fare.x = e.clientX; fare.y = e.clientY
  const d = [...damlalar.entries()].find(([, x]) => x.el.contains(e.target))
  if (!d) { if (st.halka || st.mod) { e.preventDefault(); kapa() } return }
  basili = d[1]
  if (e.button) return
  if (d[1].tasinir) bas = { ana: true, x: fare.x, y: fare.y, dx: d[1].h.x - fare.x, dy: d[1].h.y - fare.y }
  const yz = e.target.closest('[data-yuz]'), dg = e.target.closest('button')
  if (yz && (!dg || dg === yz)) { bas = { yuz: yz.dataset.yuz, x: fare.x, y: fare.y, r: yuzYer() }; yz.setPointerCapture(e.pointerId) }
  const s = e.target.closest('[data-s]')
  const kt = !s && !e.target.closest('.kKucuk') && st.mod === 'sekme' && [...damlalar.entries()].find(([i, x]) => /^k\d/.test(i) && x === d[1])
  if (kt) { bas = { k: +kt[0].slice(1), x: fare.x, y: fare.y } }
  if (s) { bas = { s: +s.dataset.s, x: fare.x, y: fare.y }; s.setPointerCapture(e.pointerId) }
})
addEventListener('pointermove', (e) => {
  fare.x = e.clientX; fare.y = e.clientY
  if (!D || perde) return
  if (bas && !bas.tasi && Math.hypot(fare.x - bas.x, fare.y - bas.y) > 7) { bas.tasi = true; if (bas.ana) kat.setPointerCapture?.(e.pointerId) }
  if (bas?.yuz) { if (bas.tasi) yuzTasi(); return }
  const md = !st.tut && !st.mod && icinde(damlalar.get('md'), 6)
  if (md !== !!st.mdAc && !st.tut) { st.mdAc = md; uygula() }
  if (bas?.tasi && bas.ana) { st.tut = 'ana'; st.mx = sinir((fare.x + bas.dx - st.x0) / (st.x1 - st.x0 || W), 0, 1); st.my = sinir((fare.y + bas.dy) / H, 0, 1); st.ustunde = true; uygula(); return }
  if (bas?.tasi && bas.s) {
    if (!st.tut) st.koptu = false
    st.tut = bas.s; st.on = null
    const T = sekmeler(), t = T.find((x) => x.id === bas.s)
    st.hedef = null
    if (fare.x < 120 && t && !t.sabit && (!t.grup || st.koptu)) { let en = 34; T.forEach((x, i) => { const q = Math.abs(st.Y[i] - fare.y); if (x.id !== t.id && !x.sabit && q < en) { en = q; st.hedef = x.id } }) }
    uygula(); return
  }
  if (bas?.tasi && bas.k) { st.tut = bas.k; st.hedef = kartHedef(bas.k); uygula(); return }
  if (st.halka && st.mod !== 'yaz') return halkaIz()
  if (st.mod) return uyan()
  if (ay('duzen') === 'mercek') { mercekIz(); if (st.yakin) uygula(); else uyan() } else { ustune(['ana', 'sy', 'ye'].some((i) => icinde(damlalar.get(i), 10))); uyan() }
})
let yut = false
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { if (basili) setTimeout(() => { basili = null; uygula() }, 0) }, true)
addEventListener('pointerup', (e) => {
  const b = bas
  bas = null
  if (!b) return
  if (b.yuz === 'tasi' && b.tasi && fare.x >= W - 8) { st.tut = null; yuz = b.r; sagaSabitle() } // sağ kenara bırakıldı
  if (b.yuz && b.tasi) { st.tut = null; localStorage.setItem('yuzen', JSON.stringify(yuz)); uygula() }
  if (b.tasi) { yut = true; setTimeout(() => { yut = false }, 0) }
  if (b.ana && b.tasi) { st.tut = null; localStorage.setItem('damlaYeri', JSON.stringify({ mx: st.mx, my: st.my })); uygula() }
  if (b.k && b.tasi) {
    const h = st.hedef, t = sekmeler().find((x) => x.id === b.k)
    st.tut = st.hedef = null
    if (h) birlestir(b.k, h); else if (t?.grup) P.yap('gruptanCikar', b.k)
    return uygula()
  }
  if (b.s) {
    if (!b.tasi) return mercekTikla(b.s)
    const h = st.hedef, koptu = st.koptu
    st.tut = st.hedef = null
    // Pencerenin dışına bırakılan sekme ayrılır ya da altındaki pencereye geçer.
    if (e.clientX < -20 || e.clientY < -20 || e.clientX > W + 20 || e.clientY > H + 20) { P.yap('sekmeAyir', { id: b.s }); return uygula() }
    const T = sekmeler(), tasinan = T.find((s) => s.id === b.s)
    // Sabitlenenlerin üstüne bırakılan sekme sabitlenir, dışına çıkarılan sabitlenmişten çıkar.
    if (tasinan && ay('duzen') === 'mercek' && !!tasinan.sabit !== (e.clientX < 130 && e.clientY < st.sabAlt)) { P.yap('sekmeSabitle', b.s); return uygula() }
    // Boynu kopmadan bırakılan sekme grubuna geri çekilir.
    if (tasinan?.grup && !koptu) { dalga(['g' + tasinan.grup, 's' + b.s], 160); return uygula() }
    if (h) birlestir(b.s, h)
    else { const k = T.filter((s) => s.id !== b.s).find((s) => st.Y[T.indexOf(s)] > e.clientY); P.yap('sekmeKonum', { id: b.s, once: k?.id ?? null }) }
    uygula()
  }
})
addEventListener('click', (e) => { if (yut) { e.stopPropagation(); e.preventDefault() } }, true)
document.documentElement.addEventListener('pointerleave', () => { if (!bas) { ustune(false); fare.x = fare.y = -900; if (st.mdAc) { st.mdAc = false; uygula() } } })
addEventListener('wheel', (e) => {
  if (e.target.closest?.('#kutu, #pnl, .kartIc, .yaz')) return
  const y = Math.sign(e.deltaY)
  if (st.mod === 'sekme') { st.kay += y; uygula() } else if (ay('duzen') === 'mercek' && fare.x < 90) { st.mk = (st.mk || 0) + e.deltaY * 0.7; uygula() }
}, { passive: true })
addEventListener('contextmenu', (e) => e.preventDefault())
addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if (st.mod || st.halka) kapa(); else if (kartlarA.soru) kartCevap('soru', { evet: false }); else if (st.bul) bulKapat(); else if (st.zk && e.target === zkYaz) zekaKapat(); else if (panel) panelAc(null) }, true)

// ---------- Ana süreçten gelenler ----------
// ---------- Çizilen hareket ----------
// Sağ tuşla çizerken adını ve devam edilirse neler olacağını gösterir.
let hrkZ = null
function hareketDamla() {
  const v = st.hrk, bosta = v.bitti && !v.ad, n = v.bitti ? 0 : v.devam.length, ad = v.ad || (bosta ? 'Bu çizim boşta' : n ? 'Devam et' : 'Bu çizim boşta')
  const h = 60 + (n ? n * 32 + 10 : 0), w = bosta ? 318 : Math.max(210, olcum(ad) + 96, ...v.devam.map((x) => olcum(x.ad) + 84))
  return { id: 'hrk', x: ((st.x0 || 0) + (st.x1 || W)) / 2, y: 20 + h / 2 + (cubukVar() ? 46 : 0), w, h, r: 28, anahtar: 'h' + v.yol + bosta, ic: () => el('div', { className: 'hrkCam', role: 'status' },
    el('div', { className: 'hrkUst' }, hareketCizim(v.yol, 40), el('b', {}, ad), bosta && el('button', { type: 'button', className: 'ana', onclick: () => { clearTimeout(hrkZ); st.hrk = null; panelAc('ayarlar:hareketler'); hareketDuzenle(v.yol) } }, 'İş ata')),
    ...(n ? v.devam.map((x) => el('div', { className: 'hrkDevam' }, hareketCizim(x.yol.slice(v.yol.length), 26), x.ad)) : [])) }
}
// ---------- Ölçek göstergesi ----------
// Sayfa ya da yüzen uygulama büyütülüp küçültülünce yüzdeyi gösterir, düğmeleriyle devam edilebilir.
let olcZ = null
const olcYazi = el('b', {}), olcAyar = (d) => () => (st.olc?.uyg ? P.yap('uygYakin', { id: st.olc.uyg, d }) : P.yap('yakinlik', d))
const olcSifir = el('button', { type: 'button', className: 'olcSay', title: 'Gerçek boyuta dön', onclick: olcAyar(0) }, olcYazi)
const olcKutu = el('div', { className: 'olcek', role: 'status' }, dug('eksi', 'Küçült', olcAyar(-1)), olcSifir, dug('arti', 'Büyüt', olcAyar(1)))
function olcekGoster(v, sure = 1700) {
  st.olc = v; olcYazi.textContent = `%${v.yuzde}`
  clearTimeout(olcZ); olcZ = setTimeout(olcekGizle, sure); uygula()
}
function olcekGizle() {
  const d = damlalar.get('olc')?.h
  if (d && Math.abs(fare.x - d.x) < d.w / 2 + 6 && Math.abs(fare.y - d.y) < d.h / 2 + 6) { olcZ = setTimeout(olcekGizle, 700); return }
  st.olc = null; uygula()
}
function olcekDamla() {
  const ust = 42 + (cubukVar() ? 46 : 0), yu = yuzenUyg(), ya = yandaUyg(), id = st.olc.uyg
  let x = ((st.x0 || 0) + (st.x1 || W)) / 2, y = ust + (st.bul ? 56 : 0)
  if (id && yu?.id === id) { const r = yuzYer(); x = r.x + r.w / 2; y = r.y + 34 } else if (id && ya?.id === id) { x = ((st.x1 || W) + W) / 2; y = 132 + (cubukVar() ? 36 : 0) }
  if (!id && st.tost) y += st.tost.boy + 14
  return { id: 'olc', x: sinir(x, 90, W - 90), y, w: 156, h: 46, r: 23, anahtar: 'olc', ic: () => olcKutu }
}
const olcekDug = (u) => el('button', { type: 'button', className: 'cd yuzde', title: 'Ölçeği değiştir (Ctrl ve fare tekerleği)', onclick: () => olcekGoster({ yuzde: u.yuzde, uyg: u.id }, 4000) }, `%${u.yuzde}`)
let tostZ = null, tostNo = 0
const OLAYLAR = {
  boy: (v) => {
    W = v.W; H = v.H; buyuk = v.buyuk; dpr = Math.min(devicePixelRatio || 1, 2)
    const w = Math.round(W * dpr), h = Math.round(H * dpr)
    if (tuval.width !== w || tuval.height !== h) { tuval.width = w; tuval.height = h; if (acik) acik.enBoy = H - 150; for (const d of damlalar.values()) d.sicra = true; uygula(); for (const d of damlalar.values()) if (!d.olu) { d.c = { ...d.h }; for (const p of OZ) d.z[p] = 0 } } else uygula()
  },
  kaynak: (v) => { motor.kaynak(v.id, v.alan) },
  gecis: (v) => {
    gecisBitir()
    const a = !azMi() && !perde && motor.dondur()
    if (!a) return P.yap('camGecisHazir', false)
    const x = sinir(v.x ?? a.x + a.w / 2, a.x, a.x + a.w), y = sinir(v.y ?? a.y + a.h, a.y, a.y + a.h)
    gecis = { x, y, oyuk: yuzenUyg() && yuzYer(), ters: !!v.ters, r: 0, bas: 0, kose: a.w >= W - 1 ? 0 : 14, tam: Math.hypot(Math.max(x - a.x, a.x + a.w - x), Math.max(y - a.y, a.y + a.h - y)) + 60, bekci: setTimeout(() => OLAYLAR.gecisBas(), v.sure || 900) }
    if (v.su) Object.assign(gecis, { su: true, t0: performance.now(), r0: 0, k: 0, x: 0, y: a.y, tam: a.h + 150 })
    cizim(); sekil(); uyan()
    // Donmuş görüntü ekrana çıkmadan alttaki sayfa değişmesin.
    requestAnimationFrame(() => requestAnimationFrame(() => P.yap('camGecisHazir', true)))
  },
  gecisBas: () => { if (gecis && !gecis.bas) { clearTimeout(gecis.bekci); gecis.bas = performance.now(); uyan() } },
  sayfa: (v) => { st.x0 = v.x0; st.x1 = v.x1; uygula() },
  panel: (v) => panelAc(v.ad),
  bul: ({ ad, v }) => {
    if (ad === 'bulundu') return bulYaz(v.toplam ? `${v.sira} / ${v.toplam}` : 'Yok')
    if (ad === 'sekmeDegisti') return bulKapat()
    if (ad === 'bulSonraki' && st.bul) return bulAra(v < 0)
    bulAc()
  },
  olay: (v) => { if ({ gecmisDegisti: 'gecmis', sifrelerDegisti: 'sifreler' }[v.ad] === panel && panel) { panelAnahtar = ''; panelCiz() } },
  kart: kartKoy,
  cik: () => { if (!bas && !st.tut) { if (st.rayY != null) rayBirak(); fare.x = fare.y = -900; ustune(false); if (st.mdAc) { st.mdAc = false; uygula() } uyan() } },
  medya: ({ v }) => { st.medya = v; uygula() },
  ust: (v) => { st.ust = v.acik; uygula() },
  ac: (v) => (v.mod ? ac(v.mod, v.v) : kapa()),
  kapat: () => { if (st.mod && !bas) kapa() },
  perde: (v) => { perde = v.acik; Object.assign(st, { mod: null, halka: null }); acik = null; uygula() },
  olcek: (v) => olcekGoster(v),
  zeka: (v) => { zkV = v; if (st.zk) { zkCiz(); uygula() } },
  zekaAc: () => (st.zk ? zekaKapat() : zekaAc()),
  hrk: (v) => { st.hrk = v; clearTimeout(hrkZ); hrkZ = setTimeout(() => { st.hrk = null; uygula() }, !v.bitti ? 6000 : v.ad ? 420 : 4500); uygula() },
  not: (v) => {
    clearTimeout(tostZ)
    const en = olcum(v.metin) + 48, sat = Math.ceil(en / Math.min(560, W - 40))
    st.tost = { metin: v.metin, no: ++tostNo, en: Math.min(560, en), boy: 24 + sat * 20 }
    uygula(); tostZ = setTimeout(() => { st.tost = null; uygula() }, v.sure || 3800)
  },
  notKapat: () => { clearTimeout(tostZ); if (st.tost) { st.tost = null; uygula() } },
  halka: (v) => {
    if (v.asama === 'ac') { fare.x = v.x; fare.y = v.y; if (v.sabit) P.yap('camOdak', true); return halkaAc(v.x, v.y, !!v.sabit) }
    if (!st.halka) return
    fare.x = v.x; fare.y = v.y; halkaIz()
    if (v.asama === 'birak') { if (st.secili) halkaYap(st.secili); else { st.halka.sabit = true; P.yap('camOdak', true); uygula() } }
  }
}
P.dinle('cam', (v) => { if (D || v.tur === 'boy' || v.tur === 'perde') OLAYLAR[v.tur]?.(v) })
window.camOlc = () => uygula()
let sonAktifS = null
P.dinle('durum', () => {
  const s = aktif()
  if (!s) return
  if (sonAktifS !== s.id && sonAktifS !== null && st.mod && st.mod !== 'sekme') kapa()
  sonAktifS = s.id
  for (const i of resimler.keys()) if (!D.sekmeler.some((x) => x.id === i)) resimler.delete(i)
  const c = new OffscreenCanvas(1, 1).getContext('2d')
  c.fillStyle = getComputedStyle(document.body).getPropertyValue('--vurguDuz') || '#f3b36a'
  const v0 = arkaRengi()?.v ?? (RENKLER[D.alanlar.find((a) => a.id === D.alan)?.renk] || RENKLER.alaca)[2]
  c.fillStyle = `oklch(.78 .15 ${v0})`; c.fillRect(0, 0, 1, 1)
  renk = [...c.getImageData(0, 0, 1, 1).data].slice(0, 3).map((x) => x / 255)
  document.documentElement.style.setProperty('--v', v0)
  if (panel) panelCiz()
  uygula()
})
