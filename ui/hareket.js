'use strict'
// Fare hareketleri: çizim simgeleri, öğretici tahta ve kendi hareketini ekleme.
IKON.hareket = 'M5 6v8a4 4 0 0 0 4 4h10M15 14l4 4-4 4'
const HRK = { mod: 'dene', adim: 0, yol: '', is: '', site: '' }
const HYON = { L: [-1, 0], R: [1, 0], U: [0, -1], D: [0, 1] }, HSOZ = { L: 'sola', R: 'sağa', U: 'yukarı', D: 'aşağı' }
const hareketSoz = (yol) => { const m = [...yol].map((y) => HSOZ[y]).join(', sonra '); return m.charAt(0).toLocaleUpperCase('tr') + m.slice(1) }
// Çizimin simgesi. Aynı çizginin üstünden dönen hareketlerde dönüş yana kaydırılır, yoksa görünmez.
function hareketCizim(yol, boy = 34, canli = false) {
  let x = 0, y = 0, once = null
  const n = [[0, 0]]
  for (const c of yol) {
    const [dx, dy] = HYON[c]
    if (once && once[0] === -dx && once[1] === -dy) { x += Math.abs(dy) * 0.42; y += Math.abs(dx) * 0.42; n.push([x, y]) }
    x += dx; y += dy; n.push([x, y]); once = [dx, dy]
  }
  const X = n.map((p) => p[0]), Y = n.map((p) => p[1]), x0 = Math.min(...X), y0 = Math.min(...Y), g = Math.max(...X) - x0, h = Math.max(...Y) - y0
  const pay = boy * 0.2, k = (boy - 2 * pay) / Math.max(g, h, 1), P2 = n.map(([a, b]) => [(a - x0) * k + (boy - g * k) / 2, (b - y0) * k + (boy - h * k) / 2])
  const s = svgEl('svg', { viewBox: `0 0 ${boy} ${boy}`, width: boy, height: boy, class: 'hrkCizim' + (canli ? ' canli' : ''), 'aria-hidden': 'true' }), [ux, uy] = P2.at(-1), [dx, dy] = once || [1, 0], o = Math.max(4, boy * 0.12)
  s.style.width = s.style.height = boy + 'px'
  s.append(svgEl('polyline', { points: P2.map((p) => p.join()).join(' '), pathLength: 1, class: 'yol' }), svgEl('polyline', { points: [[ux - dx * o - dy * o, uy - dy * o - dx * o], [ux, uy], [ux - dx * o + dy * o, uy - dy * o + dx * o]].map((p) => p.join()).join(' '), class: 'uc' }), svgEl('circle', { cx: P2[0][0], cy: P2[0][1], r: Math.max(2.4, boy * 0.045), class: 'bas' }))
  return s
}
const hareketAdi = (yol) => D.hareketler.find((x) => x.yol === yol)
const hrkCiz = () => { panelAnahtar = ''; panelCiz() }
const hrkGec = (oz) => { Object.assign(HRK, { mod: 'dene', yol: '', is: '', site: '' }, oz); hrkCiz() }
function hareketDuzenle(yol, is = '') { hrkGec({ mod: 'ekle', yol, is: is.startsWith('site:') ? 'site' : is, site: is.startsWith('site:') ? is.slice(5) : '' }) }

function hareketTahta() {
  const iz = svgEl('polyline', { class: 'iz' }), tuval = svgEl('svg', { class: 'hrkIz' }), b = el('b', {}), k = el('small', {}), arka = el('div', { className: 'hrkOrnek' })
  const t = el('div', { className: 'hrkTahta' }, arka, el('div', { className: 'hrkYazi' }, b, k))
  tuval.append(iz); t.append(tuval)
  const hedef = HRK.mod === 'ogren' && D.hareketler[HRK.adim]
  const yaz = (m, alt = '') => { b.textContent = m; k.textContent = alt }
  const bastan = () => {
    if (hedef) { arka.replaceChildren(hareketCizim(hedef.yol, 104, true)); yaz(hedef.ad, hareketSoz(hedef.yol)) }
    else if (HRK.mod === 'ekle') yaz(HRK.yol ? '' : 'Hareketini buraya çiz', HRK.yol ? '' : 'Fareyi basılı tut, çiz, bırak')
    else yaz('Buraya çizerek dene', 'Fareyi basılı tut, çiz, bırak')
    if (HRK.mod === 'ekle' && HRK.yol) arka.replaceChildren(hareketCizim(HRK.yol, 104))
  }
  let c = null
  t.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation() })
  t.addEventListener('pointerdown', (e) => {
    if (t.classList.contains('oldu')) return
    e.preventDefault(); t.setPointerCapture(e.pointerId); window.kayanOlay?.(true)
    const r = t.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top
    c = { r, x, y, yol: '', n: [[x, y]] }; t.classList.add('ciziyor'); t.classList.remove('olmadi'); iz.setAttribute('points', '')
  })
  t.addEventListener('pointermove', (e) => {
    if (!c) return
    const x = e.clientX - c.r.left, y = e.clientY - c.r.top, dx = x - c.x, dy = y - c.y
    c.n.push([x, y]); iz.setAttribute('points', c.n.map((p) => p.join()).join(' '))
    if (Math.hypot(dx, dy) < 24) return
    const yon = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : (dy > 0 ? 'D' : 'U')
    c.x = x; c.y = y
    if (c.yol.endsWith(yon) || c.yol.length > 5) return
    c.yol += yon
    yaz(HRK.mod === 'ekle' ? hareketSoz(c.yol) : hareketAdi(c.yol)?.ad || 'Boşta', HRK.mod === 'ekle' ? '' : hareketSoz(c.yol))
  })
  const bitir = () => {
    if (!c) return
    const yol = c.yol
    c = null; t.classList.remove('ciziyor'); window.kayanOlay?.(false)
    if (!yol) { iz.setAttribute('points', ''); return bastan() }
    if (HRK.mod === 'ekle') return hareketDuzenle(yol, hareketAdi(yol)?.is || HRK.is)
    if (!hedef) { const v = hareketAdi(yol); return v ? yaz(v.ad, `${hareketSoz(yol)}. Açık bir sayfada sağ tuşla çizince çalışır.`) : hareketDuzenle(yol) }
    if (yol !== hedef.yol) { t.classList.add('olmadi'); iz.setAttribute('points', ''); return yaz('Olmadı, bir daha', hareketSoz(hedef.yol)) }
    t.classList.add('oldu'); yaz('Oldu', hedef.ad)
    const adim = HRK.adim
    setTimeout(() => { if (t.isConnected && HRK.mod === 'ogren' && HRK.adim === adim) hrkGec(adim + 1 < D.hareketler.length ? { mod: 'ogren', adim: adim + 1 } : { mod: 'bitti' }) }, 750)
  }
  t.addEventListener('pointerup', bitir); t.addEventListener('pointercancel', bitir)
  bastan()
  return t
}
function hareketForm() {
  const v = hareketAdi(HRK.yol), site = el('input', { type: 'text', placeholder: 'youtube.com', 'aria-label': 'Açılacak site', value: HRK.site, hidden: HRK.is !== 'site', oninput: () => { HRK.site = site.value } })
  const kaydet = isDugme('Kaydet', () => {
    if (!HRK.is || (HRK.is === 'site' && !HRK.site.trim())) { (HRK.is === 'site' ? site : isler).animate([{ transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, {}], 160); return }
    P.yap('hareketKaydet', { yol: HRK.yol, is: HRK.is === 'site' ? 'site:' + HRK.site.trim() : HRK.is }); hrkGec({})
  }, 'ana')
  const isler = el('div', { className: 'hrkIsler', role: 'radiogroup', 'aria-label': 'Ne yapsın' }, ...[['site', 'Bir site aç'], ...D.hareketIsler].map(([id, ad]) => el('button', { type: 'button', role: 'radio', ariaChecked: String(HRK.is === id), onclick: (e) => { HRK.is = id; for (const x of isler.children) x.ariaChecked = String(x === e.currentTarget); site.hidden = id !== 'site' } }, ad)))
  return el('div', { className: 'kartForm hrkForm' }, el('strong', {}, hareketSoz(HRK.yol)), el('small', { className: 'aciklama' }, v ? `Bu çizim şimdi “${v.ad}” için kullanılıyor. Kaydedersen değişir.` : 'Bu çizince ne olsun?'), isler, site, el('div', { className: 'panelUst', style: 'padding:0' }, kaydet, isDugme('Vazgeç', () => hrkGec({}))))
}
function hareketIcerigi(h) {
  const l = D.hareketler, ogren = HRK.mod === 'ogren', ekle = HRK.mod === 'ekle'
  if (ogren && HRK.adim >= l.length) HRK.mod = 'dene'
  return [
    el('p', { className: 'bos hrkGiris' }, HRK.mod === 'bitti' ? 'Hepsini öğrendin. Artık açık bir sayfada sağ tuşla çizebilirsin.' : ogren ? `${HRK.adim + 1} / ${l.length}. Çizginin gösterdiği gibi çiz.` : ekle ? (HRK.yol ? 'Beğenmediysen üstüne yeniden çiz.' : 'Önce hareketi çiz, sonra ne yapacağını seç.') : 'Sayfada sağ tuşu basılı tut, çiz ve bırak.'),
    hareketTahta(),
    ekle && HRK.yol ? hareketForm() : el('div', { className: 'panelUst hrkDug' }, ...(ogren ? [isDugme('Geç', () => hrkGec(HRK.adim + 1 < l.length ? { mod: 'ogren', adim: HRK.adim + 1 } : {})), isDugme('Bitir', () => hrkGec({}))] : ekle ? [isDugme('Vazgeç', () => hrkGec({}))] : [l.length > 0 && isDugme(HRK.mod === 'bitti' ? 'Baştan öğret' : 'Bana öğret', () => hrkGec({ mod: 'ogren', adim: 0 }), 'ana'), isDugme('Kendi hareketini ekle', () => hrkGec({ mod: 'ekle' }))].filter(Boolean))),
    anahtarli('hareketler', 'Fare hareketleri açık'),
    h('Hareketlerin'),
    ...l.map((x) => { const r = satir(x.ad, hareketSoz(x.yol), () => hareketDuzenle(x.yol, x.is), hareketCizim(x.yol), dugme('kalem', 'Değiştir', () => hareketDuzenle(x.yol, x.is)), dugme('cop', 'Kaldır', () => P.yap('hareketSil', x.yol))); r.classList.add('hrkSatir'); return r }),
    ...(l.length ? [] : [bos('Hiç hareket kalmadı. Yukarıdan yenisini ekle.')]),
    Object.keys(D.ayarlar.hareketEk || {}).length > 0 && el('div', { style: 'padding:8px' }, isDugme('İlk haline döndür', () => P.yap('hareketSifirla')))
  ].filter(Boolean)
}
