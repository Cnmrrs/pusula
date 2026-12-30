'use strict'
// Yardımcı: camdan sohbet kutusu. İstekleri ana süreçteki zekâya yollar, attığı adımları ve cevabını gösterir.
// Öteki kutulardan ayrı durur: sekme değişse de, sayfaya tıklansa da kapanmaz.
IKON.yolla = 'M12 19V5.500M6.500 11L12 5.500l5.500 5.500'
let zkV = { kurulu: true, calisiyor: false, durum: '', m: [] }
const zkIc = el('div', { className: 'zkIc', 'aria-live': 'polite' }), zkAkis = el('div', { className: 'zkAkis' }, zkIc)
const zkYaz = el('textarea', { rows: 1, placeholder: 'Ne yapayım?', 'aria-label': 'Yardımcıya yaz', spellcheck: false })
const zkGonder = el('button', { type: 'button', className: 'cd ana', onclick: () => (zkV.calisiyor ? P.yap('zekaDur') : zkYolla()) })
const zkYeni = dugme('arti', 'Yeni konuşma', () => P.yap('zekaTemizle'), 'cd')
const zkKutu = el('div', { className: 'zk' },
  el('div', { className: 'zkUst' }, ikon('yardimci'), el('b', {}, 'Yardımcı'), zkYeni, dugme('kapat', 'Kapat', () => zekaKapat(), 'cd')),
  zkAkis, el('div', { className: 'zkAlt' }, zkYaz, zkGonder))
const ORNEK = [['Bu sayfayı özetle', true], ['Yarın Ankara’da hava nasıl olacak?'], ['YouTube’da sakin müzik aç']]
// Kalın yazı ve madde işaretleri dışında biçim yok. Her şey düz yazı olarak eklenir, sayfadan gelen kod çalışamaz.
function zkMetin(m) {
  return m.trim().split(/\n+/).map((s) => {
    const md = /^\s*(?:[-*•]|\d+[.)])\s+/.exec(s), g = s.replace(/^\s*#+\s*/, '').slice(md ? md[0].length : 0)
    return el('p', { className: md ? 'md' : '' }, md && el('i', {}, /\d/.test(md[0]) ? md[0].trim() : '•'), el('span', {}, ...g.split(/\*\*(.+?)\*\*/).map((x, i) => (i % 2 ? el('b', {}, x) : x.replace(/[*_`]{1,2}(\S.*?\S|\S)[*_`]{1,2}/g, '$1'))).filter(Boolean)))
  })
}
function zkCiz() {
  const s = aktif(), l = [], dipte = zkAkis.scrollHeight - zkAkis.scrollTop - zkAkis.clientHeight < 40
  if (!zkV.m.length) l.push(el('p', { className: 'zkBos' }, zkV.kurulu ? 'Söyle, tarayıcıda senin yerine yapayım. Bu bilgisayarda çalışırım, yazdıkların ve sayfaların dışarı gitmez.' : 'Yardımcı, tarayıcıda senin yerine arar, okur ve tıklar. Bu bilgisayarda çalışır, yazdıkların dışarı gitmez. Kullanmak için bir kez 2,8 GB indirmen gerekir.'),
    !zkV.kurulu && (zkV.iniyor == null ? el('div', { className: 'zkOrnek' }, el('button', { type: 'button', className: 'ikincil', onclick: () => P.yap('zekaIndir') }, 'İndir')) : el('div', { className: 'zkIndir' }, el('progress', { max: 100, value: zkV.iniyor * 100, 'aria-label': 'İndirme' }), el('span', {}, `%${Math.floor(zkV.iniyor * 100)}`), el('button', { type: 'button', className: 'ikincil', onclick: () => P.yap('zekaIndirDur') }, 'Duraklat'))),
    zkV.kurulu && el('div', { className: 'zkOrnek' }, ...ORNEK.filter(([, sayfa]) => !sayfa || s?.url).map(([m]) => el('button', { type: 'button', className: 'ikincil', onclick: () => zkYolla(m) }, m))))
  let grup = null
  for (const x of zkV.m) {
    if (x.kim === 'adim') { if (!grup) l.push(grup = el('ul', { className: 'zkAdim' })); grup.append(el('li', {}, x.metin)); continue }
    grup = null
    l.push(el('div', { className: x.kim === 'sen' ? 'zkSen' : 'zkO' }, ...(x.kim === 'sen' ? [x.metin] : zkMetin(x.metin))))
  }
  if (zkV.calisiyor) l.push(el('div', { className: 'zkDurum' }, el('i'), zkV.durum || 'Düşünüyor'))
  zkIc.replaceChildren(...l.filter(Boolean))
  const c = zkV.calisiyor
  if (zkGonder.dataset.c !== String(c)) { zkGonder.dataset.c = c; zkGonder.replaceChildren(ikon(c ? 'kare' : 'yolla')); zkGonder.title = zkGonder.ariaLabel = c ? 'Durdur' : 'Gönder (Enter)' }
  zkGonder.classList.toggle('dur', c); zkYaz.disabled = zkGonder.disabled = !zkV.kurulu; zkYeni.disabled = c || !zkV.m.length
  if (dipte || zkV.m.at(-1)?.kim === 'sen') requestAnimationFrame(() => { zkAkis.scrollTop = 1e6 })
}
function zkYolla(m = zkYaz.value) {
  if (!m.trim() || zkV.calisiyor) return
  zkYaz.value = ''; zkBoy(); P.yap('zekaSor', m)
}
const zkBoy = () => { zkYaz.style.height = '0'; zkYaz.style.height = Math.min(110, Math.max(42, zkYaz.scrollHeight)) + 'px'; uygula() }
zkYaz.addEventListener('input', () => zkBoy())
zkYaz.addEventListener('pointerdown', () => P.yap('camOdak', true))
zkKutu.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey && e.target === zkYaz) { e.preventDefault(); zkYolla() }
})
new ResizeObserver(() => uygula()).observe(zkIc)
function zekaAc() {
  if (perde) return
  if (st.mod) kapa()
  if (panel) panelAc(null)
  st.zk = true; P.yap('zekaHazirla'); zkCiz(); uygula(); P.yap('camOdak', true)
  setTimeout(() => { zkYaz.focus(); zkAkis.scrollTop = 1e6 }, 60)
}
function zekaKapat() { if (!st.zk) return; st.zk = false; P.yap('camOdak', false); uygula() }
function zekaDamla() {
  const w = 384, h = sinir((zkIc.offsetHeight || 170) + 58 + (zkYaz.offsetHeight || 42) + 30, 190, Math.min(560, H - 130)), sag = st.x1 || W
  return { id: 'zk', x: Math.max(w / 2 + 14, sag - w / 2 - 18), y: H - h / 2 - 18, w, h, r: 26, anahtar: 'zk', ic: () => zkKutu }
}
