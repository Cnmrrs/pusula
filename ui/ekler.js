'use strict'
// Odak modu, karekod, ekran kaydı, fiyat takibi, sesle yazma ve canlı altyazının camdaki parçaları.
const sureYaz = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)), i = (n) => String(n).padStart(2, '0'); return s >= 3600 ? `${Math.floor(s / 3600)}:${i(Math.floor(s / 60) % 60)}:${i(s % 60)}` : `${Math.floor(s / 60)}:${i(s % 60)}` }
// Kalan süre dakika olarak durur, her saniye değişip göz yormaz. Son dakikada saniye sayılır.
const kalanYaz = (ms) => (ms > 60000 ? `${Math.ceil(ms / 60000)} dk` : `${Math.max(0, Math.ceil(ms / 1000))} sn`)
KUTU.add('odak').add('karekod')

// ---------- Odak modu ----------
const ODAK_SURE = [15, 25, 45, 60]
let odakDk = 25
const siteCipi = (k) => el('button', { type: 'button', className: 'ikincil cip', title: `${k} listeden çıkar`, onclick: () => P.yap('odakSite', { site: k, ekle: false }) }, el('span', { className: 'simge' }, siteSimge(k, D.ikonlar[k], k)), k, ikon('kapat'))
TUR.odak = [348, () => {
  const o = D.odak, g = el('input', { type: 'text', placeholder: 'Site ekle: ornek.com', 'aria-label': 'Engellenecek site', spellcheck: false })
  return [o ? kart(el('h3', {}, 'Odaktasın'), el('b', { className: 'odakBuyuk', 'data-odak': '1' }, kalanYaz(o.bitis - Date.now())), el('p', { className: 'aciklama' }, 'Aşağıdaki siteler süre bitince açılır. Açık sayfaları kaldıkları yerde bekler.'), alt2(isD('Bitir', () => P.yap('odakBitir')), isD('5 dakika ekle', () => P.yap('odakBasla', Math.min(240, Math.ceil((o.bitis - Date.now()) / 60000) + 5)))))
    : kart(el('h3', {}, 'Ne kadar çalışacaksın?'), dilim(ODAK_SURE.map((d) => [d, `${d} dk`]), odakDk, (d) => { odakDk = Number(d) }, 'Süre'), el('p', { className: 'aciklama' }, 'Bu sürede aşağıdaki siteler açılmaz. Eğlence uygulamalarına dokunulmaz.'), alt2(isD('Başla', () => { kapa(); P.yap('odakBasla', odakDk) }, 'ana'))),
  el('div', { className: 'cipler' }, ...D.odakSite.map(siteCipi)),
  el('form', { className: 'odakEkle', onsubmit: (e) => { e.preventDefault(); if (g.value.trim()) P.yap('odakSite', { site: g.value, ekle: true }); g.value = '' } }, g, el('button', { className: 'ikincil' }, 'Ekle'))]
}]
TUR.odakBitti = [340, ({ dk }) => el('div', { className: 'soru', role: 'status' },
  el('div', { className: 'soruBas' }, el('span', { className: 'soruIm' }, ikon('odak')), el('div', {}, el('h3', {}, `${dk} dakika bitti`), el('p', {}, 'Siteler yeniden açıldı. Biraz dinlen.'))),
  el('div', { className: 'soruAlt' }, isD('5 dakika daha', () => kartCevap('odak', { dk: 5 })), isD('Tamam', () => kartCevap('odak', null), 'ana')))]

// ---------- Telefona gönder ----------
TUR.karekod = [292, () => {
  const s = aktif(), m = s.url && window.karekod(s.url)
  if (!m) return [kart(el('h3', {}, 'Telefona gönder'), el('p', { className: 'aciklama' }, s.url ? 'Bu sayfanın adresi karekoda sığmayacak kadar uzun.' : 'Önce göndereceğin sayfayı aç.'))]
  const n = m.length, B = Math.max(4, Math.floor(480 / (n + 8))), c = el('canvas', { width: B * (n + 8), height: B * (n + 8), className: 'karekod', role: 'img', 'aria-label': 'Sayfanın karekodu' }), x = c.getContext('2d'), v = (i, j) => m[i]?.[j] === 1
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#10181d'
  // Komşusu olmayan köşeler yuvarlanır: kareler damla gibi birleşir, okunurluk bozulmaz.
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (v(i, j)) { const u = v(i - 1, j), a = v(i + 1, j), l = v(i, j - 1), r = v(i, j + 1), k = B * 0.42; x.beginPath(); x.roundRect((j + 4) * B, (i + 4) * B, B + (r ? 0.5 : 0), B + (a ? 0.5 : 0), [u || l ? 0 : k, u || r ? 0 : k, a || r ? 0 : k, a || l ? 0 : k]); x.fill() }
  return [kart(el('h3', {}, 'Telefona gönder'), c, el('p', { className: 'aciklama' }, 'Telefonun kamerasını buna tut, sayfa orada açılsın.'), el('p', { className: 'aciklama tekSatir' }, site(s.url)))]
}]

// ---------- Ekran kaydı ----------
TUR.kayitBitti = [360, ({ ad, mb, sn, yarim }) => [kart(el('h3', {}, yarim ? 'Kayıt yarıda kaldı' : 'Kayıt hazır'), el('p', { className: 'aciklama' }, `${sureYaz(sn * 1000)}, ${mb < 10 ? mb.toFixed(1).replace('.', ',') : Math.round(mb)} MB. Videolar klasöründeki Pusula'ya kaydedildi:`), el('p', { className: 'aciklama tekSatir', title: ad }, ad),
  alt2(isD('Klasörde göster', () => { kapat(); P.yap('kayitGoster') }), isD('Aç', () => { kapat(); P.yap('kayitAc') }, 'ana')))]]

// ---------- Fiyat takibi ----------
TUR.fiyatDustu = [372, ({ ad, once, simdi, enAz }) => el('div', { className: 'soru', role: 'status' },
  el('div', { className: 'soruBas' }, el('span', { className: 'soruIm' }, ikon('etiket')), el('div', {}, el('h3', {}, `Fiyat düştü: ${simdi}`), el('p', {}, `${ad}. Önce ${once} idi.${enAz ? ' Takip ettiğinden beri en düşük fiyat.' : ''}`))),
  el('div', { className: 'soruAlt' }, isD('Tamam', () => kartCevap('fiyat', null)), isD('Ürünü aç', () => kartCevap('fiyat', { ac: true }), 'ana')))]
TUR.sizinti = [380, ({ adet, siteler }) => el('div', { className: 'soru', role: 'alertdialog', 'aria-label': 'Sızan şifre' },
  el('div', { className: 'soruBas' }, el('span', { className: 'soruIm' }, ikon('kalkan')), el('div', {}, el('h3', {}, adet > 1 ? `${adet} şifren sızmış` : 'Bir şifren sızmış'), el('p', {}, `${siteler.join(', ')}${adet > siteler.length ? ' ve başkaları' : ''}. Bu şifreler bilinen sızıntı listelerinde var. O sitelerde şifreni değiştir.`))),
  el('div', { className: 'soruAlt' }, isD('Sonra', () => kartCevap('sizinti', null)), isD('Göster', () => kartCevap('sizinti', { ac: true }), 'ana')))]

// ---------- Sol üstteki küçük damlalar ve altyazı ----------
let ssV = { kurulu: true, iniyor: null, mikrofon: null, altyazi: null }
const kydSure = el('b', {}, '0:00'), odkSure = el('b', { 'data-odak': '1' }, '')
const kydIc = el('div', { className: 'cubukC ekD' }, el('i', { className: 'kayitNokta' }), kydSure, dug('kare', 'Kaydı bitir', () => P.yap('kayitDur')))
const odkIc = el('button', { type: 'button', className: 'ekD ekOdak', title: 'Odak modu', onclick: () => ac('odak', { capa: 'pencere' }) }, ikon('odak'), odkSure)
const altYaz = el('p', {}), altIc = el('div', { className: 'altyazi', role: 'status' }, altYaz, dug('kapat', 'Altyazıyı kapat', () => P.yap('altyazi')))
function ekDamlalar() {
  if (perde) return []
  const l = []
  let x = ay('duzen') === 'mercek' ? 74 : 14
  const koy = (id, w, ic) => { l.push({ id, x: x + w / 2, y: 23 + (cubukVar() ? 44 : 0), w, h: 36, r: 18, anahtar: id, ic: () => ic }); x += w + 10 }
  if (D.kayit) koy('kyd', 122, kydIc)
  if (D.odak) koy('odk', 96, odkIc)
  if (ssV.altyazi) {
    const metin = ssV.altyazi.l.join('\n') || (ssV.altyazi.hazir ? 'Dinliyor' : 'Altyazı hazırlanıyor'), sag = panelVar() ? panelSol() - 8 : st.x1 || W, en = Math.max(260, Math.min(720, sag - (st.x0 || 0) - 60))
    if (altYaz.textContent !== metin) altYaz.textContent = metin
    altYaz.classList.toggle('bekler', !ssV.altyazi.l.length)
    altYaz.style.maxWidth = en - 76 + 'px'
    if (altIc.parentElement !== document.body && !altIc.isConnected) document.body.append(altIc)
    const w = Math.min(en, altYaz.offsetWidth + 78), h = Math.max(48, altYaz.offsetHeight + 22), alttaDamla = ay('duzen') === 'damla' && st.my * H > H - 150
    l.push({ id: 'yzi', x: ((st.x0 || 0) + sag) / 2, y: H - h / 2 - (alttaDamla ? 104 : 30), w, h, r: 22, anahtar: 'yzi', ic: () => altIc })
  }
  return l
}
function ekSure() {
  if (D?.kayit) kydSure.textContent = sureYaz(Date.now() - D.kayit.bas)
  if (D?.odak) for (const e of [odkSure, ...document.querySelectorAll('#kutu [data-odak]')]) e.textContent = kalanYaz(D.odak.bitis - Date.now())
}
setInterval(ekSure, 1000)
let ekAnahtar = ''
P.dinle('durum', () => {
  ekSure()
  const a = JSON.stringify([D.odak, D.odakSite])
  if (a !== ekAnahtar) { ekAnahtar = a; if (acik?.tur === 'odak') { ciz(); uygula() } }
})

// ---------- Sesle yazma ----------
const zkMik = el('button', { type: 'button', className: 'cd mik', onclick: () => P.yap('mikrofon') })
zkGonder.before(zkMik)
let mikHal = '', mikZ = null
function mikCiz() {
  const m = ssV.mikrofon, y = ssV.iniyor != null ? `%${Math.floor(ssV.iniyor * 100)}` : ''
  const ad = y ? 'Konuşma dosyaları iniyor' : { aciliyor: 'Mikrofon açılıyor', dinliyor: 'Dinliyorum. Bitirmek için bas', yaziyor: 'Yazıya çevriliyor' }[m] || 'Konuşarak yaz'
  if (mikHal === m + y && zkMik.childNodes.length) return
  mikHal = m + y
  zkMik.replaceChildren(y ? el('small', {}, y) : m === 'aciliyor' || m === 'yaziyor' ? el('span', { className: 'yuk' }) : ikon('mikrofon'))
  zkMik.title = zkMik.ariaLabel = ad
  zkMik.classList.toggle('dinler', m === 'dinliyor')
  zkYaz.placeholder = { aciliyor: 'Mikrofon açılıyor', dinliyor: 'Dinliyorum', yaziyor: 'Yazıya çevriliyor' }[m] || 'Ne yapayım?'
  if (m !== 'dinliyor') zkMik.style.removeProperty('--ses')
}
OLAYLAR.ses = (v) => {
  if ('duzey' in v) { zkMik.style.setProperty('--ses', v.duzey.toFixed(2)); return }
  if (v.yazi) { zkYaz.value = [zkYaz.value.trim(), v.yazi].filter(Boolean).join(' '); zkBoy(); if (st.zk) { P.yap('camOdak', true); zkYaz.focus(); zkYaz.setSelectionRange(1e6, 1e6) } return }
  ssV = v; mikCiz(); uygula()
}
mikCiz()

// ---------- Güne ve havaya göre cam ----------
// Açıkken cam gündüz açık, gece koyu tona yaslanır. Yazı okunmayacaksa yine sayfaya uyar.
const YAGMUR = (k) => (k >= 51 && k <= 67) || (k >= 80 && k <= 82) || k >= 95
let gunHava = null, gunZ = 0
function gunBak() {
  if (!D || !ay('camGun') || !D.hava) { gunHava = null; return }
  if (Date.now() - gunZ < 20 * 60000) return
  gunZ = Date.now()
  P.sor('hava').then((v) => { gunHava = v && !v.hata ? { kod: v.kod, gunduz: v.gunduz, ad: v.ad } : null; uyan() }, () => {})
}
const gunSaat = () => { const n = new Date(); return n.getHours() + n.getMinutes() / 60 }
// Işık eşiği: gündüz cam daha kolay aydınlanır, gece daha kolay koyulaşır.
function gunEsik() { if (!ay('camGun')) return 0; const s = gunSaat(), g = gunHava ? gunHava.gunduz : s >= 7 && s < 19; return g ? -0.36 : 0.3 }
function gunRengi() {
  if (!ay('camGun')) return null
  const s = gunSaat()
  return s >= 5 && s < 9 ? [1, 0.82, 0.52, 0.16] : s >= 17 && s < 20 ? [1, 0.55, 0.32, 0.17] : s >= 20 || s < 5 ? [0.16, 0.26, 0.62, 0.2] : null
}
const yagmurlu = () => !!gunHava && YAGMUR(gunHava.kod) && ay('camGun') && !azMi() && ay('cam') === 'tam'
P.dinle('durum', () => { if (gunHava && gunHava.ad !== D.hava) { gunHava = null; gunZ = 0 } gunBak() })
setInterval(gunBak, 60000)
// Yağmur saniyede 15 kare akar, pencere görünmüyorken durur.
setInterval(() => { if (D && !document.hidden && yagmurlu() && !calis) cizim() }, 66)
P.yap('sesHazir')
