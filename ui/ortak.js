'use strict'
// Ana arayüz ve üstte açılan pencereler (katman) aynı yardımcıları kullanır.
const P = window.pusula
const $ = (id) => document.getElementById(id)
const IKON = {
  odak: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', etiket: 'M4 5h7l9 9-6.500 6.500L4.500 11.500zM8 8.500v.01', telefon: 'M8.500 3.500h7a1.500 1.500 0 0 1 1.500 1.500v14a1.500 1.500 0 0 1-1.500 1.500h-7A1.500 1.500 0 0 1 7 19V5a1.500 1.500 0 0 1 1.500-1.500zM11 17.500h2',
  mikrofon: 'M12 4a2.500 2.500 0 0 0-2.500 2.500v5a2.500 2.500 0 0 0 5 0v-5A2.500 2.500 0 0 0 12 4zM6.500 11.500a5.500 5.500 0 0 0 11 0M12 17v3', altyazi: 'M5 6h14a1.500 1.500 0 0 1 1.500 1.500v9A1.500 1.500 0 0 1 19 18H5a1.500 1.500 0 0 1-1.500-1.500v-9A1.500 1.500 0 0 1 5 6zM7 14.500h6M15.500 14.500H17M7 11h2M11.500 11H17',
  kayit: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 10.500v3M10.500 12h3', kayitAlan: 'M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3M12 9.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z',
  eksi: 'M5 12h14', arti: 'M12 5v14M5 12h14', kapat: 'M7 7l10 10M17 7L7 17', geri: 'M19 12H5M11 6l-6 6 6 6', ileri: 'M5 12h14M13 6l6 6-6 6',
  yenile: 'M19.500 12a7.500 7.500 0 1 1-2.300-5.400M19.500 3.500v4h-4', yildiz: 'M12 4l2.500 5.100 5.500.8-4 3.900.9 5.500-4.900-2.600-4.900 2.600.9-5.500-4-3.900 5.500-.8z',
  kalkan: 'M12 3.500l7 2.700v5.300c0 4.300-3 7.500-7 9-4-1.500-7-4.700-7-9V6.200z', bol: 'M6 5h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM12 5v14', pip: 'M20 11V7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h4M13.500 14H19a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-5.500a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1z',
  nokta: 'M12 5.500v.01M12 12v.01M12 18.500v.01', maske: 'M3 9c3-1.500 6-1.500 9 0 3-1.500 6-1.500 9 0 0 5-2 7-4.500 7S13 14 12 14s-2 2-4.500 2S3 14 3 9z',
  yukari: 'M6 15l6-6 6 6', asagi: 'M6 9l6 6 6-6', sol: 'M14 6l-6 6 6 6', sag: 'M10 6l6 6-6 6', kilit: 'M7 11h10a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1zM8.500 11V8a3.500 3.500 0 0 1 7 0v3', acikKilit: 'M7 11h10a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1zM8.500 11V8a3.500 3.500 0 0 1 6.800-1.200',
  buyutec: 'M10.500 4.500a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM15 15l4.500 4.500', ses: 'M5 10v4h3l4 3.500v-11L8 10zM15.500 9.500a4 4 0 0 1 0 5M18 7a7.500 7.500 0 0 1 0 10', sessiz: 'M5 10v4h3l4 3.500v-11L8 10zM16 10l4 4M20 10l-4 4',
  cerez: 'M12 4a8 8 0 1 0 8 8 3.500 3.500 0 0 1-4-4 3.500 3.500 0 0 1-4-4zM9 10v.01M9 15v.01M14 15v.01',
  oyun: 'M7 8h10a5 5 0 0 1 4.500 7.200c-.8 1.600-2.700 1.500-3.700 0L16.500 14h-9l-1.300 1.200c-1 1.500-2.900 1.600-3.700 0A5 5 0 0 1 7 8zM8 10v3M6.500 11.500h3M16 11.500v.01', guc: 'M12 4v8M7 7a7 7 0 1 0 10 0', cop: 'M5 7h14M10 7V4.500h4V7M7 7l.8 12h8.400L17 7',
  yan: 'M4 5h16v14H4zM14 5v14', onceki: 'M17 6v12l-8.500-6zM7 6v12', sonraki: 'M7 6v12l8.500-6zM17 6v12', kose: 'M19 9L9 19M19 14.500L14.500 19',
  sekmeler: 'M5 8h11a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM8 5h11a1 1 0 0 1 1 1v9', saat: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4.500l3 2', indir: 'M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 20h14', yapboz: 'M5 8h4a2.500 2.500 0 1 1 5 0h5v4.500a2.500 2.500 0 1 0 0 4V20H5z', ayar: 'M4 8h9M17 8h3M4 16h3M11 16h9M15 5.500v5M9 13.500v5',
  kure: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM4 12h16M12 4c3 3 3 13 0 16M12 4c-3 3-3 13 0 16', klasor: 'M4 7a1 1 0 0 1 1-1h4.500l2 2H19a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z',
  not: 'M6 4h12v11l-5 5H6zM18 15h-5v5M9 8.500h6M9 12h4', anahtar: 'M8.500 11.500a4 4 0 1 0 0 .01M12.500 12H20v3.500M16.500 12v3', kitap: 'M12 7c-2-1.500-4.500-2-8-2v13c3.500 0 6 .5 8 2 2-1.500 4.500-2 8-2V5c-3.500 0-6 .5-8 2zM12 7v13',
  cevir: 'M4 6h9M8.500 4v2M11 6c-.8 3.500-3 6.300-6 8M6 9c1.200 2.200 3 3.800 5.500 5M12 20l4-10 4 10M13.500 17h5', kamera: 'M4 8h3.500L9 5.500h6L16.500 8H20v11H4zM12 10.500a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', kirp: 'M7 3v14h14M3 7h14v14', uzun: 'M7 3h10v18H7zM10 9l2-2 2 2M10 15l2 2 2-2M12 7v10',
  masaustu: 'M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM9 20h6M12 16v4', yazici: 'M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7z', dosya: 'M6 4h8l4 4v12H6zM14 4v4h4', kod: 'M9 8l-4 4 4 4M15 8l4 4-4 4', liste: 'M5 7h.01M9 7h10M5 12h.01M9 12h10M5 17h.01M9 17h10', gonder: 'M12 19V6M7 11l5-5 5 5',
  goz: 'M3 12c2.500-4 5.500-6 9-6s6.500 2 9 6c-2.500 4-5.500 6-9 6s-6.500-2-9-6zM12 9.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z', kopya: 'M9 8h9a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM16 8V5a1 1 0 0 0-1-1H6a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h2', duraklat: 'M9 6v12M15 6v12', kisi: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.500 20.500c.8-3.600 3.800-5.500 7.500-5.500s6.700 1.900 7.500 5.500',
  oynat: 'M8 5.500v13l10-6.500z', onay: 'M5 12.500l4.500 4.500L19 7.500', kalem: 'M5 19l1-4L16 5l3 3L9 18zM14 7l3 3', igne: 'M9 4h6l-.8 6 2.800 3H7l2.800-3zM12 13v7', nabiz: 'M3 12h4l2.500-6 4 12L16 12h5', aktar: 'M4 12h11M11 7.500l4.500 4.500-4.500 4.500M14 4h5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-5'
}
const SVG = 'http://www.w3.org/2000/svg'
const svgEl = (ad, oz) => { const e = document.createElementNS(SVG, ad); for (const [k, v] of Object.entries(oz)) e.setAttribute(k, v); return e }
function ikon(ad) { const s = svgEl('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }); s.append(svgEl('path', { d: IKON[ad] })); return s }
// Site başlıkları güvenilmez metindir: HTML olarak değil, hep textContent ile yazılır.
function el(etiket, oz = {}, ...cocuk) {
  const e = document.createElement(etiket)
  for (const [k, v] of Object.entries(oz)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v)
    else if (k in e) e[k] = v
    else e.setAttribute(k, v)
  }
  e.append(...cocuk.flat().filter((c) => c !== null && c !== undefined && c !== false)); return e
}
const dugme = (ad, title, onclick, sinif = 'dugme') => el('button', { type: 'button', className: sinif, title, 'aria-label': title, onclick }, ikon(ad))
const ikonlari = (kok) => kok.querySelectorAll('[data-ikon]').forEach((e) => { e.prepend(ikon(e.dataset.ikon)); if (e.title) e.setAttribute('aria-label', e.title) })
// Sayfanın üstünde yüzen uygulama. Diğer durumlar (izin, hata, oyun) yan panelde açılır.
// Panele tek dokunuşla eklenebilen uygulamalar
const ONERI = [['SoundCloud', 'soundcloud.com'], ['Telegram', 'web.telegram.org'], ['Instagram', 'www.instagram.com'], ['TikTok', 'www.tiktok.com'], ['Twitch', 'www.twitch.tv'], ['X', 'x.com'], ['Deezer', 'www.deezer.com'], ['Netflix', 'www.netflix.com']]
const yuzenUyg = () => { const u = D.ayarlar.eglenceYeri !== 'yan' && D.eglence.liste.find((x) => x.id === D.eglence.acik); return u && u.url && !u.izinGerek && !u.hata ? u : null }
const site = (url) => { try { return new URL(url).hostname.replace(/^www\./, '') } catch { return '' } }
const kucuk = (m) => String(m).toLocaleLowerCase('tr')

// Renk takımları: ilk sayı yüzeylerin, ikincisi vurgunun tonu. Son sayı yüzeylerin renk yoğunluğu.
const RENKLER = {
  alaca: ['Alacakaranlık', 335, 48, 1], derya: ['Derya', 238, 85, 1], cam: ['Çam', 168, 108, 0.9], kor: ['Kor', 28, 70, 1],
  buz: ['Buz', 262, 205, 1.1], misket: ['Misket', 300, 130, 1.1], komur: ['Kömür', 270, 25, 0.12]
}
// Kendi fotoğrafın seçiliyse arayüzün rengi ondan gelir.
const arkaRengi = () => { const a = D?.ayarlar; return (a?.arka === 'foto' && a.arkaTema && a.arkaRenk) || null }
function renkUygula(ad, kok = document.documentElement) {
  const f = kok === document.documentElement && arkaRengi(), [, h, v, c] = f ? [0, f.h, f.v, f.c] : RENKLER[ad] || RENKLER.alaca
  kok.style.setProperty('--h', h); kok.style.setProperty('--v', v); kok.style.setProperty('--c', c)
}
// Simgesi bilinmeyen siteler için: adından türeyen sabit renkli harf.
const tonu = (m) => [...String(m)].reduce((t, h) => (t * 31 + h.codePointAt(0)) % 360, 7)
function siteSimge(ad, ikonUrl, anahtar = ad) {
  const harf = () => { const b = el('b', { className: 'harf' }, ([...String(ad || '?').trim()][0] || '?').toLocaleUpperCase('tr')); b.style.setProperty('--t', tonu(anahtar)); return b }
  return ikonUrl ? el('img', { src: ikonUrl, alt: '', draggable: false, onerror: (e) => e.target.replaceWith(harf()) }) : harf()
}

// ---------- Adres yazma: öneriler, ok tuşları, kendiliğinden tamamlama ----------
// Adres kutusundan çalıştırılan işler: [ad, simge, iş, başka sözler]
const KOMUTLAR = () => {
  const a = D.ayarlar, p = (ad) => () => P.yap('panelAc', ad), y = (k, v) => () => P.yap(k, v), s = D.sekmeler.find((x) => x.id === D.aktif), v = !!s?.url, cevir = (ad) => () => P.yap('ayar', { ad, deger: !a[ad] })
  return [
    ['Ayarlar', 'ayar', p('ayarlar:genel'), 'seçenekler'], ['Gizlilik ayarları', 'kalkan', p('ayarlar:gizlilik'), 'özet engellenen'], ['Eklentiler', 'yapboz', p('ayarlar:eklentiler')], ['Fare hareketleri', 'hareket', p('ayarlar:hareketler'), 'sağ tuş çizgi mouse kısayol'], ['Geçmiş', 'saat', p('gecmis')], ['Yer imleri', 'yildiz', p('yerimleri'), 'favoriler'], ['Notlar', 'not', p('notlar')], ['Şifreler', 'anahtar', p('sifreler'), 'parola'], ['İndirilenler', 'indir', p('indirilenler'), 'indirme dosyalar'], ['Görev yöneticisi', 'nabiz', p('gorevler'), 'ram bellek'],
    ['Eğlence', 'oyun', y('eglenceMenu'), 'spotify müzik uygulama'], ['Odak modu', 'odak', y('odakKutu'), 'çalış süre dakika engelle pomodoro'], ['Fiyat takibi', 'etiket', p('fiyat'), 'ürün indirim'], [D.kayit ? 'Ekran kaydını bitir' : 'Ekranı kaydet', 'kayit', y(D.kayit ? 'kayitDur' : 'kayitBasla', 'sekme'), 'video çek'], ['Yardımcı', 'yardimci', y('zekaAc'), 'yapay zeka ai asistan sor özetle'], ['Yeni sekme', 'arti', y('sekmeAc')], ['Yeni pencere', 'sekmeler', y('pencereYeni')], ['Gizli pencere', 'maske', y('pencereYeni', { gizli: true })], ['Gizli sekme', 'maske', y('sekmeAc', { gizli: true })], ['Kapatılan sekmeyi aç', 'geri', y('kapananAc'), 'geri getir'], ['Sekmeyi kapat', 'kapat', y('sekmeKapat')], ['Boştaki sekmeleri uyut', 'ay2', y('hepsiniUyut'), 'ram boşalt'],
    [a.vpn ? 'VPN’i kapat' : 'VPN’i aç', 'kalkan', y('vpn'), 'vpn aç vpn kapat tor'], [a.kalkan ? 'Reklam engelini kapat' : 'Reklam engelini aç', 'kalkan', cevir('kalkan'), 'reklam'], [a.animasyon ? 'Animasyonları kapat' : 'Animasyonları aç', 'nabiz', cevir('animasyon'), 'animasyon'], ['Şimdi yedekle', 'klasor', y('yedekAl'), 'yedek al'],
    ...(v ? [['Telefona gönder', 'telefon', y('karekod'), 'karekod qr'], ['Canlı altyazı', 'altyazi', y('altyazi'), 'konuşma yazı'], ['Alan seçip videoya çek', 'kayitAlan', y('kayitBasla', 'alan'), 'ekran kaydı'], ['Bu ürünün fiyatını takip et', 'etiket', y('fiyatEkle')], ['Yer imlerine ekle ya da çıkar', 'yildiz', y('yerImi')], ['Okuma modu', 'kitap', y('okuma')], ['Okuma listesine ekle', 'kitap', y('okumaEkle')], ['Bu siteyi VPN ile aç ya da vazgeç', 'kalkan', y('vpnSite'), 'site vpn'], ['Bu siteyi unut', 'cop', y('siteUnut'), 'çerez sil geçmiş sil'], ['Video ve ses ayarı', 'ses', y('videoAc'), 'hız hızlandır ses yükselt'], ['Video penceresi', 'pip', y('pip'), 'küçük video'], ['Tüm sayfanın görüntüsünü çek', 'uzun', y('goruntu', 'tam'), 'ekran görüntüsü'], ['Alan seçip görüntü çek', 'kirp', y('goruntu', 'alan'), 'ekran görüntüsü'], ['Türkçeye çevir', 'cevir', y('cevir'), 'çeviri'], ['Ekranı böl', 'bol', y('bol'), 'yan yana'], ['Yazdır', 'yazici', y('yazdir')], ['PDF olarak kaydet', 'dosya', y('pdf')], ['Sayfaya not ekle', 'not', () => { P.yap('notEkle', { sayfa: true }); P.yap('panelAc', 'notlar') }], ['Masaüstüne ekle', 'masaustu', y('siteUygEkle')]] : []),
    ['Profiller ve hesap', 'kisi', y('profilKutu'), 'eşitle giriş kullanıcı'], ...D.profil.liste.filter((x) => x.id !== D.profil.simdi).map((x) => [`${x.ad} profilini aç`, 'kisi', y('profilAc', x.id), 'profil']), ...(D.hesap.ad ? [['Şimdi eşitle', 'yenile', y('hesapEsitle'), 'hesap']] : []),
    ['PDF aç', 'dosya', y('pdfAc')], ['Tam ekran', 'kare2', y('tamEkran')], ...D.alanlar.filter((x) => x.id !== D.alan).map((x) => [`${x.ad} alanına geç`, 'kure', y('alanSec', x.id), 'çalışma alanı'])
  ].map(([baslik, simge, yap, ek = '']) => ({ tur: 'komut', baslik, simge, yap, ek }))
}
const yalin = (m) => kucuk(m).replace(/[çğıöşüâî’']/g, (h) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i' })[h] || '')
// Her söz, komutun bir sözünün başı olmalı. Adı yazılanla başlayan önce gelir.
function komutBul(q, en) {
  const k = yalin(q).trim().split(/\s+/).filter(Boolean), tam = k.join(' ')
  if (!k.length) return KOMUTLAR().slice(0, en)
  return KOMUTLAR().filter((o) => { const s = yalin(o.baslik + ' ' + o.ek).split(/\s+/); return k.every((w) => s.some((x) => x.startsWith(w))) }).sort((a, b) => yalin(b.baslik).startsWith(tam) - yalin(a.baslik).startsWith(tam)).slice(0, en)
}
const notBul = (q) => { const k = yalin(q).trim(); return k.length < 3 ? [] : D.notlar.filter((n) => yalin(n.metin).includes(k)).slice(0, 2).map((n) => ({ tur: 'komut', simge: 'not', baslik: n.metin.trim().replace(/\s+/g, ' ').slice(0, 70), etiket: 'Not', yap: () => P.yap('panelAc', 'notlar') })) }
function oneriGit(o, girdi, yeni, ara) {
  if (o?.yap) return o.yap()
  if (o?.tur === 'sekme') P.yap('sekmeSec', o.id)
  else P.yap(yeni ? 'yeniSekmede' : 'git', yeni ? girdi : { id: D.aktif, girdi, ...(ara && !o ? { ara: true } : {}) })
}
function oneriBagla(g, liste, { bos = () => [], git, degisti = () => {}, komutlu = false }) {
  let l = [], sira = -1, yazilan = '', no = 0
  const ciz = () => {
    liste.replaceChildren(...l.map((o, i) => el('button', { type: 'button', className: 'madde' + (i === sira ? ' secili' : ''), onmousedown: (e) => e.preventDefault(), onclick: (e) => calistir(i, e.ctrlKey) },
      o.tur === 'komut' ? ikon(o.simge) : o.tur === 'arama' ? ikon('buyutec') : el('span', { className: 'simge' }, siteSimge(site(o.url), D.ikonlar[site(o.url)])),
      el('span', { className: 'm' }, o.baslik, !['arama', 'komut'].includes(o.tur) && el('small', {}, site(o.url))), el('kbd', {}, o.etiket || { komut: komutlu ? '' : 'Yap', sekme: 'Sekmeye geç', yerimi: 'Yer imi' }[o.tur] || ''))))
    degisti(l.length)
  }
  const koy = (x) => { l = (x || []).slice(0, 9); sira = -1; ciz() }
  const calistir = (i, yeni) => { const o = l[i], girdi = o ? o.url : g.value; if (String(girdi).trim()) { no++; git(o, girdi, yeni) } }
  g.addEventListener('input', async (e) => {
    const q = yazilan = g.value, n = ++no
    const o = q.trim() ? await P.sor('oner', q) || [] : bos()
    const y = !q.trim() ? o : komutlu ? [...komutBul(q, 6), ...o.filter((x) => x.tur === 'sekme'), ...notBul(q), ...o.filter((x) => !['sekme', 'arama'].includes(x.tur)).slice(0, 2)] : q.trim().length > 1 ? [...komutBul(q, 2), ...o] : o
    if (n !== no || !g.isConnected) return
    koy(y)
    if (!komutlu && q.trim() && e.inputType?.startsWith('insertText') && g.selectionEnd === q.length) {
      const h = await P.sor('tamamla', q)
      if (h && n === no && g.value === q && g.isConnected) { g.value = q + h.slice(q.length); g.setSelectionRange(q.length, h.length) }
    }
  })
  g.addEventListener('keydown', (e) => {
    if (['ArrowDown', 'ArrowUp'].includes(e.key) && l.length) {
      e.preventDefault(); e.stopPropagation()
      const n = l.length + 1
      sira = ((sira + 1 + (e.key === 'ArrowDown' ? 1 : -1) + n) % n) - 1
      g.value = sira < 0 ? yazilan : ['arama', 'komut'].includes(l[sira].tur) ? l[sira].baslik : l[sira].url
      ciz()
    }
    if (e.key === 'Enter') {
      e.preventDefault()
      // Chrome'daki gibi: Ctrl+Enter .com ekler, Alt+Enter yeni sekmede açar.
      if (e.ctrlKey && /^[\w-]+$/.test(g.value.trim())) { g.value = `www.${g.value.trim()}.com`; sira = -1 }
      // Komut kutusunda ilk satır, adres kutusunda yalnızca adı tam yazılan iş çalışır.
      const ilk = sira < 0 && l[0]?.tur === 'komut' && (komutlu || yalin(l[0].baslik) === yalin(g.value).trim())
      if (komutlu && !l.length) return
      calistir(ilk || (komutlu && sira < 0) ? 0 : sira, e.altKey)
    }
  })
  koy(bos())
  return { bosalt: () => { no++; koy([]) }, git: () => calistir(sira) }
}

IKON.disari = 'M13 5h6v6M19 5l-8.500 8.500M10 6H7a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-3'
IKON.yardimci = 'M11 4l1.700 4.800L17.500 10.500l-4.800 1.700L11 17l-1.700-4.800L4.500 10.500l4.800-1.700zM18 15l.900 2.100 2.100.900-2.100.900L18 21l-.900-2.100L15 18l2.100-.900z'
IKON.zil = 'M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15zM10 20.500h4'
IKON.konum = 'M12 20.500s-6.500-6-6.500-10.500a6.500 6.500 0 0 1 13 0c0 4.500-6.500 10.500-6.500 10.500zM12 12.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z'
IKON.kilit = 'M7 11h10a1.500 1.500 0 0 1 1.500 1.500V18a1.500 1.500 0 0 1-1.500 1.500H7A1.500 1.500 0 0 1 5.500 18v-5.500A1.500 1.500 0 0 1 7 11zM8.500 11V8a3.500 3.500 0 0 1 7 0v3'
IKON.kare2 = 'M5 9V5h4M15 5h4v4M19 15v4h-4M9 19H5v-4'
IKON.soru = 'M9 9.500a3 3 0 1 1 4.200 2.700c-.800.400-1.200 1-1.200 1.800v.500M12 17.500v.01M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17z'
// Kayan mercek: seçilenin üstünde durur, fareyi izler. Basılı tutulunca çubuktan çıkılsa bile parmağı bırakmaz, bırakınca en yakına oturur.
// Ayarlardan ya da Windows'tan animasyon kapatılabilir.
const sistemAz = matchMedia('(prefers-reduced-motion: reduce)')
let hareketsiz = false
const azMi = () => hareketsiz || sistemAz.matches
P.dinle('durum', (d) => { if (d?.ayarlar) { hareketsiz = d.ayarlar.animasyon === false; document.body.classList.toggle('hareketsiz', hareketsiz) } })
// Lastik gibi: ne kadar çekilirse o kadar zor uzar, m sınırını hiç geçmez.
const esne = (d, m) => Math.sign(d) * m * (1 - 1 / (Math.abs(d) * 0.6 / m + 1))
const tasan = (v, a, b) => (v < a ? v - a : v > b ? v - b : 0)
let kayanBasili = false // panel, mercek tutulurken yeniden çizilmez
const YAY = [420, 27]
function kayan(k, l, secili, sec) {
  const m = el('i', { className: 'mercek' }), sinirla = (v, a, b) => Math.max(a, Math.min(Math.max(a, b), v))
  // Çubuğun kendisi de çekilen yöne uzar, bırakınca su gibi salınıp oturur.
  const es = { x: 0, y: 0 }, ze = { x: 0, y: 0 }, he = { x: 0, y: 0 }, yon = { x: 1, y: 1 } // son çekilen yön: salınırken içeri de esner
  let r0 = null
  let c = null, z = { x: 0, y: 0, w: 0, h: 0 }, h = null, calisiyor = false, son = 0, tut = false, simdi = secili, bitti = false
  k.prepend(m)
  const yer = (i) => { const b = l[i]; return { x: b.offsetLeft, y: b.offsetTop, w: b.offsetWidth, h: b.offsetHeight } }
  const nokta = (e) => { const r = r0 || k.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }
  const enYakin = ([x, y]) => { let en = 1e9, s = simdi; l.forEach((_b, i) => { const r = yer(i), q = Math.hypot(Math.max(0, Math.abs(x - r.x - r.w / 2) - r.w / 2), 3 * Math.max(0, Math.abs(y - r.y - r.h / 2) - r.h / 2)); if (q < en) { en = q; s = i } }); return s }
  const yaz = () => {
    // Hız merceği gerer: gittiği yöne uzar, öbür yönde incelir.
    const az = azMi(), g = az ? 0 : Math.min(0.22, Math.abs(z.x) / 5200), d = az ? 0 : Math.min(0.22, Math.abs(z.y) / 5200), b = tut && !az ? 1.1 : 1
    m.style.cssText = `${m.style.backdropFilter ? 'backdrop-filter:' + m.style.backdropFilter + ';' : ''}width:${c.w}px;height:${c.h}px;transform:translate(${c.x}px,${c.y}px) scale(${(b + g - d / 2) * (tut ? 0.985 : 1)},${b + d - g / 2 + (tut && !az ? 0.08 : 0)})`
    const G = k.offsetWidth, Y = k.offsetHeight, ex = es.x * yon.x, ey = es.y * yon.y
    if (Math.abs(ex) + Math.abs(ey) < 0.05 || !G) { k.style.transform = k.style.transformOrigin = ''; return }
    k.style.transformOrigin = `${yon.x < 0 ? 100 : 0}% ${yon.y < 0 ? 100 : 0}%`
    k.style.transform = `scale(${1 + ex / G - ey / Y * 0.09},${1 + ey / Y - ex / G * 0.9})`
  }
  const adim = (t) => {
    if (!m.isConnected) { calisiyor = false; return }
    const dt = Math.min((t - son) / 1000, 0.034) || 0.016
    son = t
    let hareket = false
    for (let n = 0; n < 2; n++) for (const p of ['x', 'y', 'w', 'h']) {
      if (azMi()) { c[p] = h[p]; z[p] = 0; continue }
      const f = h[p] - c[p]
      z[p] += (f * YAY[0] * (tut ? 1.7 : 1) - z[p] * YAY[1] * (tut ? 1.35 : 1)) * dt / 2; c[p] += z[p] * dt / 2
      if (Math.abs(f) > 0.2 || Math.abs(z[p]) > 3) hareket = true; else { c[p] = h[p]; z[p] = 0 }
    }
    for (let n = 0; n < 2; n++) for (const p of ['x', 'y']) {
      if (azMi()) { es[p] = he[p] = ze[p] = 0; continue }
      const f = he[p] - es[p]
      ze[p] += (f * (tut ? 520 : 330) - ze[p] * (tut ? 38 : 11)) * dt / 2; es[p] += ze[p] * dt / 2
      if (Math.abs(f) > 0.1 || Math.abs(ze[p]) > 2) hareket = true; else { es[p] = he[p]; ze[p] = 0 }
    }
    yaz()
    if (hareket) requestAnimationFrame(adim); else calisiyor = false
  }
  const uyan = () => { if (!c) { c = { ...h }; return yaz() } if (!calisiyor) { calisiyor = true; son = performance.now(); requestAnimationFrame(adim) } }
  const otur = (i) => { if (!l[i].offsetWidth) return; h = yer(i); uyan() }
  const isaretle = (i) => l.forEach((b, j) => b.classList.toggle('altinda', j === i))
  const izle = (e) => {
    if (tut) { const [x, y] = nokta(e); he.x = esne(tasan(x, 0, r0.width), 22); he.y = esne(tasan(y, 0, r0.height), 13); for (const p of ['x', 'y']) if (he[p]) yon[p] = Math.sign(he[p]) }
    const p = nokta(e), i = enYakin(p), r = yer(i), x0 = Math.min(...l.map((b) => b.offsetLeft)), x1 = Math.max(...l.map((b) => b.offsetLeft + b.offsetWidth))
    h = { ...r, x: sinirla(p[0] - r.w / 2, x0, x1 - r.w) }
    k.classList.add('izliyor'); if (!azMi()) kirikCam(m, 11, 13, 0); isaretle(i); uyan()
    return i
  }
  const birak = () => { k.classList.remove('izliyor', 'tutulu'); isaretle(-1); m.style.backdropFilter = ''; otur(simdi); if (c) yaz() }
  const git = (i) => { if (bitti) return; const ayni = i === simdi; simdi = i; k.dataset.i = i; l.forEach((b, j) => { b.setAttribute('aria-checked', j === i); b.tabIndex = j === i ? 0 : -1 }); otur(i); if (!ayni) { bitti = true; setTimeout(() => { bitti = false; sec(i) }, azMi() ? 0 : Math.abs(es.x) + Math.abs(es.y) > 2 ? 520 : 230) } }
  const bitir = (e, iptal) => {
    if (!tut) return
    tut = kayanBasili = false; window.kayanOlay?.(false)
    const i = enYakin(nokta(e)), r = r0, ustunde = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom
    he.x = he.y = 0; r0 = null; uyan()
    k.classList.remove('tutulu')
    if (!iptal) git(i)
    if (iptal || !ustunde) birak(); else otur(simdi)
  }
  k.addEventListener('pointerdown', (e) => { if (e.button || bitti) return; r0 = k.getBoundingClientRect(); tut = kayanBasili = true; k.setPointerCapture(e.pointerId); k.classList.add('tutulu'); izle(e); window.kayanOlay?.(true) })
  k.addEventListener('pointermove', (e) => { if (!bitti && (tut || !azMi())) izle(e) })
  k.addEventListener('pointerleave', () => { if (!tut) birak() })
  k.addEventListener('pointerup', (e) => bitir(e)); k.addEventListener('pointercancel', (e) => bitir(e, true))
  // Fareyle seçim yukarıda biter, buradan yalnızca klavye geçer.
  l.forEach((b, i) => {
    b.addEventListener('click', (e) => { if (!e.detail) git(i) })
    b.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); const n = (i + d + l.length) % l.length; l[n].focus(); git(n) } })
    b.setAttribute('aria-checked', i === secili); b.tabIndex = i === secili ? 0 : -1
  })
  new ResizeObserver(() => { if (!tut && l[simdi].offsetWidth) { h = yer(simdi); c = { ...h }; z = { x: 0, y: 0, w: 0, h: 0 }; yaz() } }).observe(k)
}
// Açılır liste yerine cam seçici
function dilim(secenekler, secili, sec, ad = '', sinif = '') {
  const l = secenekler.map(([, t]) => el('button', { type: 'button', role: 'radio' }, t))
  const k = el('div', { className: 'dilim' + (secenekler.length > 4 ? ' cok' : '') + sinif, role: 'radiogroup', 'aria-label': ad }, ...l)
  k.style.setProperty('--n', secenekler.length)
  kayan(k, l, Math.max(0, secenekler.findIndex(([v]) => v === secili)), (i) => sec(secenekler[i][0]))
  return k
}
// Anahtar da tutulup kaydırılabilir. Kısa dokunuş eskisi gibi çevirir.
;(() => {
  let a = null, yut = false
  const oran = (e) => { const r = a.r; return Math.max(0, Math.min(1, (e.clientX - r.left - 18) / 18)) }
  addEventListener('pointerdown', (e) => { const h = e.target.closest?.('.anahtar'); if (!h || h.disabled || e.button) return; a = { e: h, r: h.getBoundingClientRect(), x: e.clientX, oynadi: false }; kayanBasili = true; h.setPointerCapture(e.pointerId); h.classList.add('tutulu'); window.kayanOlay?.(true) })
  addEventListener('pointermove', (e) => { if (!a) return; if (Math.abs(e.clientX - a.x) > 4) a.oynadi = true; if (a.oynadi) { if (!azMi()) { const u = esne(tasan(e.clientX, a.r.left, a.r.right), 13); a.e.style.transformOrigin = u < 0 ? '100% 50%' : '0 50%'; a.e.style.transform = `scale(${1 + Math.abs(u) / 54},${1 - Math.abs(u) / 110})` } a.e.style.setProperty('--k', oran(e) * 18 + 'px'); a.e.classList.toggle('acilacak', oran(e) > 0.5); a.e.classList.toggle('kapanacak', oran(e) <= 0.5) } })
  const bitir = (e, iptal) => {
    if (!a) return
    const { e: h, oynadi } = a, acik = oynadi && oran(e) > 0.5
    a = null; kayanBasili = false; window.kayanOlay?.(false)
    h.classList.remove('tutulu', 'acilacak', 'kapanacak'); h.style.removeProperty('--k'); h.style.transform = ''
    if (!oynadi) return
    yut = true
    setTimeout(() => { yut = false; if (!iptal && h.checked !== acik) h.click() }, 0)
  }
  addEventListener('pointerup', (e) => bitir(e)); addEventListener('pointercancel', (e) => bitir(e, true))
  addEventListener('click', (e) => { if (yut && e.target.closest?.('.anahtar, label')) { e.preventDefault(); e.stopPropagation() } }, true)
})()
// Pencerenin kendi yüzeyindeki cam: arkasını kenarlarında mercek gibi büker. Her boy için bir kırılma haritası çizilir.
const kirilma = new Map(), izlenen = new WeakSet()
let kirNo = 0
function kirikCam(e, guc, kenar, bulanik) {
    const w = Math.round(e.offsetWidth / 2) * 2, h = Math.round(e.offsetHeight)
    if (w < 8 || h < 8) return
    const r = Math.min(parseFloat(getComputedStyle(e).borderTopLeftRadius) || 0, w / 2, h / 2), a = [w, h, r, guc].join('x')
    let f = kirilma.get(a)
    if (!f) {
      const t = el('canvas', { width: w, height: h }), c = t.getContext('2d'), g = c.createImageData(w, h)
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
        const px = x + 0.5 - w / 2, py = y + 0.5 - h / 2, qx = Math.abs(px) - w / 2 + r, qy = Math.abs(py) - h / 2 + r
        const ux = Math.max(qx, 0), uy = Math.max(qy, 0), u = Math.hypot(ux, uy), d = Math.min(Math.max(qx, qy), 0) + u - r
        const nx = u ? ux / u : qx > qy ? 1 : 0, ny = u ? uy / u : qx > qy ? 0 : 1, s = Math.min(1, Math.max(0, 1 + d / kenar)), b = 1 - Math.sqrt(1 - s * s)
        g.data[i] = 128 - Math.sign(px) * nx * b * 127; g.data[i + 1] = 128 - Math.sign(py) * ny * b * 127; g.data[i + 2] = 128; g.data[i + 3] = 255
      }
      c.putImageData(g, 0, 0)
      const id = 'kir' + ++kirNo, fl = svgEl('filter', { id, x: 0, y: 0, width: w, height: h, filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' })
      fl.append(svgEl('feImage', { href: t.toDataURL(), x: 0, y: 0, width: w, height: h, result: 'h' }), svgEl('feDisplacementMap', { in: 'SourceGraphic', in2: 'h', scale: guc * 2, xChannelSelector: 'R', yChannelSelector: 'G' }))
      const s = svgEl('svg', { width: 0, height: 0, 'aria-hidden': 'true', style: 'position:absolute' }); s.append(fl); document.body.append(s)
      f = { id, s }; kirilma.set(a, f)
      if (kirilma.size > 24) { const [ilk, v] = kirilma.entries().next().value; v.s.remove(); kirilma.delete(ilk) }
    }
    e.style.backdropFilter = `url(#${f.id}) ${bulanik ? `blur(${bulanik}px) ` : ''}saturate(1.35)`
}
function camla(e, guc = 34, kenar = 20) {
  if (!e) return
  const uygula = () => kirikCam(e, guc, kenar, 2.5)
  if (izlenen.has(e)) return uygula()
  izlenen.add(e)
  let z = null
  new ResizeObserver(() => { clearTimeout(z); z = setTimeout(uygula, e.style.backdropFilter ? 90 : 0) }).observe(e)
}
