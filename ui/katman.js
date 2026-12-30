'use strict'
// Sayfaların üstünde görünen her şey burada çizilir: menüler, öneriler, şifre ve bildirim kutuları.
let D = null
let acik = null // { tur, veri, en }
const kutu = $('kutu')
const kapat = () => (window.camKapat ? window.camKapat() : P.yap('katmanKapat'))
const yap = (k, v, kalsin) => { if (!kalsin) kapat(); P.yap(k, v) }
const aktif = () => D.sekmeler.find((s) => s.id === D.aktif)
const madde = (simge, ad, fn, { kisa, alt, acik: a, kapali } = {}) => el('button', { type: 'button', className: 'madde' + (a ? ' acik' : ''), disabled: !!kapali, onclick: fn }, typeof simge === 'string' ? ikon(simge) : simge, el('span', { className: 'm' }, ad, alt && el('small', {}, alt)), kisa && el('kbd', {}, kisa))
const cizgi = () => el('div', { className: 'cizgi2' })
const karo = (simge, ad, fn, { kapali, acik: a } = {}) => el('button', { type: 'button', className: 'karo' + (a ? ' acik' : ''), disabled: !!kapali, onclick: fn }, ikon(simge), ad)
const anahtarSatiri = (ad, alt, deger, fn, kapali) => el('label', { className: 'ayar' }, el('span', {}, ad, alt && el('small', {}, alt)), el('input', { type: 'checkbox', className: 'anahtar', checked: deger, disabled: !!kapali, onchange: (e) => fn(e.target.checked) }))
const kart = (...c) => el('div', { className: 'kart' }, ...c)
const alt2 = (...c) => el('div', { className: 'alt2' }, ...c)
const isD = (ad, fn, sinif = 'ikincil') => el('button', { type: 'button', className: sinif, onclick: fn }, ad)

const TUR = {
  // Yer imi çubuğundaki klasörün içi de aynı çizimle açılır.
  oneri: [0, ({ liste, sira }) => liste.map((o, i) => {
    const simge = o.tur === 'arama' ? ikon('buyutec') : el('span', { className: 'simge' }, siteSimge(site(o.url), D.ikonlar[site(o.url)]))
    const m = madde(simge, o.baslik, () => P.yap('oneriSec', i), { alt: o.tur === 'arama' ? '' : site(o.url), kisa: { sekme: 'Sekmeye geç', yerimi: 'Yer imi', arama: '', gecmis: '', adres: 'Git' }[o.tur] })
    m.classList.toggle('secili', i === sira); return m
  })],
  menu: [316, () => {
    const s = aktif(), yok = { kapali: !s.url }
    return [
      el('div', { className: 'karolar' }, karo('bol', D.gorunenler.length === 2 ? 'Tek ekran' : 'Ekranı böl', () => yap('bol'), { acik: D.gorunenler.length === 2 }), karo('pip', 'Video penceresi', () => yap('pip'), yok), karo('kitap', 'Okuma modu', () => yap('okuma'), yok), karo('cevir', s.cevrili ? 'Özgün haline dön' : 'Türkçeye çevir', () => yap('cevir'), { ...yok, acik: !!s.cevrili }),
        karo('uzun', 'Tüm sayfayı çek', () => yap('goruntu', 'tam'), yok), karo('kamera', 'Görüneni çek', () => yap('goruntu', 'gorunen'), yok), karo('kirp', 'Alan seçip çek', () => yap('goruntu', 'alan'), yok), karo('masaustu', 'Masaüstüne ekle', () => yap('siteUygEkle'), yok),
        karo('kayit', D.kayit ? 'Kaydı bitir' : 'Videoya çek', () => yap(D.kayit ? 'kayitDur' : 'kayitBasla', 'sekme'), { kapali: !s.url && !D.kayit, acik: !!D.kayit }), karo('kayitAlan', 'Alanı videoya çek', () => yap('kayitBasla', 'alan'), { kapali: !s.url || !!D.kayit }), karo('telefon', 'Telefona gönder', () => yap('karekod'), yok), karo('etiket', 'Fiyatı takip et', () => yap('fiyatEkle'), yok)),
      el('div', { className: 'yakinSatir', style: 'margin-top:4px' }, el('span', {}, 'Yakınlaştırma'), dugme('eksi', 'Uzaklaştır', () => P.yap('yakinlik', -0.5)), el('b', {}, `%${s.yakin || 100}`), dugme('arti', 'Yakınlaştır', () => P.yap('yakinlik', 0.5)), dugme('yenile', 'Gerçek boyut', () => P.yap('yakinlik', 0))),
      cizgi(),
      madde('arti', 'Yeni sekme', () => yap('sekmeAc'), { kisa: 'Ctrl+T' }), madde('sekmeler', 'Yeni pencere', () => yap('pencereYeni'), { kisa: 'Ctrl+N' }), madde('maske', 'Gizli pencere', () => yap('pencereYeni', { gizli: true }), { kisa: 'Ctrl+Shift+N' }), !D.pencere?.gizli && madde('maske', 'Gizli sekme', () => yap('sekmeAc', { gizli: true })), madde('geri', 'Kapatılan sekmeyi aç', () => yap('kapananAc'), { kisa: 'Ctrl+Shift+T', kapali: !D.kapanan }),
      cizgi(),
      madde('kod', 'Komut yaz', () => yap('komutAc'), { kisa: 'Ctrl+Shift+K' }), madde('ses', 'Video ve ses', () => yap('videoAc'), yok), madde('buyutec', 'Sayfada bul', () => yap('bulAc'), { kisa: 'Ctrl+F', ...yok }), madde('kitap', 'Okuma listesine ekle', () => yap('okumaEkle'), yok), madde('dosya', 'PDF aç ve düzenle', () => yap('pdfAc'), { kisa: 'Ctrl+O' }), madde('yazici', 'Yazdır', () => yap('yazdir'), { kisa: 'Ctrl+P', ...yok }), madde('dosya', 'PDF olarak kaydet', () => yap('pdf'), yok), madde('indir', 'Sayfayı kaydet', () => yap('sayfaKaydet'), { kisa: 'Ctrl+S', ...yok }), madde('kopya', 'Takipsiz bağlantıyı kopyala', () => yap('temizBaglanti'), yok),
      cizgi(),
      anahtarSatiri('VPN (Tor ağı)', { kapali: 'Bütün siteler için açar, sayfalar yavaşlar.', baglaniyor: `Bağlanıyor, %${D.vpn.yuzde}`, bagli: 'Bağlı. Siteler gerçek IP adresini görmez.', hata: 'Bağlanamadı.' }[D.ayarlar.vpn ? D.vpn.ad : 'kapali'], D.ayarlar.vpn, () => P.yap('vpn')),
      madde('kisi', 'Profiller ve hesap', () => yap('profilKutu'), { kisa: D.profil.liste.find((x) => x.id === D.profil.simdi)?.ad }), madde('kure', 'Çalışma alanları', () => window.camAc('alanlar'), { kisa: D.alanlar.find((a) => a.id === D.alan)?.ad }), madde('kalkan', 'Site bilgisi ve izinler', () => window.camAc('site'), yok), madde('yapboz', 'Eklentiler', () => yap('panelAc', 'ayarlar:eklentiler')),
      cizgi(),
      madde('nabiz', 'Görev yöneticisi', () => yap('panelAc', 'gorevler'), { kisa: `${D.bellek.toplam} MB` }), madde('kod', 'Geliştirici araçları', () => yap('gelistirici'), { kisa: 'F12', ...yok }), madde('ayar', 'Ayarlar', () => yap('panelAc', 'ayarlar'))
    ]
  }],
  alanlar: [268, () => {
    const say = (id) => D.sekmeler.filter((s) => s.alan === id && s.url).length
    if (acik.duzen) {
      const a = D.alanlar.find((x) => x.id === acik.duzen)
      if (!a) { acik.duzen = null; return TUR.alanlar[1]() }
      const ad = el('input', { type: 'text', value: a.ad, maxLength: 24, 'aria-label': 'Alan adı' })
      return [kart(el('h3', {}, 'Alanı düzenle'), el('form', { className: 'dikey', onsubmit: (e) => { e.preventDefault(); P.yap('alanDuzenle', { id: a.id, ad: ad.value }); acik.duzen = null; ciz() } }, ad,
        el('div', { className: 'renkler', style: 'padding:4px 0' }, ...Object.entries(RENKLER).map(([id, [t]]) => { const b = el('button', { type: 'button', className: 'renk' + (id === a.renk ? ' acik' : ''), title: t, onclick: () => P.yap('alanDuzenle', { id: a.id, renk: id }) }); renkUygula(id, b); return b })),
        alt2(D.alanlar.length > 1 && isD('Sil', () => yap('alanSil', a.id), 'tehlike'), el('button', { className: 'ana' }, 'Tamam'))))]
    }
    return [...D.alanlar.map((a, i) => {
      const n = el('i', { className: 'alanNokta' }); renkUygula(a.renk, n)
      const m = madde(n, a.ad, () => yap('alanSec', a.id), { kisa: say(a.id) ? `${say(a.id)} sekme` : i < 9 ? `Alt+${i + 1}` : '', acik: a.id === D.alan })
      return el('div', { style: 'display:flex;align-items:center' }, m, dugme('kalem', 'Düzenle', () => { acik.duzen = a.id; ciz() }))
    }), cizgi(), madde('arti', 'Yeni alan', () => P.yap('alanEkle'))]
  }],
  eklentiler: [330, () => [
    ...(D.eklentiler.length ? D.eklentiler.map((e) => {
      const sabit = D.eklentiSabit.includes(e.id)
      const m = madde(el('span', { className: 'simge' }, siteSimge(e.ad, e.simge)), e.ad, () => window.eklentiAc(e.id), { kisa: e.rozet })
      m.oncontextmenu = (o) => { o.preventDefault(); P.yap('eklentiMenu', e.id) }
      return el('div', { style: 'display:flex;align-items:center' }, m, dugme('igne', sabit ? 'Çubuktan kaldır' : 'Çubuğa sabitle', () => P.yap('eklentiSabitle', e.id), 'dugme' + (sabit ? ' acik' : '')), e.ayar && dugme('ayar', 'Eklenti ayarları', () => yap('eklentiAyar', e.id)))
    }) : [kart(el('p', { className: 'aciklama' }, 'Henüz eklenti yok. Mağazada bir eklenti aç, sonra camdaki yapboz düğmesine bas.'))]),
    cizgi(), madde('arti', 'Eklenti mağazasını aç', () => yap('magaza')), madde('ayar', 'Eklentileri yönet', () => yap('panelAc', 'ayarlar:eklentiler'))
  ]],
  site: [324, () => {
    const s = aktif(), guvenli = /^(https|chrome-extension|file):/.test(s.url) && !s.hata
    const izin = D.siteIzin || {}
    return [kart(el('div', {}, el('h3', {}, site(s.url) || s.baslik), el('p', { className: 'aciklama', style: guvenli ? '' : 'color:var(--kotu)' }, /^file:/.test(s.url) ? 'Bu dosya bilgisayarında duruyor.' : guvenli ? 'Bağlantı şifreli.' : 'Bağlantı şifreli değil. Buraya şifre ya da kart bilgisi yazma.'))),
      anahtarSatiri('Reklam engelleme', !D.ayarlar.kalkan ? 'Ayarlardan tümüyle kapatıldı.' : s.kalkansiz ? 'Bu sitede kapalı.' : `Bu sayfada ${s.engellenen} istek engellendi.`, D.ayarlar.kalkan && !s.kalkansiz, () => P.yap('siteKalkani'), !D.ayarlar.kalkan),
      anahtarSatiri('Çerezlere izin ver', !D.ayarlar.cerezEngelle ? 'Çerez engelleme ayarlardan kapatıldı.' : 'Giriş yapabilmek için aç.', !D.ayarlar.cerezEngelle || s.cerezli, () => P.yap('siteCerezi'), !D.ayarlar.cerezEngelle),
      D.vpnKok && !s.pdf && anahtarSatiri('Yalnızca bu siteyi VPN ile aç', D.ayarlar.vpn ? 'VPN zaten bütün siteler için açık. Bu seçim VPN’i kapatınca da geçerli kalır.' : D.vpnSiteler.includes(D.vpnKok) ? `${D.vpnKok} hep Tor ağından açılır.` : 'Öbür siteler normal bağlantıyla kalır. Bu sitede yeniden giriş yapman gerekir.', D.vpnSiteler.includes(D.vpnKok), () => P.yap('vpnSite')),
      ...Object.entries(izin).map(([ad, v]) => anahtarSatiri({ media: 'Kamera ve mikrofon', geolocation: 'Konum', notifications: 'Bildirimler', midi: 'MIDI cihazları', 'clipboard-read': 'Pano', popup: 'Pop-up pencereler' }[ad] || ad.replace(/^openExternal:/, 'Sormadan uygulama açma: '), '', v, (d) => P.yap('siteIzin', { izin: ad, deger: d }))),
      el('div', { style: 'padding:8px' }, isD('Bu sitenin verilerini sil', () => yap('siteVeriSil')), !s.gizli && isD('Siteyi unut', () => yap('siteUnut')))]
  }],
  klasor: [280, ({ ad }) => {
    const l = D.yerImleri.filter((y) => y.klasor === ad || y.klasor?.startsWith(ad + ' / '))
    return l.slice(0, 80).map((y) => madde(el('span', { className: 'simge' }, siteSimge(y.baslik, D.ikonlar[site(y.url)], site(y.url))), y.baslik, () => yap('yeniSekmede', y.url)))
  }],
  not: [0, ({ metin }) => [el('div', { className: 'bildirim', role: 'status' }, metin)]],
  goruntu: [372, ({ resim, ad, olcu }) => [kart(el('img', { className: 'onizleme', src: resim, alt: 'Ekran görüntüsü' }), el('p', { className: 'aciklama' }, `${olcu} olarak kaydedildi: ${ad}`),
    alt2(isD('Panoya kopyala', () => yap('goruntuKopyala')), isD('Klasörde göster', () => yap('goruntuGoster')), isD('Aç', () => yap('goruntuAc'), 'ana')))]],
  kasaKaydet: [340, ({ host, kul, guncelle }) => [kart(el('h3', {}, guncelle ? 'Şifre güncellensin mi?' : 'Şifre kaydedilsin mi?'), el('p', { className: 'aciklama' }, kul ? `${host}, ${kul}` : host),
    alt2(!guncelle && isD('Bu sitede sorma', () => yap('kasaAsla')), isD('Şimdi değil', () => yap('kasaVazgec')), isD(guncelle ? 'Güncelle' : 'Kaydet', () => yap('kasaKaydet'), 'ana')))]],
  kasaSec: [300, ({ liste, yeni }) => [...liste.map((k) => madde('anahtar', k.kul || 'Kullanıcı adı yok', () => yap('kasaDoldur', k.id), { kisa: k.host })), yeni && madde('kalem', 'Güçlü şifre öner', () => yap('kasaOner'))]],
  girisCerez: [380, ({ kok, aile, gecici }) => [gecici ? kart(el('h3', {}, 'Oturumun açık kalsın mı?'), el('p', { className: 'aciklama' }, `Giriş yapabilmen için ${kok} çerezleri şu an çalışıyor. Seçim yapmazsan Pusula kapanınca silinir ve yeniden giriş gerekir.`),
    alt2(isD('Çerezleri engelle', () => yap('girisCerez', { kok })), isD('Açık kalsın', () => yap('girisCerez', { kok, izin: true }), 'ana'))) : kart(el('h3', {}, `${kok} sitesinde oturum açacak mısın?`), el('p', { className: 'aciklama' }, `Çerezler engelli olduğu için burada oturum açılamaz. İzin verirsen ${[kok, ...aile].slice(0, 3).join(', ')}${aile.length > 2 ? ' ve aynı hesabın öbür siteleri' : ''} çerez saklayabilir. Başka sitelerde engel sürer.`),
    alt2(isD('Şimdi değil', () => yap('girisCerez', { kok })), isD('İzin ver', () => yap('girisCerez', { kok, izin: true }), 'ana')))]],
  formSec: [320, ({ liste }) => liste.map((k) => madde('kalem', k.ad, () => yap('formDoldur', k.id), { alt: k.alt }))],
  hareket: [0, ({ metin }) => [el('div', { className: 'bildirim' }, metin)]],
  giris: [330, ({ host, alan }) => {
    const k = el('input', { type: 'text', placeholder: 'Kullanıcı adı', 'aria-label': 'Kullanıcı adı' }), s = el('input', { type: 'password', placeholder: 'Şifre', 'aria-label': 'Şifre' })
    return [kart(el('h3', {}, `${host} giriş istiyor`), alan && el('p', { className: 'aciklama' }, alan), el('form', { className: 'dikey', onsubmit: (e) => { e.preventDefault(); yap('girisYap', { kul: k.value, sifre: s.value }) } }, k, s, alt2(isD('Vazgeç', () => yap('girisYap', null)), el('button', { className: 'ana' }, 'Giriş yap'))))]
  }]
}
function ciz() {
  if (!acik || !D) return
  const [en, icerik] = TUR[acik.tur]
  renkUygula(D.alanlar.find((x) => x.id === D.alan)?.renk)
  const g = acik.en || en
  kutu.style.width = g ? g + 'px' : 'max-content'
  kutu.style.maxHeight = acik.enBoy + 'px'
  const kay = kutu.scrollTop
  kutu.replaceChildren(...[icerik(acik.veri || {})].flat().filter(Boolean))
  kutu.scrollTop = kay
  olc()
}
const olc = () => { if (window.camOlc) return window.camOlc(); if (acik && kutu.childElementCount) P.yap('katmanBoy', { no: acik.no, w: kutu.offsetWidth + 28, h: kutu.offsetHeight + 30 }) }
// Resimler sonradan yüklenince kutu büyür.
new ResizeObserver(olc).observe(kutu)
P.dinle('katman', (k) => { acik = k; if (k) { ciz(); if (k.odak) kutu.querySelector('input[type=text], button:not(:disabled)')?.focus({ focusVisible: false }) } else kutu.replaceChildren() })
P.dinle('durum', (d) => { D = { ...D, ...d }; if (acik && (['menu', 'site', 'alanlar', 'eklentiler'].includes(acik.tur) || (acik.tur === 'eglence' && !acik.ekle) || (acik.tur === 'profil' && !acik.veri.sayfa)) && !(acik.duzen && document.activeElement?.type === 'text' && document.activeElement.value !== D.alanlar.find((a) => a.id === acik.duzen)?.ad)) ciz() })
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if (acik?.tur === 'giris') P.yap('girisYap', null); kapat() }
  if (['ArrowDown', 'ArrowUp'].includes(e.key) && document.activeElement?.type !== 'text') {
    const l = [...kutu.querySelectorAll('button:not(:disabled), input')], i = l.indexOf(document.activeElement)
    e.preventDefault(); l[(i + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length]?.focus()
  }
})
