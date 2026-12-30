/* global P, el, dugme, ikon, renkUygula */
// pdf_viewer.mjs, pdf.js çekirdeğini globalden okur.
import * as pdfjsLib from '/pdfjs/build/pdf.min.mjs'
globalThis.pdfjsLib = pdfjsLib
const { EventBus, PDFViewer, PDFLinkService, PDFFindController } = await import('/pdfjs/web/pdf_viewer.mjs')
const { AnnotationEditorType: T, AnnotationEditorParamsType: A, AnnotationMode } = pdfjsLib
pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdfjs/build/pdf.worker.min.mjs'

const $ = (id) => document.getElementById(id)
const kopru = window.pdfKopru
const bilgi = await kopru.sor('bilgi')
renkUygula(bilgi.renk)
document.title = bilgi.ad

const CIZ = {
  imlec: 'M6 4l12 8-5.500 1.200L10 19z', yazi: 'M6 6h12M12 6v13M9.500 19h5', vurgu: 'M5 20h14M8 15l-1-3 8-8 4 4-8 8z', resim: 'M5 5h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM4.500 17l5-5 4 4 2.500-2.500 4 4M15 9v.01',
  imza: 'M3 17c3-1 6-12 8-11s-3 9-1 9 3-4 4-4 0 3 2 3 3-1 5-1M4 20.500h16', geriAl: 'M9 7L4.500 11.500 9 16M5 11.500h9a5 5 0 0 1 0 10h-2', yinele: 'M15 7l4.500 4.500L15 16M19 11.500h-9a5 5 0 0 0 0 10h2', dondur: 'M19 12a7 7 0 1 1-2-5M19 4v4h-4', kopyala: 'M12 4v12M7.500 11.500L12 16l4.500-4.500M5 20h14'
}
const simge = (ad) => { if (!CIZ[ad]) return ikon(ad); const s = ikon('arti'); s.firstChild.setAttribute('d', CIZ[ad]); return s }
for (const [id, ad] of [['sayfaAc', 'sekmeler'], ['kucult', 'eksi'], ['buyut', 'arti'], ['geriAl', 'geriAl'], ['yinele', 'yinele'], ['yazdir', 'yazici'], ['farkli', 'kopyala']]) { $(id).append(simge(ad)); $(id).setAttribute('aria-label', $(id).title) }

// ---------- Türkçe metinler ----------
const METIN = {
  'pdfjs-free-text2': { 'default-content': 'Yazmaya başla' }, 'pdfjs-editor-colorpicker-button': { title: 'Rengi değiştir' }, 'pdfjs-highlight-floating-button1': { title: 'Vurgula', 'aria-label': 'Vurgula' }, 'pdfjs-highlight-floating-button-label': 'Vurgula',
  'pdfjs-editor-ink-editor': { 'aria-label': 'Çizim' }, 'pdfjs-editor-stamp-editor': { 'aria-label': 'Resim' }, 'pdfjs-editor-highlight-editor': { 'aria-label': 'Vurgu' }, 'pdfjs-page-landmark': { 'aria-label': 'Sayfa' },
  ...Object.fromEntries(['freetext', 'ink', 'stamp', 'highlight', 'signature'].map((x) => [`pdfjs-editor-remove-${x}-button`, { title: 'Sil', 'aria-label': 'Sil' }])),
  ...Object.fromEntries([['yellow', 'Sarı'], ['green', 'Yeşil'], ['blue', 'Mavi'], ['pink', 'Pembe'], ['red', 'Kırmızı']].map(([k, v]) => [`pdfjs-editor-colorpicker-${k}`, { title: v }]))
}
function cevir(kok) {
  if (kok.nodeType !== 1) return
  for (const e of [kok, ...kok.querySelectorAll('[data-l10n-id]')]) {
    const m = METIN[e.dataset?.l10nId]
    if (typeof m === 'string') { if (e.textContent !== m) e.textContent = m }
    else if (m) for (const [k, v] of Object.entries(m)) if (e.getAttribute(k) !== v) e.setAttribute(k, v)
  }
}
new MutationObserver((l) => { for (const m of l) { if (m.type === 'attributes') cevir(m.target); else m.addedNodes.forEach(cevir) } }).observe($('viewer'), { subtree: true, childList: true, attributes: true, attributeFilter: ['data-l10n-id'] })
const l10n = { getLanguage: () => 'tr', getDirection: () => 'ltr', get: async (id) => (Array.isArray(id) ? id.map(() => '') : ''), translate: async (e) => cevir(e), translateOnce: async (e) => cevir(e), pause() {}, resume() {}, destroy: async () => {} }

// ---------- Görüntüleyici ----------
const eventBus = new EventBus()
const linkService = new PDFLinkService({ eventBus, externalLinkTarget: 2, externalLinkRel: 'noopener noreferrer' })
const findController = new PDFFindController({ eventBus, linkService })
const VURGULAR = [['sarı', '#FFE94A'], ['yeşil', '#7CF08C'], ['mavi', '#7FD8FF'], ['pembe', '#FFA3D1'], ['kırmızı', '#FF8A80']]
const gorucu = new PDFViewer({
  container: $('viewerContainer'), viewer: $('viewer'), eventBus, linkService, findController, l10n, textLayerMode: 1,
  annotationMode: AnnotationMode.ENABLE_FORMS, annotationEditorMode: T.NONE, imageResourcesPath: '/pdfjs/web/images/',
  annotationEditorHighlightColors: 'yellow=#FFE94A,green=#7CF08C,blue=#7FD8FF,pink=#FFA3D1,red=#FF8A80', enableHighlightFloatingButton: true
})
linkService.setViewer(gorucu)

let belge = null, yonetici = null, sifre, kirli = false, mesgul = false
let gecmis = [] // sayfa işlemlerinden önceki haller
let durum = { hasSomethingToUndo: false, hasSomethingToRedo: false }
let arac = 'sec'
const not = (m) => { $('bilgi').textContent = m; $('bilgi').hidden = !m }
let ipucuSure
const uyar = (m) => { clearTimeout(ipucuSure); $('secenek').replaceChildren(el('span', { className: 'ipucu', role: 'status' }, m)); ipucuSure = setTimeout(secenekCiz, 4000) }

function dugmeler() {
  $('geriAl').disabled = mesgul || !(durum.hasSomethingToUndo || gecmis.length)
  $('yinele').disabled = mesgul || !durum.hasSomethingToRedo
  $('kaydet').disabled = mesgul || (!kirli && !bilgi.web)
}
function kirliYap(v) { kirli = v; kopru.sor('kirli', v); dugmeler() }
window.addEventListener('beforeunload', (e) => { if (kirli) e.preventDefault() })

async function ac(veri, sayfa = 1, oran = null) {
  const is = pdfjsLib.getDocument({ data: veri, password: sifre, isEvalSupported: false, enableXfa: false, cMapUrl: '/pdfjs/cmaps/', cMapPacked: true, standardFontDataUrl: '/pdfjs/standard_fonts/', wasmUrl: '/pdfjs/wasm/', iccUrl: '/pdfjs/iccs/' })
  is.onPassword = (ver, neden) => sifreSor(neden === 2).then((s) => { if (s === null) { is.destroy(); not('Bu PDF şifreli. Açmak için şifresi gerekiyor.') } else { sifre = s; ver(s) } })
  const yeni = await is.promise
  const eski = belge
  arac = 'sec'
  durum = { hasSomethingToUndo: false, hasSomethingToRedo: false }
  belge = yeni
  const hazir = new Promise((t) => eventBus.on('pagesinit', t, { once: true }))
  gorucu.setDocument(belge)
  linkService.setDocument(belge)
  belge.annotationStorage.onSetModified = () => kirliYap(true)
  await hazir
  gorucu.currentScaleValue = oran || 'page-width'
  if (!oran && gorucu.currentScale > 1.35) gorucu.currentScale = 1.35
  gorucu.currentPageNumber = Math.min(sayfa, belge.numPages)
  eski?.loadingTask.destroy()
  aracSec('sec')
  kucukleriCiz()
}
eventBus.on('annotationeditoruimanager', (e) => { yonetici = e.uiManager })
eventBus.on('editingstateschanged', (e) => { durum = { ...durum, ...e.details }; dugmeler() })
eventBus.on('scalechanging', () => { $('oran').textContent = `%${Math.round(gorucu.currentScale * 100)}` })
eventBus.on('pagechanging', () => kucukIsaret())
eventBus.on('updatefindmatchescount', (e) => kopru.sor('bulundu', { sira: e.matchesCount.current, toplam: e.matchesCount.total }))
eventBus.on('updatefindcontrolstate', (e) => kopru.sor('bulundu', { sira: e.matchesCount.current, toplam: e.matchesCount.total }))

// ---------- Araçlar ----------
const ARAC = [
  ['sec', 'imlec', 'Seç', 'V', T.NONE], ['yazi', 'yazi', 'Yazı', 'T', T.FREETEXT], ['ciz', 'kalem', 'Çiz', 'P', T.INK],
  ['vurgu', 'vurgu', 'Vurgula', 'H', T.HIGHLIGHT], ['resim', 'resim', 'Resim', 'R', T.STAMP], ['imza', 'imza', 'İmza', 'I', T.STAMP]
]
const RENK = ['#111111', '#E5322D', '#1B62E0', '#12893F', '#F08A00']
const ayar = { yazi: { renk: '#111111', boy: 14 }, ciz: { renk: '#E5322D', boy: 3, opak: 100 }, vurgu: { renk: '#FFE94A', boy: 12 } }
$('araclar').append(...ARAC.map(([id, ik, ad, kisa]) => el('button', { type: 'button', id: 'a-' + id, title: `${ad} (${kisa})`, 'aria-pressed': 'false', onclick: () => aracSec(id) }, simge(ik), el('span', {}, ad))))
const gonder = (type, value) => eventBus.dispatch('switchannotationeditorparams', { source: window, type, value })
const PARAM = { yazi: { renk: A.FREETEXT_COLOR, boy: A.FREETEXT_SIZE }, ciz: { renk: A.INK_COLOR, boy: A.INK_THICKNESS }, vurgu: { renk: A.HIGHLIGHT_COLOR, boy: A.HIGHLIGHT_THICKNESS } }
const ayarGonder = (id) => { for (const [k, t] of Object.entries(PARAM[id] || {})) gonder(t, ayar[id][k]) }
const modBekle = (mod) => new Promise((t) => { if (gorucu.annotationEditorMode === mod) return t(); eventBus.on('annotationeditormodechanged', t, { once: true }); gorucu.annotationEditorMode = { mode: mod } })

async function aracSec(id) {
  if (!belge || mesgul) return
  const mod = ARAC.find((x) => x[0] === id)[4]
  arac = id
  for (const [x] of ARAC) $('a-' + x).setAttribute('aria-pressed', String(x === id))
  secenekCiz()
  await modBekle(mod)
  ayarGonder(id)
  if (id === 'resim') $('resimSec').click()
  if (id === 'imza') imzaAl()
}
function secenekCiz() {
  const a = ayar[arac]
  if (!a) return $('secenek').replaceChildren(el('span', { className: 'ipucu' }, { sec: '', resim: 'Sürükleyerek taşı, köşesinden büyüt.', imza: 'Sürükleyerek taşı, köşesinden büyüt.' }[arac]))
  const degis = (k, v) => { a[k] = v; gonder(PARAM[arac][k], v); secenekCiz() }
  const renkler = arac === 'vurgu' ? VURGULAR.map((x) => x[1]) : RENK
  const [az, cok, ad] = { yazi: [6, 72, 'Yazı boyu'], ciz: [1, 24, 'Kalınlık'], vurgu: [8, 24, 'Kalınlık'] }[arac]
  const sayi = el('output', {}, String(a.boy))
  $('secenek').replaceChildren(...renkler.map((r) => { const b = el('button', { type: 'button', className: 'renk', title: 'Renk', 'aria-label': `Renk ${r}`, 'aria-pressed': String(a.renk === r), onclick: () => degis('renk', r) }); b.style.setProperty('--r', r); return b }),
    ...(arac === 'vurgu' ? [] : [el('input', { type: 'color', value: a.renk, title: 'Başka renk', 'aria-label': 'Başka renk', onchange: (e) => degis('renk', e.target.value) })]),
    el('input', { type: 'range', min: az, max: cok, value: a.boy, title: ad, 'aria-label': ad, oninput: (e) => { a.boy = Number(e.target.value); sayi.textContent = a.boy; gonder(PARAM[arac].boy, a.boy) } }), sayi)
}
// Seçilen öğenin rengi ve boyu üstteki seçeneklere yansır.
eventBus.on('annotationeditorparamschanged', (e) => {
  if (!yonetici?.hasSelection) return // araç değişince gelen kitaplık varsayılanları
  for (const [t, v] of e.details) for (const [id, p] of Object.entries(PARAM)) for (const k of ['renk', 'boy']) if (p[k] === t && v !== undefined && v !== null) ayar[id][k] = k === 'renk' ? String(v) : Math.round(v)
  if (ayar[arac] && !$('secenek').contains(document.activeElement)) secenekCiz()
})

const resimKoy = async (dosya, enCok = 0) => {
  await modBekle(T.STAMP)
  gonder(A.CREATE, { bitmapFile: dosya })
  // İmza sayfayı kaplamasın: genişliği sayfanın bir bölümüne indirilir.
  for (let i = 0; enCok && i < 40; i++) {
    await new Promise((t) => setTimeout(t, 50))
    const e = yonetici.firstSelectedEditor
    if (!e?.width || !e.div?.querySelector('canvas')) continue
    if (e.width > enCok) { const k = enCok / e.width; e.x += (e.width - enCok) / 2; e.y += e.height * (1 - k) / 2; e.width *= k; e.height *= k; e.setDims(); e.fixAndSetPosition() }
    break
  }
}
$('resimSec').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) resimKoy(f) }
$('resimSec').oncancel = () => aracSec('sec')

function pencere(...ic) { $('pencere').replaceChildren(...ic); $('pencere').showModal() }
function sifreSor(yanlis) {
  return new Promise((t) => {
    const g = el('input', { type: 'password', autofocus: true, 'aria-label': 'PDF şifresi' })
    const bit = (v) => { $('pencere').onclose = null; $('pencere').close(); t(v) }
    pencere(el('form', { onsubmit: (e) => { e.preventDefault(); bit(g.value) } }, el('h2', {}, 'Bu PDF şifreli'), el('p', {}, yanlis ? 'Şifre yanlış. Yeniden dene.' : 'Açmak için şifresini yaz.'), g,
      el('div', { className: 'alt' }, el('button', { type: 'button', className: 'ikincil', onclick: () => bit(null) }, 'Vazgeç'), el('button', { className: 'ana' }, 'Aç'))))
    $('pencere').onclose = () => t(null)
  })
}
function imzaAl() {
  const oran = devicePixelRatio * 2
  const c = el('canvas', { 'aria-label': 'İmza alanı' })
  const cizgiler = []
  const ciz = () => {
    const g = c.getContext('2d')
    g.clearRect(0, 0, c.width, c.height)
    g.lineWidth = 2.6 * oran; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = ayar.imzaRenk || '#14213D'
    for (const l of cizgiler) { g.beginPath(); l.forEach(([x, y], i) => { if (!i) g.moveTo(x, y); else { const [ox, oy] = l[i - 1]; g.quadraticCurveTo(ox, oy, (ox + x) / 2, (oy + y) / 2) } }); if (l.length === 1) g.lineTo(l[0][0] + 0.1, l[0][1]); g.stroke() }
    ekle.disabled = !cizgiler.length
  }
  const nokta = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * oran, (e.clientY - r.top) * oran] }
  c.onpointerdown = (e) => { c.setPointerCapture(e.pointerId); cizgiler.push([nokta(e)]); ciz() }
  c.onpointermove = (e) => { if (e.buttons) { for (const x of e.getCoalescedEvents()) cizgiler.at(-1)?.push(nokta(x)); ciz() } }
  const ekle = el('button', { type: 'button', className: 'ana', disabled: true, onclick: () => {
    const p = cizgiler.flat(), k = 6 * oran, x = Math.min(...p.map((n) => n[0])) - k, y = Math.min(...p.map((n) => n[1])) - k
    const w = Math.max(...p.map((n) => n[0])) + k - x, h = Math.max(...p.map((n) => n[1])) + k - y
    const y2 = el('canvas', { width: Math.ceil(w), height: Math.ceil(h) })
    y2.getContext('2d').drawImage(c, -x, -y)
    y2.toBlob((b) => { oldu = true; $('pencere').close(); resimKoy(new File([b], 'imza.png', { type: 'image/png' }), 0.3) })
  } }, 'Belgeye ekle')
  let oldu = false
  $('pencere').onclose = () => { if (!oldu) aracSec('sec') }
  pencere(el('h2', {}, 'İmzanı çiz'), el('p', {}, 'Fareyle, kalemle ya da dokunarak çizebilirsin. İmzan yalnızca bu belgeye eklenir, saklanmaz.'), c,
    el('div', { className: 'alt' }, el('button', { type: 'button', className: 'ikincil', onclick: () => { cizgiler.length = 0; ciz() } }, 'Temizle'), el('button', { type: 'button', className: 'ikincil', onclick: () => $('pencere').close() }, 'Vazgeç'), ekle))
  c.width = c.clientWidth * oran; c.height = c.clientHeight * oran
}

// ---------- Kaydetme ----------
let kutuphane
const pdfLib = () => (kutuphane ??= import('/pdf-lib/pdf-lib.esm.min.js'))
const yaziMotoru = () => window.fontkit || new Promise((t, h) => document.head.append(el('script', { src: '/fontkit/fontkit.umd.min.js', onload: () => t(window.fontkit), onerror: h })))
const belgeOku = async (b) => (await pdfLib()).PDFDocument.load(b, { updateMetadata: false })

async function baytlar() {
  yonetici?.commitOrRemove()
  yonetici?.currentLayer?.endDrawingSession?.(false)
  const b = await belge.saveDocument()
  return turkceYaz(b)
}
// pdf.js Helvetica ile yazamadığı harflerde (ğ, ş, ı, İ) yazının görünümünü boş bırakır, başka programlar o yazıyı göstermez.
// Eksik görünümler gömülü yazı tipiyle burada tamamlanır.
async function turkceYaz(b) {
  const yazilar = [...belge.annotationStorage].map(([, v]) => v?.serialize?.() ?? v).filter((v) => v?.annotationType === T.FREETEXT && v.value)
  if (!yazilar.some((v) => /[^\x20-\x7e\n\xa0-\xff]/.test(v.value))) return b
  const L = await pdfLib()
  const { PDFName: N, PDFArray, PDFDict, PDFString, PDFHexString, PDFNumber } = L
  let d
  try { d = await belgeOku(b) } catch { uyar('Bu PDF korumalı: ğ, ş, ı gibi harfler başka programlarda görünmeyebilir.'); return b }
  let font = null
  for (const sayfa of d.getPages()) {
    const l = sayfa.node.lookupMaybe(N.of('Annots'), PDFArray)
    for (let i = 0; i < (l?.size() || 0); i++) {
      const a = l.lookupMaybe(i, PDFDict)
      if (a?.lookup(N.of('Subtype')) !== N.of('FreeText') || a.has(N.of('AP'))) continue
      const metin = a.lookupMaybe(N.of('Contents'), PDFString, PDFHexString)?.decodeText()
      const da = /([\d.]+)\s+Tf\s*(.*)$/s.exec(a.lookupMaybe(N.of('DA'), PDFString, PDFHexString)?.decodeText() || '')
      if (!metin || !da) continue
      if (!font) { d.registerFontkit(await yaziMotoru()); font = await d.embedFont(await (await fetch('/yazitipi')).arrayBuffer(), { subset: true }) }
      const r = a.lookup(N.of('Rect'), PDFArray).asRectangle(), x1 = r.x, y1 = r.y, x2 = r.x + r.width, y2 = r.y + r.height
      const don = ((a.lookupMaybe(N.of('Rotate'), PDFNumber)?.asNumber() || 0) % 360 + 360) % 360
      const [w, h] = don % 180 ? [r.height, r.width] : [r.width, r.height]
      const satirlar = metin.split(/\r\n?|\n/), boy = Number(da[1])
      const k = Math.min(1, w / Math.max(...satirlar.map((s) => font.widthOfTextAtSize(s, boy)), 0.01), h / (1.35 * boy * satirlar.length))
      const [m, bas] = { 0: ['1 0 0 1', [x1, y2]], 90: ['0 1 -1 0', [y1, -x1]], 180: ['-1 0 0 -1', [-x2, -y1]], 270: ['0 -1 1 0', [-y2, x2]] }[don]
      const ic = ['q', `${m} 0 0 cm`, 'BT', da[2], `/F ${(boy * k).toFixed(3)} Tf`, `${bas[0].toFixed(3)} ${(bas[1] - boy).toFixed(3)} Td`]
      satirlar.forEach((s, j) => { if (j) ic.push(`0 ${(-1.35 * boy).toFixed(3)} Td`); ic.push(`${font.encodeText(s)} Tj`) })
      ic.push('ET', 'Q')
      const akis = d.context.stream(ic.join('\n'), { Type: 'XObject', Subtype: 'Form', FormType: 1, BBox: [x1, y1, x2, y2], Matrix: [1, 0, 0, 1, -x1, -y1], Resources: { Font: { F: font.ref } } })
      a.set(N.of('AP'), d.context.obj({ N: d.context.register(akis) }))
    }
  }
  return font ? d.save({ updateFieldAppearances: false }) : b
}
async function kaydet(farkli = false) {
  if (!belge || mesgul) return
  mesgul = true; dugmeler()
  try {
    const y = await kopru.sor('kaydet', { veri: await baytlar(), farkli })
    if (y?.ad) { bilgi.ad = y.ad; bilgi.web = false; document.title = y.ad; kirliYap(false); belge.annotationStorage.resetModified(); uyar(`${y.ad} kaydedildi.`) }
    else if (kirli) belge.annotationStorage.onSetModified = () => kirliYap(true)
    if (y?.hata) uyar(y.hata)
  } catch (e) { console.error(e); uyar('Belge kaydedilemedi.') } finally { mesgul = false; dugmeler() }
}

// ---------- Sayfa işlemleri ----------
async function sayfaIsi(is, sayfa) {
  if (!belge || mesgul) return
  mesgul = true; dugmeler()
  let sonuc = null
  try {
    const once = await baytlar()
    let d
    try { d = await belgeOku(once.slice()) } catch { return uyar('Bu PDF korumalı olduğu için sayfaları değiştirilemiyor.') }
    if (await is(d) === false) return
    gecmis.push(once); if (gecmis.length > 5) gecmis.shift()
    sonuc = await d.save({ updateFieldAppearances: false })
  } catch (e) { console.error(e); uyar('Bu işlem yapılamadı.') } finally { mesgul = false; dugmeler() }
  if (sonuc) { await ac(sonuc, sayfa, gorucu.currentScale); kirliYap(true) }
}
const dondur = (i) => sayfaIsi(async (d) => { const p = d.getPage(i); p.setRotation((await pdfLib()).degrees((p.getRotation().angle + 90) % 360)) }, i + 1)
const sil = (i) => sayfaIsi((d) => { if (d.getPageCount() < 2) { uyar('Belgede en az bir sayfa kalmalı.'); return false } d.removePage(i) }, i + 1)
const tasi = (i, j) => i !== j && sayfaIsi((d) => { const p = d.getPage(i); d.removePage(i); d.insertPage(j, p) }, j + 1)
const bosEkle = () => { const i = gorucu.currentPageNumber; sayfaIsi((d) => { d.insertPage(i, Object.values(d.getPage(i - 1).getSize())) }, i + 1) }
$('bosSayfa').onclick = bosEkle
$('pdfEkle').onclick = () => $('pdfSec').click()
$('pdfSec').onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = ''
  if (!f) return
  const b = await f.arrayBuffer(), i = gorucu.currentPageNumber
  sayfaIsi(async (d) => {
    let k
    try { k = await belgeOku(b) } catch { uyar('Eklenecek PDF açılamadı. Şifreli olabilir.'); return false }
    let n = i
    for (const p of await d.copyPages(k, k.getPageIndices())) d.insertPage(n++, p)
  }, i + 1)
}
async function geriAl() {
  if (mesgul) return
  if (durum.hasSomethingToUndo) return eventBus.dispatch('editingaction', { source: window, name: 'undo' })
  const b = gecmis.pop()
  if (b) { await ac(b, gorucu.currentPageNumber, gorucu.currentScale); kirliYap(true) }
}

// ---------- Küçük resimler ----------
let gozcu = null, tasinan = null
function kucukleriCiz() {
  gozcu?.disconnect()
  const b = belge
  gozcu = new IntersectionObserver((l) => { for (const x of l) if (x.isIntersecting) { gozcu.unobserve(x.target); kucukCiz(b, x.target) } }, { root: $('kucukListe'), rootMargin: '200px' })
  $('kucukListe').replaceChildren(...Array.from({ length: b.numPages }, (_, i) => {
    const git = () => { gorucu.currentPageNumber = i + 1 }
    const k = el('div', { className: 'kucuk', tabIndex: 0, role: 'button', 'aria-label': `Sayfa ${i + 1}`, draggable: true, onclick: git, onkeydown: (e) => { if (e.key === 'Enter' && e.target === k) git(); if (e.key === 'Delete' && e.target === k) sil(i) },
      ondragstart: () => { tasinan = i }, ondragover: (e) => { if (tasinan !== null) { e.preventDefault(); k.classList.add('ustunde') } }, ondragleave: () => k.classList.remove('ustunde'), ondragend: () => { tasinan = null },
      ondrop: (e) => { e.preventDefault(); k.classList.remove('ustunde'); const t = tasinan; tasinan = null; if (t !== null) tasi(t, t < i ? i - 1 : i) } },
    el('canvas'), el('span', {}, String(i + 1)))
    const is = (ad, baslik, f) => { const d = el('button', { type: 'button', className: 'dugme', title: baslik, 'aria-label': `${baslik}, sayfa ${i + 1}`, onclick: (e) => { e.stopPropagation(); f() } }, simge(ad)); return d }
    k.append(el('div', { className: 'isler' }, i > 0 && is('yukari', 'Yukarı taşı', () => tasi(i, i - 1)), i < b.numPages - 1 && is('asagi', 'Aşağı taşı', () => tasi(i, i + 1)), is('dondur', 'Sağa döndür', () => dondur(i)), is('cop', 'Sayfayı sil', () => sil(i))))
    k.sira = i
    gozcu.observe(k)
    return k
  }))
  kucukIsaret()
}
async function kucukCiz(b, k) {
  try {
    const p = await b.getPage(k.sira + 1), bir = p.getViewport({ scale: 1 })
    const v = p.getViewport({ scale: Math.min(118 / bir.width, 160 / bir.height) * devicePixelRatio })
    const c = k.querySelector('canvas')
    c.width = Math.round(v.width); c.height = Math.round(v.height); c.style.width = `${c.width / devicePixelRatio}px`
    await p.render({ canvas: c, viewport: v }).promise
  } catch {}
}
function kucukIsaret() {
  for (const k of $('kucukListe').children) { const a = k.sira + 1 === gorucu.currentPageNumber; if (a) { if (k.getAttribute('aria-current') !== 'true') k.scrollIntoView({ block: 'nearest' }); k.setAttribute('aria-current', 'true') } else k.removeAttribute('aria-current') }
}

// ---------- Yazdırma ----------
async function yazdir() {
  if (!belge || mesgul) return
  mesgul = true; dugmeler(); uyar('Yazdırmak için hazırlanıyor.')
  let d = null
  const adresler = []
  try {
    d = await pdfjsLib.getDocument({ data: await baytlar(), password: sifre, isEvalSupported: false, cMapUrl: '/pdfjs/cmaps/', cMapPacked: true, standardFontDataUrl: '/pdfjs/standard_fonts/', wasmUrl: '/pdfjs/wasm/', iccUrl: '/pdfjs/iccs/' }).promise
    for (let i = 1; i <= d.numPages; i++) {
      const p = await d.getPage(i), c = el('canvas'), v = p.getViewport({ scale: 150 / 72 })
      c.width = v.width; c.height = v.height
      await p.render({ canvas: c, viewport: v, intent: 'print' }).promise
      const u = URL.createObjectURL(await new Promise((t) => c.toBlob(t, 'image/jpeg', 0.92)))
      adresler.push(u)
      const r = el('img', { src: u, alt: '' })
      $('baski').append(r)
      await r.decode()
      c.width = c.height = 0
    }
    window.print()
  } catch (e) { console.error(e); uyar('Belge yazdırılamadı.') } finally { $('baski').replaceChildren(); adresler.forEach((u) => URL.revokeObjectURL(u)); d?.loadingTask.destroy(); mesgul = false; dugmeler(); secenekCiz() }
}

// ---------- Düğmeler ve kısayollar ----------
const yakinlas = (yon) => { if (yon === 0) gorucu.currentScaleValue = 'page-width'; else gorucu.currentScale = Math.min(5, Math.max(0.25, gorucu.currentScale * (yon > 0 ? 1.15 : 1 / 1.15))) }
$('kucult').onclick = () => yakinlas(-1); $('buyut').onclick = () => yakinlas(1); $('oran').onclick = () => yakinlas(0)
$('kaydet').onclick = () => kaydet(); $('farkli').onclick = () => kaydet(true); $('yazdir').onclick = yazdir
$('geriAl').onclick = geriAl; $('yinele').onclick = () => eventBus.dispatch('editingaction', { source: window, name: 'redo' })
$('sayfaAc').onclick = () => { $('kucukler').hidden = !$('kucukler').hidden }
if (innerWidth < 760) $('kucukler').hidden = true
addEventListener('keydown', (e) => {
  const yaziyor = e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || $('pencere').open
  if (e.key === 'Escape' && !$('pencere').open && arac !== 'sec' && !yaziyor && !yonetici?.hasSelection) return aracSec('sec')
  if ((e.ctrlKey && e.key.toLowerCase() === 'z' && !e.shiftKey) && !yaziyor && !durum.hasSomethingToUndo) { e.preventDefault(); return geriAl() }
  if (yaziyor || e.ctrlKey || e.altKey || e.metaKey) return
  const a = ARAC.find((x) => x[3] === e.key.toLocaleUpperCase('en'))
  if (a) { e.preventDefault(); aracSec(a[0]) }
})
$('viewerContainer').addEventListener('wheel', (e) => { if (e.ctrlKey) { e.preventDefault(); yakinlas(e.deltaY < 0 ? 1 : -1) } }, { passive: false })
kopru.dinle((ad, v) => {
  if (ad === 'kaydet') kaydet(); else if (ad === 'farkli') kaydet(true); else if (ad === 'yazdir') yazdir(); else if (ad === 'yakinlik') yakinlas(v)
  else if (ad === 'ara') { if (!v.metin) return eventBus.dispatch('findbarclose', { source: window }); eventBus.dispatch('find', { source: window, type: v.yeni ? '' : 'again', query: v.metin, caseSensitive: false, entireWord: false, highlightAll: true, findPrevious: !!v.geri, matchDiacritics: false }) }
})

not('Belge açılıyor.')
dugmeler()
try {
  const y = await fetch('/belge/' + bilgi.anahtar)
  if (!y.ok) throw new Error(y.status === 413 ? 'Bu PDF düzenlemek için çok büyük.' : 'Dosya bulunamadı. Taşınmış ya da silinmiş olabilir.')
  await ac(new Uint8Array(await y.arrayBuffer()))
  not('')
} catch (e) {
  console.error(e)
  if (e.name !== 'AbortException' && !/Şifre|şifre/.test($('bilgi').textContent)) not(e.name === 'InvalidPDFException' ? 'Bu dosya bozuk ya da PDF değil.' : e.name === 'Error' ? e.message : 'Belge açılamadı.')
}
window.pdfDurum = { gorucu, eventBus, aracSec, kaydet, baytlar, belge: () => belge, yonetici: () => yonetici, dondur, sil, tasi, bosEkle, geriAl, resimKoy, kirli: () => kirli }
