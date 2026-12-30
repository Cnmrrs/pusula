'use strict'
ikonlari(document)
let D = null
let panel = null
let oran = 0.5
let eglenceAcik = false
const aktif = () => D.sekmeler.find((s) => s.id === D.aktif)
const sekmeAdi = (s) => s.baslik || site(s.url) || (s.gizli ? 'Gizli sekme' : 'Yeni sekme')
const alanSekmeleri = () => D.sekmeler.filter((s) => s.alan === D.alan)
// Sayfaların üstünde açılan pencere. Konumu düğmenin altıdır.
function katmanAc(tur, dugmeEl, veri = {}, sagda = false) {
  const r = dugmeEl.getBoundingClientRect()
  P.yap('katman', { tur, x: Math.round(sagda ? r.right : r.left), y: Math.round(r.bottom + 4), sagda, veri, odak: true })
}

// ---------- Sağ panel ----------
function cubuguCiz() {
  const s = aktif()
  renkUygula(D.alanlar.find((x) => x.id === D.alan).renk)
  document.querySelectorAll('#rayAlt [data-panel]').forEach((b) => { b.classList.toggle('acik', b.dataset.panel === (eglenceAcik ? 'eglence' : panel)) })
  document.querySelector('[data-panel=indirilenler]').classList.toggle('isaret', D.indirmeler.some((i) => i.durum === 'suruyor'))
  document.querySelector('[data-panel=notlar]').classList.toggle('isaret', !!s.url && D.notluUrl.includes(s.url))
  $('eklentiler').hidden = !D.eklentiler.length || s.gizli
}
let cubukAnahtar = ''
// Çubuğun kendisi camda çizilir, burada yalnızca yeri ayrılır.
function yerImiCubugu() {
  const goster = D.ayarlar.cubuk && D.yerImleri.length > 0
  const anahtar = String(goster)
  if (anahtar === cubukAnahtar) return
  cubukAnahtar = anahtar
  $('cubuk').hidden = !goster
}

// ---------- Sayfa alanı ----------
let adresBekliyor = false
const bolmeler = new Map()
const bolmeIcerigi = (s) => (s.odakta ? 'odak' + D.odak?.bitis : s.hata ? 'hata:' + s.hata : s.url ? 'sayfa' : 'baslangic:' + JSON.stringify([D.hizli, D.hizli.map((h) => (D.ikonlar[site(h.url)] || '').length)]))
function sayfalariCiz() {
  for (const id of bolmeler.keys()) if (!D.sekmeler.some((s) => s.id === id)) bolmeler.delete(id)
  const sirali = D.gorunenler.map((id) => {
    const s = D.sekmeler.find((x) => x.id === id)
    let b = bolmeler.get(id)
    if (!b) {
      b = { kok: el('section', { className: 'bolme', onpointerdown: () => { if (D.aktif !== id) P.yap('sekmeSec', id) } }), ic: el('div', { className: 'ic' }), anahtar: '' }
      b.kok.append(b.ic); bolmeler.set(id, b)
    }
    const anahtar = bolmeIcerigi(s)
    if (b.anahtar !== anahtar) {
      b.anahtar = anahtar
      b.ic.replaceChildren(...(s.odakta ? [odakSayfasi(s)] : s.hata ? [hataSayfasi(s)] : s.url ? [] : [baslangicSayfasi(s)]))
    }
    b.kok.classList.toggle('odak', id === D.aktif)
    return b.kok
  })
  const kok = $('sayfalar')
  kok.classList.toggle('cift', sirali.length === 2)
  const hedef = sirali.length === 2 ? [sirali[0], ayirici, sirali[1]] : sirali
  if (hedef.length !== kok.children.length || hedef.some((h, i) => kok.children[i] !== h)) kok.replaceChildren(...hedef)
  oranUygula()
  if (adresBekliyor) { const g = bolmeler.get(D.aktif)?.kok.querySelector('.araKutu input'); if (g) { g.focus(); g.select() } if (g || aktif().url) adresBekliyor = false }
}
function oranUygula() {
  const k = $('sayfalar').querySelectorAll('.bolme')
  if (k.length === 2) { k[0].style.flexGrow = oran; k[1].style.flexGrow = 1 - oran } else if (k[0]) k[0].style.flexGrow = 1
  alanBildir()
}

// ---------- Uygulama paneli ----------
let ekleAcik = false
let uygAnahtar = ''
let sonUyg = null
let oyun = null
let uygGenislik = Number(localStorage.getItem('uygEn')) || 320, panelGenislik = Number(localStorage.getItem('panelEn')) || 360
function uygCiz() {
  const u = D.eglence.liste.find((x) => x.id === D.eglence.acik)
  // Sayfanın üstünde yüzüyorsa yan panele gerek yok, çerçevesini cam çizer.
  if (yuzenUyg()) {
    if (oyun) { oyun.dur(); oyun = null }
    ekleAcik = eglenceAcik = false; sonUyg = null; uygAnahtar = ''
    $('uyg').hidden = true; $('rayAlt').hidden = false; $('sag').hidden = !panel
    $('sag').style.width = Math.min(panelGenislik, innerWidth - 300) + 'px'
    return
  }
  if (u) { ekleAcik = false; eglenceAcik = true; if (panel) { panel = null; $('panel').hidden = true } }
  else if (sonUyg && !ekleAcik) eglenceAcik = false // uygulama gizlenince panel de kapanır
  sonUyg = u?.id
  if (ekleAcik) eglenceAcik = true
  $('uyg').hidden = !eglenceAcik; $('rayAlt').hidden = eglenceAcik
  $('sag').hidden = !panel && !eglenceAcik
  $('sag').style.width = Math.min(eglenceAcik ? uygGenislik : panelGenislik, innerWidth - 300) + 'px'
  const anahtar = JSON.stringify(u ? [u.id, u.izinGerek, u.hata, u.sessiz, u.sesli, u.cerezVar, u.calisiyor] : [ekleAcik, D.eglence.eksikHazir])
  if (anahtar === uygAnahtar) return
  uygAnahtar = anahtar
  if (oyun) { oyun.dur(); oyun = null }
  const ic = $('uygIc')
  if (!u) {
    if (!ekleAcik) { $('uygBas').replaceChildren(); ic.replaceChildren(); return }
    const ad = el('input', { type: 'text', placeholder: 'Ad (isteğe bağlı)', 'aria-label': 'Uygulama adı' })
    const url = el('input', { type: 'text', placeholder: 'ornek.com', 'aria-label': 'Uygulama adresi', required: true })
    $('uygBas').replaceChildren(el('strong', {}, 'Uygulama ekle'), dugme('kapat', 'Kapat', () => { ekleAcik = false; uygCiz(); alanBildir() }))
    ic.replaceChildren(el('div', { className: 'uygKart' }, el('p', {}, 'İstediğin siteyi bu panele uygulama olarak ekle.'),
      el('form', { onsubmit: (e) => { e.preventDefault(); ekleAcik = false; P.yap('uygEkle', { ad: ad.value, url: url.value }) } }, url, ad, el('button', { className: 'ana' }, 'Ekle')),
      el('p', {}, 'Hızlı ekle'),
      el('div', { className: 'oneriler' }, ...ONERI.filter(([, h]) => !D.eglence.liste.some((x) => site(x.url) === h.replace(/^www\./, ''))).map(([a, h]) => el('button', { onclick: () => { ekleAcik = false; P.yap('uygEkle', { ad: a, url: h }) } }, a))),
      D.eglence.eksikHazir && el('button', { className: 'ikincil', onclick: () => P.yap('uygGeriGetir') }, 'Kaldırdıklarımı geri getir')))
    url.focus()
    return
  }
  const bas = [el('strong', {}, u.ad)]
  if (u.calisiyor) {
    bas.push(dugme('geri', 'Geri', () => P.yap('uygGeri', u.id)), dugme('yenile', 'Yenile', () => P.yap('uygYenile', u.id)),
      dugme(u.sessiz ? 'sessiz' : 'ses', u.sessiz ? 'Sesi aç' : 'Sesi kapat', () => P.yap('uygSessiz', u.id)))
  }
  if (u.url && !u.izinGerek && D.ayarlar.cerezEngelle) {
    const c = dugme('cerez', u.cerezVar ? 'Bu uygulamanın çerezlerini engelle (oturumun kapanır)' : 'Bu uygulamanın çerezlerine izin ver', () => P.yap('uygIzin', { id: u.id, cerez: !u.cerezVar }))
    c.classList.toggle('acik', u.cerezVar); bas.push(c)
  }
  if (u.url && !u.izinGerek) bas.push(dugme('pip', 'Sitenin üstünde yüzdür', () => P.yap('ayar', { ad: 'eglenceYeri', deger: 'ust' })))
  if (u.calisiyor) bas.push(dugme('guc', 'Uygulamayı durdur', () => P.yap('uygDurdur', u.id)))
  bas.push(dugme('sag', u.calisiyor ? 'Gizle (arkada çalışmaya devam eder)' : 'Gizle', () => P.yap('uygAc', null)))
  // Çalışan uygulamanın düğmeleri camda durur.
  $('uygBas').replaceChildren(...(u.izinGerek || u.hata ? bas : []))
  if (!u.url) { const k = el('div', { className: 'oyun' }); ic.replaceChildren(k); oyun = window.oyunlar(k) }
  else if (u.izinGerek) {
    ic.replaceChildren(el('div', { className: 'uygKart' }, el('h2', {}, `${u.ad} çerez kullansın mı?`),
      el('p', {}, 'Giriş yapabilmen için çerez gerekir. Bu çerezler yalnızca bu uygulamada kalır, sekmelerin ve diğer uygulamalar onları göremez.'),
      u.korumali && el('p', { className: 'uyari' }, 'Bu uygulama korumalı müzik yayınlar. Şarkılar bu Pusula sürümünde çalmayabilir.'),
      el('button', { className: 'ana', onclick: () => P.yap('uygIzin', { id: u.id, cerez: true }) }, 'İzin ver ve aç'),
      el('button', { className: 'ikincil', onclick: () => P.yap('uygIzin', { id: u.id, cerez: false }) }, 'Çerezsiz aç')))
  } else if (u.hata) {
    ic.replaceChildren(el('div', { className: 'uygKart' }, el('h2', {}, 'Uygulama açılamadı'), el('p', {}, u.hata), el('button', { className: 'ana', onclick: () => P.yap('uygYenile', u.id) }, 'Yeniden dene')))
  } else ic.replaceChildren()
}
$('sagKenar').onpointerdown = (e) => e.target.setPointerCapture(e.pointerId)
$('sagKenar').onpointermove = (e) => {
  if (!e.target.hasPointerCapture(e.pointerId)) return
  const en = Math.max(eglenceAcik ? 250 : 300, Math.min(innerWidth - 300, innerWidth - 8 - e.clientX))
  if (eglenceAcik) uygGenislik = en; else panelGenislik = en
  localStorage.setItem(eglenceAcik ? 'uygEn' : 'panelEn', en); $('sag').style.width = en + 'px'; alanBildir()
}

let sonAlan = '', sonPerde = null
function alanBildir() {
  if (!D) return
  const pr = !$('kurulum').hidden
  if (pr !== sonPerde) { sonPerde = pr; P.yap('camPerde', pr) }
  const l = !$('kurulum').hidden ? [] : D.gorunenler.map((id) => { const r = bolmeler.get(id)?.ic.getBoundingClientRect(); return r && { id, x: r.x, y: r.y, w: r.width, h: r.height } }).filter(Boolean)
  if ($('kurulum').hidden && D.eglence.acik && !$('uyg').hidden) { const r = $('uygIc').getBoundingClientRect(); l.push({ id: 'u:' + D.eglence.acik, x: r.x, y: r.y, w: r.width, h: r.height }) }
  const j = JSON.stringify(l)
  if (j !== sonAlan) { sonAlan = j; P.yap('alanlar', l) }
}
new ResizeObserver(alanBildir).observe($('sayfalar'))
addEventListener('resize', () => { if (D) { yerImiCubugu(); uygCiz() } })

const ayirici = el('div', { id: 'ayirici', title: 'Sürükle: genişlik ayarla. Çift tıkla: eşitle.', ondblclick: () => { oran = 0.5; oranUygula() } })
ayirici.addEventListener('pointerdown', (e) => ayirici.setPointerCapture(e.pointerId))
ayirici.addEventListener('pointermove', (e) => {
  if (!ayirici.hasPointerCapture(e.pointerId)) return
  const r = $('sayfalar').getBoundingClientRect()
  oran = Math.max(0.2, Math.min(0.8, (e.clientX - r.x) / r.width)); oranUygula()
})

function odakSayfasi(s) {
  const b = el('b', {}), yaz = () => { const k = Math.max(0, (D.odak?.bitis || 0) - Date.now()); b.textContent = k > 60000 ? `${Math.ceil(k / 60000)} dk` : `${Math.ceil(k / 1000)} sn` }
  yaz(); const z = setInterval(() => { if (b.isConnected) yaz(); else clearInterval(z) }, 1000)
  return el('div', { className: 'hataSayfasi odakSayfa' }, b, el('h1', {}, 'Şimdi odak zamanı'), el('p', {}, `${site(s.url)} süre bitince kaldığı yerden açılır.`), el('button', { className: 'ikincil', onclick: () => P.yap('odakBitir') }, 'Odağı bitir'))
}
function hataSayfasi(s) {
  return el('div', { className: 'hataSayfasi' }, el('h1', {}, 'Sayfa açılamadı'), el('p', {}, s.hata), el('p', { className: 'aciklama' }, s.url),
    el('button', { className: 'ana', onclick: () => P.yap('git', { id: s.id, girdi: s.url }) }, 'Yeniden dene'))
}
function baslangicSayfasi(s) {
  const manzara = window.sahne()
  const kutu = el('input', { type: 'text', placeholder: 'Ara ya da adres yaz', spellcheck: false, 'aria-label': 'Ara ya da adres yaz' })
  const liste = el('div', { className: 'araListe' }), oneri = oneriBagla(kutu, liste, { git: (o, girdi, yeni) => { oneri.bosalt(); oneriGit(o, girdi, yeni) } })
  kutu.onblur = () => oneri.bosalt()
  kutu.addEventListener('keydown', (e) => { if (e.key === 'Escape') oneri.bosalt() })
  const masa = el('div', { className: 'masa' }, el('time'), el('p', { className: 'tarih' }),
    el('form', { className: 'araKutu', onsubmit: (e) => { e.preventDefault(); oneri.git() } }, ikon('buyutec'), kutu, el('button', { title: 'Git', 'aria-label': 'Git' }, ikon('ileri')), liste))
  const kok = el('div', { className: 'baslangic' + (s.gizli ? ' gizliSayfa' : ''), oncontextmenu: (e) => { if (e.target === kutu) return; e.preventDefault(); P.yap('halkaAc', { x: e.clientX, y: e.clientY }) } }, manzara, el('div', { className: 'surukle' }), masa)
  if (s.gizli) masa.append(el('p', { className: 'gizliNot' }, 'Burada gezdiklerin geçmişe yazılmaz, sekmeleri kapatınca çerezler silinir. İnternet sağlayıcın ve siteler ziyaretini yine görebilir.'))
  else {
    const ad = el('input', { placeholder: 'Ad', 'aria-label': 'Site adı' }), url = el('input', { placeholder: 'ornek.com', 'aria-label': 'Site adresi', required: true })
    const form = el('form', { className: 'ekleForm', hidden: true, onsubmit: (e) => { e.preventDefault(); P.yap('hizliEkle', { ad: ad.value, url: url.value }) } }, url, ad, el('button', { className: 'ana' }, 'Ekle'))
    const siteler = D.hizli.map((h) => el('div', { className: 'site' },
      el('button', { type: 'button', title: h.url, onclick: (e) => (e.ctrlKey ? P.yap('yeniSekmede', h.url) : P.yap('git', { id: s.id, girdi: h.url })) }, el('span', { className: 'kare' }, siteSimge(h.ad, D.ikonlar[site(h.url)])), el('span', {}, h.ad)),
      dugme('kapat', `${h.ad} sitesini kaldır`, () => P.yap('hizliSil', h.url), 'dugme sil')))
    if (D.hizli.length < 14) siteler.push(el('div', { className: 'site' }, el('button', { type: 'button', onclick: () => { form.hidden = !form.hidden; if (!form.hidden) url.focus() } }, el('span', { className: 'kare' }, ikon('arti')), el('span', {}, 'Site ekle'))))
    masa.append(el('div', { className: 'siteler' }, ...siteler), form, window.kartlar())
  }
  saatYaz(kok)
  kok.querySelectorAll('.araKutu, .kare, .ekleForm').forEach((e) => camla(e))
  return kok
}
function saatYaz(kok) {
  const n = new Date()
  kok.querySelector('time').textContent = n.toLocaleTimeString('tr', { hour: '2-digit', minute: '2-digit' })
  kok.querySelector('.tarih').textContent = n.toLocaleDateString('tr', { weekday: 'long', day: 'numeric', month: 'long' })
  kok.querySelector('.sahne').ciz()
}
setInterval(() => document.querySelectorAll('.baslangic').forEach(saatYaz), 5000)

// ---------- Olaylar ----------
$('panelKapat').onclick = () => panelAc(null)
document.querySelectorAll('#rayAlt [data-panel]').forEach((b) => { b.onclick = () => panelAc(panel === b.dataset.panel || (eglenceAcik && b.dataset.panel === 'eglence') ? null : b.dataset.panel) })

function bulKapat() { if ($('bulKutusu').hidden) return; $('bulKutusu').hidden = true; P.yap('araBitir') }
$('bulMetin').oninput = (e) => { $('bulSonuc').textContent = ''; P.yap('ara', { metin: e.target.value, yeni: true }) }
$('bulKutusu').onsubmit = (e) => { e.preventDefault(); P.yap('ara', { metin: $('bulMetin').value }) }
$('bulGeri').onclick = () => P.yap('ara', { metin: $('bulMetin').value, geri: true })
$('bulKapat').onclick = bulKapat
$('bulKutusu').onkeydown = (e) => { if (e.key === 'Escape') bulKapat() }

const OLAY = {
  adres: () => { adresBekliyor = true; if (D && !aktif().url) sayfalariCiz() },
  sekmeDegisti: () => { bulKapat() },
  // Sayfanın dışında kalan şeritler sayfanın üst kenarıyla aynı renge bürünür.
  ustRenk: (r) => document.body.style.setProperty('--sayfa', r ? `rgb(${r.join(' ')})` : ''),
  yanEn: (en) => { uygGenislik = Math.max(250, Math.min(innerWidth - 300, en)); localStorage.setItem('uygEn', uygGenislik); $('sag').style.width = uygGenislik + 'px'; alanBildir() },
  alanlarYenile: () => { sonAlan = ''; alanBildir() },
  bulAc: () => { if (!aktif().url) return; $('bulKutusu').hidden = false; $('bulMetin').focus(); $('bulMetin').select() },
  // Kutu kapalıysa son aranan metinle açılır.
  bulSonraki: (yon) => { const kapali = $('bulKutusu').hidden; OLAY.bulAc(); const metin = $('bulMetin').value; if (metin) P.yap('ara', { metin, geri: yon < 0, yeni: kapali }) },
  bulundu: ({ sira, toplam }) => { $('bulSonuc').textContent = toplam ? `${sira} / ${toplam}` : 'Yok' },
  panel: (ad) => panelAc(ad),
  kurulum: (ad) => window.kurulumAc(ad),
  gecmisDegisti: () => { if (panel === 'gecmis') { panelAnahtar = ''; panelCiz() } },
  sifrelerDegisti: () => { if (panel === 'sifreler') { panelAnahtar = ''; panelCiz() } }
}
P.dinle('olay', (ad, v) => OLAY[ad]?.(v))
P.dinle('durum', (d) => {
  document.getElementById('acilis')?.remove()
  D = { ...D, ...d }
  window.kurulumCiz()
  uygCiz(); cubuguCiz(); yerImiCubugu(); sayfalariCiz(); panelCiz(); window.kartlariTazele()
})
