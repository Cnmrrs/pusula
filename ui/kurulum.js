'use strict'
// İlk açılış ekranı. Ayarlardan yeniden açılabilir, yalnızca aktarma adımı da tek başına açılır.
;(() => {
  let adim = -1, tek = false, tarayicilar = null, sonuc = {}, baslatildi = false
  const kok = $('kurulum')
  const secili = { yerImleri: true, gecmis: true, sikGirilen: true }
  const ADIMLAR = ['merhaba', 'aktar', 'gorunum', 'gizlilik', 'uygulamalar', 'bitti']
  const manzara = window.sahne()
  const bitir = () => { adim = -1; kok.hidden = true; kok.replaceChildren(); P.yap('kurulumBitti'); alanBildir() }
  const git = (n) => { adim = n; ciz() }
  const kutu = (ad, alt, acik, fn) => el('label', { className: 'secenek' }, el('div', {}, el('b', {}, ad), alt && el('small', {}, alt)), el('input', { type: 'checkbox', className: 'anahtar', checked: acik, onchange: (e) => fn(e.target.checked) }))

  const ICERIK = {
    merhaba: () => [el('h1', {}, 'Pusula’ya hoş geldin'), el('p', { className: 'aciklama' }, 'Birkaç adımda kendine göre ayarla. Bir dakika sürer, hepsini sonradan ayarlardan değiştirebilirsin.'), null, 'Başla'],
    aktar: () => {
      if (!tarayicilar) { P.sor('tarayicilar').then((l) => { tarayicilar = l; if (ADIMLAR[adim] === 'aktar') ciz() }); return [el('h1', {}, 'Eski tarayıcından getir'), el('p', { className: 'aciklama' }, 'Bilgisayarındaki tarayıcılar aranıyor.'), null] }
      const secenek = (t) => {
        const s = sonuc[t.id]
        return el('div', { className: 'secenek' }, el('span', { className: 'kare' }, siteSimge(t.ad, t.simge)), el('div', {}, el('b', {}, t.ad), el('small', {}, s ? s.mesaj : t.profil)),
          el('button', { type: 'button', className: 'ikincil', disabled: !!s?.suruyor || !!s?.tamam, onclick: async () => { sonuc[t.id] = { suruyor: true, mesaj: 'Aktarılıyor' }; ciz(); sonuc[t.id] = await P.sor('aktar', { id: t.id, ...secili }); ciz() } }, s?.tamam ? 'Aktarıldı' : 'Aktar'))
      }
      return [el('h1', {}, 'Eski tarayıcından getir'), el('p', { className: 'aciklama' }, tarayicilar.length ? 'Neleri getireceğini seç, sonra tarayıcının yanındaki düğmeye bas. O tarayıcıda hiçbir şey değişmez.' : 'Bu bilgisayarda başka tarayıcı bulunamadı. Yer imlerini dosyadan alabilirsin.'),
        [kutu('Yer imleri', '', secili.yerImleri, (v) => { secili.yerImleri = v }), kutu('Geçmiş', 'En yeni 5.000 kayıt', secili.gecmis, (v) => { secili.gecmis = v }), kutu('En çok girdiğin siteler', 'Başlangıç sayfana eklenir.', secili.sikGirilen, (v) => { secili.sikGirilen = v }), el('div', { style: 'height:8px' }), ...tarayicilar.map(secenek),
          el('div', { className: 'secenek' }, el('span', { className: 'kare' }, ikon('anahtar')), el('div', {}, el('b', {}, 'Şifreler'), el('small', {}, 'Tarayıcılar şifreleri başka programlara kapatır. Eski tarayıcının şifre ayarından CSV olarak dışa aktar, sonra dosyayı burada seç.')), el('button', { type: 'button', className: 'ikincil', onclick: () => P.yap('kasaAktar') }, 'Dosya seç')),
          el('div', { className: 'secenek' }, el('span', { className: 'kare' }, ikon('yildiz')), el('div', {}, el('b', {}, 'Yer imi dosyası'), el('small', {}, 'Herhangi bir tarayıcının dışa aktardığı HTML dosyası')), el('button', { type: 'button', className: 'ikincil', onclick: () => P.yap('aktarHtml') }, 'Dosya seç'))]]
    },
    gorunum: () => {
      const a = D.alanlar.find((x) => x.id === D.alan)
      return [el('h1', {}, 'Görünümünü seç'), el('p', { className: 'aciklama' }, 'Pusula sayfanın üstünde yüzen camdan yönetilir. Nerede duracağını ve rengini seç, sonra ayarlardan değiştirebilirsin.'),
        [duzenSec(), el('div', { className: 'temaSec' }, ...Object.entries(RENKLER).map(([id, [ad]]) => { const b = el('button', { type: 'button', className: 'tema' + (id === a.renk ? ' acik' : ''), onclick: () => P.yap('alanDuzenle', { id: a.id, renk: id }) }, el('i'), el('span', {}, ad)); renkUygula(id, b); return b })), el('div', { style: 'height:6px' }), anahtarliK('cubuk', 'Yer imleri çubuğunu göster', '')]]
    },
    gizlilik: () => {
      const m = dilim(D.motorlar.map((x) => [x.id, x.ad]), D.ayarlar.motor, (deger) => P.yap('ayar', { ad: 'motor', deger }), 'Arama motoru')
      return [el('h1', {}, 'Gizliliğin nasıl olsun?'), el('p', { className: 'aciklama' }, 'Reklam ve çerez engelleme baştan açık gelir.'),
        [anahtarliK('kalkan', 'Reklamları ve izleyicileri engelle', ''), anahtarliK('cerezEngelle', 'Çerezleri engelle', 'Giriş yapacağın sitelerde camdaki site simgesinden izin verirsin.'), anahtarliK('vpn', 'VPN (Tor ağı)', 'IP adresini gizler ama sayfalar yavaşlar. İstediğinde tek tıkla açılır.'), anahtarliK('oneriAc', 'Yazarken arama önerileri', 'Yazdıkların DuckDuckGo’ya gönderilir.'), el('div', { className: 'secenek dik' }, el('b', {}, 'Arama motoru'), m)]]
    },
    uygulamalar: () => [el('h1', {}, 'Eğlence panelinde neler dursun?'), el('p', { className: 'aciklama' }, 'Bunlar sayfanın yanında açılır ve arkada çalışmayı sürdürür. Sonra istediğin siteyi de ekleyebilirsin.'),
      D.eglence.hazir.map((u) => el('label', { className: 'secenek' }, el('span', { className: 'kare' }, u.url ? siteSimge(u.ad) : ikon('oyun')), el('div', {}, el('b', {}, u.ad)), el('input', { type: 'checkbox', className: 'anahtar', checked: D.eglence.liste.some((x) => x.id === u.id), onchange: (e) => P.yap('uygHazir', { id: u.id, acik: e.target.checked }) })))],
    bitti: () => [el('h1', {}, 'Hazırsın'), el('p', { className: 'aciklama' }, 'Birkaç kısayol işini kolaylaştırır.'),
      [el('div', { className: 'ipucu' }, ...[['Cam', 'Üstüne gel, uzasın. Ada tıklayınca adres yazarsın.'], ['Sağ tuşu basılı tut', 'İmlecin çevresinde Halka açılır.'], ['Pencerenin üst kenarı', 'Oraya gelince küçült, büyüt ve kapat düğmeleri çıkar.'], ['Sağ tuşla çiz', 'Sola geri, sağa ileri, aşağı yeni sekme.'], ['Ctrl+Shift+T', 'Kapattığın sekmeyi geri açar.'], ['Ana tarayıcı', 'Ayarlar panelinin en üstünden yapabilirsin.'], ['Menü, Daha', 'Tüm sayfanın görüntüsü, okuma modu, çeviri ve masaüstüne ekleme.']].flatMap(([a, b]) => [el('b', {}, a), el('span', {}, b)]))], 'Gezinmeye başla']
  }
  const anahtarliK = (ad, m, alt) => kutu(m, alt, !!D.ayarlar[ad], (deger) => P.yap('ayar', { ad, deger }))
  let sonAdim = null
  function ciz() {
    if (adim < 0) return
    const ad = ADIMLAR[adim], [h, p, ic, ileri = 'Devam'] = ICERIK[ad]()
    const kay = kok.querySelector('.kurIc')?.scrollTop || 0
    const son = adim === ADIMLAR.length - 1
    const alt = tek ? [el('div', { className: 'bosluk' }), el('button', { type: 'button', className: 'ana', onclick: bitir }, 'Bitti')]
      : [el('div', { className: 'adimlar', 'aria-label': `Adım ${adim + 1} / ${ADIMLAR.length}` }, ...ADIMLAR.map((_, i) => el('i', { className: i <= adim ? 'gecti' : '' }))), el('div', { className: 'bosluk' }),
        adim === 0 ? el('button', { type: 'button', className: 'ikincil', onclick: bitir }, 'Atla') : el('button', { type: 'button', className: 'ikincil', onclick: () => git(adim - 1) }, 'Geri'),
        el('button', { type: 'button', className: 'ana', id: 'kurIleri', onclick: () => (son ? bitir() : git(adim + 1)) }, ileri)]
    kok.replaceChildren(manzara, el('div', { className: 'surukle' }), el('section', { className: 'kurKart' }, el('div', { className: 'dikey', style: 'gap:12px' }, h, p), ic && el('div', { className: 'kurIc' }, ...ic), el('div', { className: 'kurAlt' }, ...alt)))
    kok.hidden = false
    camla(kok.querySelector('.kurKart'), 46, 30)
    if (sonAdim === ad) { const k = kok.querySelector('.kurIc'); if (k) k.scrollTop = kay } else kok.querySelector('.ana')?.focus({ focusVisible: false })
    sonAdim = ad
    alanBildir()
  }
  window.kurulumAc = (ad) => { tek = !!ad; tarayicilar = null; sonuc = {}; sonAdim = null; git(ad ? ADIMLAR.indexOf(ad) : 0) }
  let anahtar = ''
  window.kurulumCiz = () => {
    if (!baslatildi) { baslatildi = true; if (!D.kurulum) return window.kurulumAc() }
    if (adim < 0) return
    const a = JSON.stringify([D.ayarlar, D.alanlar, D.eglence.liste.length, D.motorlar.length])
    if (a !== anahtar) { anahtar = a; ciz() }
  }
})()
