'use strict'
// Sol kenardaki araç panelleri.
let panelAnahtar = ''
let panelAlt = {}
function panelAc(ad) {
  let [asil, alt] = String(ad || '').split(':')
  if (asil === 'eglence' && alt === 'ekle') { ekleAcik = true; if (D?.eglence.acik) { P.yap('uygAc', null); D.eglence.acik = null } }
  else if (asil === 'eglence') return P.yap('eglenceMenu')
  if (alt) panelAlt = { ...panelAlt, [asil]: alt }
  eglenceAcik = asil === 'eglence'
  ad = panel = eglenceAcik ? null : asil || null
  $('panel').hidden = !ad
  panelAnahtar = ''
  if (!D) return
  if (!eglenceAcik) { ekleAcik = false; sonUyg = null; if (D.eglence.acik && !yuzenUyg()) { P.yap('uygAc', null); D.eglence.acik = null } }
  uygCiz()
  panelCiz(); cubuguCiz(); alanBildir()
}
function satir(baslik, alt, tikla, simge, ...son) {
  return el('div', { className: 'satir' }, el('button', { title: alt, onclick: tikla }, simge && el('span', { className: 'simge' }, simge), el('div', {}, el('strong', {}, baslik), alt && el('small', {}, alt))), ...son)
}
const urlSimge = (url, ad) => siteSimge(ad || site(url), D.ikonlar[site(url)], site(url))
const bos = (m) => el('p', { className: 'bos' }, m)
const gunAdi = (t) => new Date(t).toLocaleDateString('tr', { day: 'numeric', month: 'long', weekday: 'long' })
const saatAdi = (t) => new Date(t).toLocaleTimeString('tr', { hour: '2-digit', minute: '2-digit' })
const mb = (b) => (b < 1048576 ? Math.ceil(b / 1024).toLocaleString('tr') + ' KB' : (b / 1048576).toLocaleString('tr', { maximumFractionDigits: 1 }) + ' MB')
// Arama kutulu liste. Yeniden çizimde yazılan metin ve odak korunur.
function aramali(ic, id, yerTutucu, doldur, ...ust) {
  const eski = $(id), q = eski?.value || '', odak = document.activeElement === eski && eski, kay = ic.scrollTop
  const liste = el('div')
  const ara = el('input', { id, type: 'text', value: q, placeholder: yerTutucu, 'aria-label': yerTutucu, oninput: () => doldur(liste, ara.value) })
  ic.replaceChildren(ara, ...ust.filter(Boolean), liste)
  Promise.resolve(doldur(liste, q)).then(() => { ic.scrollTop = kay })
  if (odak) { ara.focus(); ara.setSelectionRange(q.length, q.length) }
}
const sekmeli = (secenekler, secili, sec) => dilim(secenekler, secili, (id) => { sec(id); panelAnahtar = ''; panelCiz() }, 'Bölüm', ' sekmeli')

const PANEL = {
  sekmeler: ['Sekmeler', () => [D.aktif, D.alan, D.alanlar, D.digerPen, D.sekmeler.map((s) => [s.id, sekmeAdi(s), s.uykuda, s.url, s.alan, s.ikon, s.sabit])], (ic) => {
    aramali(ic, 'sekmeAra', `${D.sekmeler.length} sekmede ara`, (liste, q) => {
      const k = kucuk(q), l = D.sekmeler.filter((s) => kucuk(`${sekmeAdi(s)} ${s.url}`).includes(k)), c = []
      for (const [ad, b] of [['Sabitlenenler', l.filter((s) => s.sabit)], ...D.alanlar.map((a) => [a.ad, l.filter((s) => s.alan === a.id && !s.sabit)])]) {
        if (!b.length) continue
        c.push(el('h3', { className: 'baslik' }, ad))
        for (const s of b) {
          const r = satir(sekmeAdi(s), s.uykuda ? `Uykuda, ${site(s.url)}` : site(s.url) || 'Boş sekme', () => P.yap('sekmeSec', s.id), s.gizli ? ikon('maske') : s.url ? siteSimge(site(s.url), s.ikon) : ikon('arti'), s.url && dugme('igne', s.sabit ? 'Sabitlemeyi kaldır' : 'Sabitle', () => P.yap('sekmeSabitle', s.id)), dugme('kapat', 'Sekmeyi kapat', () => P.yap('sekmeKapat', s.id)))
          r.classList.toggle('burada', s.id === D.aktif); r.classList.toggle('uykuda', s.uykuda); c.push(r)
        }
      }
      for (const p of D.digerPen || []) {
        const b = p.sekmeler.filter((s) => kucuk(`${sekmeAdi(s)} ${s.url}`).includes(k))
        if (b.length) c.push(el('h3', { className: 'baslik' }, 'Başka pencere'), ...b.map((s) => { const r = satir(sekmeAdi(s), site(s.url) || 'Boş sekme', () => P.yap('sekmeSec', s.id), s.url ? siteSimge(site(s.url), s.ikon) : ikon('arti'), dugme('kapat', 'Sekmeyi kapat', () => P.yap('sekmeKapat', s.id))); r.classList.toggle('uykuda', s.uykuda); return r }))
      }
      liste.replaceChildren(...(c.length ? c : [bos('Eşleşen sekme yok.')]))
    }, el('div', { className: 'panelUst' }, el('button', { className: 'ikincil', onclick: () => P.yap('hepsiniUyut') }, 'Arka plandakileri uyut'), el('button', { className: 'ikincil', onclick: () => P.yap('kapananAc') }, 'Kapatılanı aç')))
  }],
  yerimleri: ['Yer imleri', () => [D.yerImiSurum, D.okuma, panelAlt], (ic) => {
    const secili = panelAlt.yerimleri || 'imler'
    const ust = sekmeli([['imler', 'Yer imleri'], ['okuma', 'Okuma listesi']], secili, (x) => { panelAlt = { ...panelAlt, yerimleri: x } })
    if (secili === 'okuma') {
      ic.replaceChildren(ust, el('div', { className: 'panelUst' }, el('button', { className: 'ikincil', onclick: () => P.yap('okumaEkle') }, 'Bu sayfayı ekle')),
        ...(D.okuma.length ? D.okuma.map((o) => { const r = satir(o.baslik, site(o.url), () => P.yap('okumaAc', o.url), urlSimge(o.url), dugme('onay', o.okundu ? 'Okunmadı yap' : 'Okundu yap', () => P.yap('okumaIsaret', o.url)), dugme('kapat', 'Listeden çıkar', () => P.yap('okumaSil', o.url))); r.classList.toggle('uykuda', o.okundu); return r }) : [bos('Sonra okumak istediğin sayfaları buraya ekle.')]))
      return
    }
    aramali(ic, 'imAra', 'Yer imlerinde ara', (liste, q) => {
      const k = kucuk(q), gruplar = new Map([['', []]])
      for (const y of D.yerImleri) if (kucuk(`${y.baslik} ${y.url} ${y.klasor || ''}`).includes(k)) { const g = y.klasor || ''; if (!gruplar.has(g)) gruplar.set(g, []); gruplar.get(g).push(y) }
      const c = []
      let n = 0
      for (const [g, l] of gruplar) {
        if (!l.length) continue
        if (g) c.push(el('h3', { className: 'baslik' }, g))
        for (const y of l) { if (++n > 400) break; c.push(satir(y.baslik, site(y.url), () => P.yap('yeniSekmede', y.url), urlSimge(y.url, y.baslik), dugme('kalem', 'Düzenle', (e) => imDuzenle(e.currentTarget.closest('.satir'), y)), dugme('cop', 'Yer imini sil', () => P.yap('yerImiSil', y.url)))) }
      }
      if (n > 400) c.push(bos(`${n - 400} yer imi daha var. Bulmak için ara.`))
      liste.replaceChildren(...(c.length ? c : [bos(q ? 'Eşleşen yer imi yok.' : 'Henüz yer imi yok. Bir sayfadayken adresin yanındaki yıldıza bas.')]))
    }, ust)
    ic.prepend(ust)
    ic.append(el('div', { className: 'panelUst', style: 'padding-top:14px' }, el('button', { className: 'ikincil', onclick: () => P.yap('aktarHtml') }, 'Dosyadan al'), el('button', { className: 'ikincil', onclick: () => P.yap('yerImiVer') }, 'Dosyaya kaydet')))
  }],
  notlar: ['Notlar', () => [D.notlar.map((n) => n.id), aktif().url], (ic) => {
    const s = aktif()
    const kart = (n) => el('div', { className: 'notKart' }, el('textarea', { value: n.metin, placeholder: 'Bir şey yaz', 'aria-label': 'Not', onchange: (e) => P.yap('notYaz', { id: n.id, metin: e.target.value }), oninput: (e) => { clearTimeout(e.target.z); e.target.z = setTimeout(() => P.yap('notYaz', { id: n.id, metin: e.target.value }), 500) } }),
      el('div', {}, el('button', { title: n.url || '', onclick: () => n.url && P.yap('yeniSekmede', n.url) }, n.url ? n.baslik || site(n.url) : gunAdi(n.zaman)), dugme('kopya', 'Kopyala', () => P.yap('kopyala', n.metin)), dugme('cop', 'Notu sil', () => P.yap('notSil', n.id))))
    const burada = D.notlar.filter((n) => n.url && n.url === s.url), diger = D.notlar.filter((n) => !burada.includes(n))
    ic.replaceChildren(el('div', { className: 'panelUst' }, el('button', { className: 'ana', onclick: () => P.yap('notEkle', {}) }, 'Yeni not'), s.url && !s.gizli && el('button', { className: 'ikincil', onclick: () => P.yap('notEkle', { sayfa: true }) }, 'Bu sayfaya not')),
      ...(burada.length ? [el('h3', { className: 'baslik' }, 'Bu sayfada'), ...burada.map(kart)] : []),
      ...(diger.length ? [el('h3', { className: 'baslik' }, burada.length ? 'Diğer notlar' : 'Notların'), ...diger.map(kart)] : []),
      ...(D.notlar.length ? [] : [bos('Henüz not yok. Sayfada seçtiğin metni sağ tıklayıp da nota ekleyebilirsin.')]))
    if (notOdak) { notOdak = false; ic.querySelector('textarea')?.focus() }
  }],
  sifreler: ['Şifreler', () => [panelAlt.sifreEkle, panelAlt.sifreler, panelAlt.kimlik], async (ic) => {
    const ust = sekmeli([['liste', 'Şifreler'], ['bilgi', 'Bilgilerim']], panelAlt.sifreler || 'liste', (x) => { panelAlt = { ...panelAlt, sifreler: x, kimlik: null } })
    if (panelAlt.sifreler === 'bilgi') {
      const l = await P.sor('kimlikler')
      if (panel !== 'sifreler') return
      const sec = panelAlt.kimlik, git = (id) => { panelAlt = { ...panelAlt, kimlik: id }; panelAnahtar = ''; panelCiz() }
      return ic.replaceChildren(ust, el('p', { className: 'aciklama', style: 'margin:0 8px 12px' }, 'Bir formda ad ya da adres kutusuna basınca Pusula bunları önerir. Sen seçmeden hiçbir siteye gitmez. Kart numarası saklanmaz.'),
        ...(sec ? [kimlikFormu(l.find((x) => x.id === sec) || {}, () => git(null))] : [el('div', { className: 'panelUst' }, el('button', { className: 'ana', onclick: () => git('yeni') }, 'Bilgi ekle')),
          ...(l.length ? l.map((k) => satir([k.ad, k.soyad].filter(Boolean).join(' ') || k.eposta || k.adres, [k.adres, k.ilce, k.sehir].filter(Boolean).join(', ') || k.eposta || k.tel, () => git(k.id), ikon('kalem'), dugme('cop', 'Sil', () => P.yap('kimlikSil', k.id)))) : [bos('Henüz bilgi yok.')])]))
    }
    const k = await P.sor('kasa')
    if (panel !== 'sifreler') return
    const form = panelAlt.sifreEkle && sifreFormu()
    aramali(ic, 'sifreAra', `${k.liste.length} kayıtta ara`, (liste, q) => {
      const l = k.liste.filter((x) => kucuk(`${x.host} ${x.kul}`).includes(kucuk(q))).sort((a, b) => !!b.sizdi - !!a.sizdi)
      liste.replaceChildren(...(l.length ? l.map((x) => {
        const r = satir(x.host, x.kul || 'Kullanıcı adı yok', () => P.yap('yeniSekmede', x.koken), urlSimge(x.koken), x.sizdi > 0 && el('span', { className: 'sizdiE', title: `Bu şifre sızıntı listelerinde ${x.sizdi.toLocaleString('tr')} kez görülmüş. Sitede şifreni değiştir.` }, 'Sızmış'),
          dugme('goz', 'Şifreyi göster', async () => { const s = await P.sor('kasaGoster', x.id); if (!s) return; const y = r.querySelector('small'); y.textContent = s; y.style.userSelect = 'text'; setTimeout(() => { y.textContent = x.kul || 'Kullanıcı adı yok' }, 12000) }),
          dugme('kopya', 'Şifreyi kopyala', () => P.yap('kasaKopyala', x.id)), dugme('cop', 'Kaydı sil', () => P.yap('kasaSil', x.id)))
        return r
      }) : [bos(q ? 'Eşleşen kayıt yok.' : 'Bir siteye giriş yaptığında Pusula şifreni kaydetmeyi önerir.')]))
    }, el('p', { className: 'aciklama', style: 'margin:0 8px 12px' }, k.hello ? 'Şifreler Windows hesabınla şifrelenir ve Windows Hello ile açılır.' : 'Şifreler Windows hesabınla şifrelenir. Bu bilgisayarda Windows Hello kurulu olmadığı için ek onay istenmez.'),
    el('div', { className: 'panelUst' }, el('button', { className: 'ikincil', onclick: () => { panelAlt = { ...panelAlt, sifreEkle: !panelAlt.sifreEkle }; panelAnahtar = ''; panelCiz() } }, 'Şifre ekle'), el('button', { className: 'ikincil', onclick: () => P.yap('kasaAktar') }, 'CSV dosyasından al'), k.liste.length > 0 && el('button', { className: 'ikincil', title: 'Şifren gönderilmez. Yalnızca özetinin ilk 5 harfi sorulur.', onclick: () => P.yap('sizintiBak') }, 'Sızıntı ara')), k.liste.some((x) => x.sizdi) && el('p', { className: 'aciklama sizdi', style: 'margin:0 8px 10px' }, `${k.liste.filter((x) => x.sizdi).length} şifren sızmış. O sitelere girip şifreni değiştir.`), form)
    ic.prepend(ust)
  }],
  gecmis: ['Geçmiş', () => 0, (ic) => aramali(ic, 'gecmisAra', 'Geçmişte ara', async (liste, q) => {
    const l = await P.sor('gecmis', q), c = []
    let gun = ''
    for (const g of l) {
      const bu = gunAdi(g.zaman)
      if (bu !== gun) { gun = bu; c.push(el('h3', { className: 'baslik' }, bu)) }
      c.push(satir(g.baslik || site(g.url), `${saatAdi(g.zaman)}  ${site(g.url)}`, () => P.yap('yeniSekmede', g.url), urlSimge(g.url), dugme('kapat', 'Geçmişten sil', () => P.yap('gecmisSil', { zaman: g.zaman, url: g.url }))))
    }
    liste.replaceChildren(...(c.length ? c : [bos(q ? 'Eşleşen sayfa yok.' : 'Geçmiş boş.')]))
  }, el('div', { className: 'panelUst' }, el('button', { className: 'ikincil', onclick: () => { panelAlt = { ...panelAlt, ayarlar: 'gizlilik' }; panelAc('ayarlar') } }, 'Tarama verilerini sil')))],
  indirilenler: ['İndirilenler', () => D.indirmeler, (ic) => ic.replaceChildren(...(D.indirmeler.length ? [el('div', { className: 'panelUst' }, el('button', { className: 'ikincil', onclick: () => P.yap('indirmeTemizle') }, 'Listeyi temizle')), ...D.indirmeler.map((i) => {
    const suruyor = i.durum === 'suruyor'
    const alt = { suruyor: (i.bekliyor ? 'Duraklatıldı, ' : '') + (i.toplam ? `${mb(i.alinan)} / ${mb(i.toplam)}` : mb(i.alinan)), bitti: `${mb(i.alinan)}, ${site(i.url) || 'yerel'}`, iptal: 'İptal edildi', hata: 'İndirilemedi' }[i.durum]
    const r = satir(i.ad, alt, () => P.yap('indirmeAc', i.id), ikon('dosya'), ...(suruyor ? [dugme(i.bekliyor ? 'oynat' : 'duraklat', i.bekliyor ? 'Sürdür' : 'Duraklat', () => P.yap('indirmeDurakla', i.id), 'dugme hep'), dugme('kapat', 'İptal et', () => P.yap('indirmeIptal', i.id), 'dugme hep')] : i.durum === 'bitti' ? [dugme('klasor', 'Klasörde göster', () => P.yap('indirmeGoster', i.id), 'dugme hep')] : i.url ? [dugme('yenile', 'Yeniden indir', () => P.yap('indirmeYenile', i.id), 'dugme hep')] : []))
    if (suruyor && i.toplam) r.querySelector('div').append(el('progress', { max: i.toplam, value: i.alinan }))
    return r
  })] : [bos('Henüz indirilen dosya yok.')]))],
  fiyat: ['Fiyat takibi', () => D.fiyat, (ic) => ic.replaceChildren(
    el('p', { className: 'aciklama', style: 'margin:0 8px 12px' }, 'Pusula açıkken fiyatlara 6 saatte bir bakılır, düşünce haber verilir.'),
    el('div', { className: 'panelUst' }, el('button', { className: 'ikincil', disabled: !aktif()?.url, onclick: () => P.yap('fiyatEkle') }, 'Açık sayfadaki ürünü ekle'), D.fiyat.length > 0 && el('button', { className: 'ikincil', onclick: () => P.yap('fiyatBak') }, 'Şimdi bak')),
    ...(D.fiyat.length ? D.fiyat.map((u) => {
      const f = u.fiyat - u.ilk, r = satir(u.ad, `${site(u.url)}, ${u.bakiliyor ? 'bakılıyor' : u.hata ? 'fiyat okunamadı, sayfaya bak' : 'son bakış ' + saatAdi(u.zaman)}`, () => P.yap('fiyatAc', u.id), urlSimge(u.url), dugme('yenile', 'Şimdi bak', () => P.yap('fiyatBak', u.id)), dugme('cop', 'Takibi bırak', () => P.yap('fiyatSil', u.id)))
      r.classList.add('fiyatS')
      r.querySelector('div').append(el('span', { className: 'fiyatD' }, el('b', { className: f < -0.005 ? 'dustu' : f > 0.005 ? 'cikti' : '' }, u.yazi), Math.abs(f) > 0.005 && el('s', {}, u.ilkYazi), u.enAz < u.fiyat - 0.005 && el('small', {}, `en düşük ${u.enAzYazi}`)))
      return r
    }) : [bos('Bir ürünün sayfasını aç, sonra yukarıdaki düğmeye bas.')]))],
  gorevler: ['Görev yöneticisi', () => [D.bellek.toplam], async (ic) => {
    const l = await P.sor('gorevler')
    if (panel !== 'gorevler') return
    const kay = ic.scrollTop
    ic.replaceChildren(el('p', { className: 'aciklama', style: 'margin:0 8px 10px' }, `Toplam ${D.bellek.toplam} MB, sınır ${D.bellek.sinir} MB. Arkadaki sekmeler açık kalır, boş duran bellekleri RAM’den çekilir.`),
      ...l.map((g) => satir(g.ad, `${g.mb} MB, işlemci %${g.islemci}`, () => g.sekme && P.yap('sekmeSec', g.sekme), ikon(g.sekme ? 'kure' : 'nabiz'), g.sekme && g.sekme !== D.aktif && dugme('ay2', 'Uyut', () => P.yap('sekmeUyut', g.sekme), 'dugme hep'))))
    ic.scrollTop = kay
  }],
  ayarlar: ['Ayarlar', () => [D.ayarlar, D.eklentiler, D.alanlar, D.alan, panelAlt, D.motorlar.length, D.siteUyg, D.guncel], (ic) => { const kay = ic.scrollTop; ic.replaceChildren(...grupla(ayarlarIcerigi())); ic.scrollTop = kay }]
}
IKON.ay2 = 'M19 14.500A8 8 0 0 1 9.500 5a7.500 7.500 0 1 0 9.500 9.500z'
let notOdak = false

function panelCiz() {
  if (!panel || kayanBasili) return
  const [ad, anahtarla, ciz] = PANEL[panel]
  $('panelAd').textContent = ad
  const anahtar = panel + JSON.stringify(anahtarla())
  if (anahtar === panelAnahtar) return
  if (panel === 'notlar' && panelAnahtar.startsWith('notlar')) notOdak = true
  panelAnahtar = anahtar
  ciz($('panelIc'))
}
function imDuzenle(r, y) {
  const ad = el('input', { type: 'text', value: y.baslik, 'aria-label': 'Ad' }), url = el('input', { type: 'text', value: y.url, 'aria-label': 'Adres' })
  const kl = el('input', { type: 'text', value: y.klasor || '', placeholder: 'Klasör (boş: çubukta görünür)', 'aria-label': 'Klasör', list: 'klasorler' })
  r.replaceWith(el('form', { className: 'kartForm', onsubmit: (e) => { e.preventDefault(); P.yap('yerImiDuzenle', { eski: y.url, baslik: ad.value, url: url.value, klasor: kl.value }) } }, ad, url, kl,
    el('datalist', { id: 'klasorler' }, ...[...new Set(D.yerImleri.map((x) => x.klasor).filter(Boolean))].map((k) => el('option', { value: k }))), el('button', { className: 'ana' }, 'Kaydet')))
  ad.focus()
}
const BILGI = [['ad', 'Ad'], ['soyad', 'Soyad'], ['eposta', 'E-posta'], ['tel', 'Telefon'], ['adres', 'Adres'], ['ilce', 'İlçe'], ['sehir', 'Şehir'], ['posta', 'Posta kodu'], ['ulke', 'Ülke'], ['sirket', 'Şirket']]
function kimlikFormu(k, bitti) {
  const g = BILGI.map(([id, ad]) => el('input', { type: 'text', value: k[id] || '', placeholder: ad, 'aria-label': ad, name: id }))
  return el('form', { className: 'kartForm', onsubmit: (e) => { e.preventDefault(); P.yap('kimlikKaydet', { id: k.id, ...Object.fromEntries(g.map((x) => [x.name, x.value])) }); bitti() } }, ...g, el('button', { className: 'ana' }, 'Kaydet'), el('button', { type: 'button', className: 'ikincil', onclick: bitti }, 'Vazgeç'))
}
function sifreFormu() {
  const s = aktif()
  const url = el('input', { type: 'text', value: s.url ? site(s.url) : '', placeholder: 'ornek.com', 'aria-label': 'Site', required: true })
  const kul = el('input', { type: 'text', placeholder: 'Kullanıcı adı ya da e-posta', 'aria-label': 'Kullanıcı adı' }), sif = el('input', { type: 'password', placeholder: 'Şifre', 'aria-label': 'Şifre', required: true })
  return el('form', { className: 'kartForm', onsubmit: (e) => { e.preventDefault(); panelAlt = { ...panelAlt, sifreEkle: false }; P.yap('kasaEkle', { url: url.value, kul: kul.value, sifre: sif.value }) } }, url, kul, sif, el('button', { className: 'ana' }, 'Kaydet'))
}

// ---------- Ayarlar ----------
const anahtarli = (ad, metin, alt) => el('label', { className: 'ayar' }, el('span', {}, metin, alt && el('small', {}, alt)), el('input', { type: 'checkbox', className: 'anahtar', checked: !!D.ayarlar[ad], onchange: (e) => { const deger = e.target.checked; setTimeout(() => P.yap('ayar', { ad, deger }), 210) } }))
function secimli(ad, metin, alt, secenekler, donustur = (x) => x) {
  const s = dilim(secenekler, String(D.ayarlar[ad]), (deger) => P.yap('ayar', { ad, deger: donustur(deger) }), metin)
  return el('div', { className: 'ayar dik' }, el('span', {}, metin, alt && el('small', {}, alt)), s)
}
// Başlıkların altındaki satırlar tek cam parçada toplanır.
function grupla(l) {
  const c = []
  let g = null
  for (const e of l.flat().filter(Boolean)) {
    if (e.matches?.('h3')) { g = el('div', { className: 'grup' }); c.push(e, g) } else if (g) g.append(e); else c.push(e)
  }
  return c
}
const renkSec = (secili, sec) => el('div', { className: 'renkler' }, ...Object.entries(RENKLER).map(([id, [ad]]) => { const b = el('button', { type: 'button', className: 'renk' + (id === secili ? ' acik' : ''), title: ad, 'aria-label': ad, onclick: () => sec(id) }); renkUygula(id, b); return b }))
const isDugme = (metin, fn, sinif = 'ikincil') => el('button', { type: 'button', className: sinif, onclick: fn }, metin)
const ayarSatiri = (metin, alt, ...son) => el('div', { className: 'ayar' }, el('span', {}, metin, alt && el('small', {}, alt)), ...son)
// Damla ya da Mercek. Küçük resimler gerçek yerleşimi gösterir.
const DUZEN = [['damla', 'Damla', 'Altta yüzen, üstüne gelince uzayan tek damla.', [[60, 74, 40, 12], [42, 74, 11, 11], [107, 74, 11, 11]]], ['mercek', 'Mercek', 'Solda dizili sekmeler, imlecin altında büyür.', [[8, 14, 12, 12], [8, 30, 17, 17], [8, 51, 12, 12], [8, 69, 12, 17]]]]
const duzenSec = () => el('div', { className: 'duzenler' }, ...DUZEN.map(([id, ad, alt, l]) => {
  const r = svgEl('svg', { viewBox: '0 0 160 92', 'aria-hidden': 'true' })
  for (const [x, y, w, h] of l) r.append(svgEl('rect', { x, y, width: w, height: h, rx: Math.min(w, h) / 2 }))
  const b = el('button', { type: 'button', className: 'duzen' + (D.ayarlar.duzen === id ? ' acik' : ''), onclick: () => P.yap('ayar', { ad: 'duzen', deger: id }) }, r, el('b', {}, ad), el('small', {}, alt))
  b.setAttribute('aria-pressed', D.ayarlar.duzen === id); return b
}))
// Gizlilik özeti: yedi günün çubukları ve en çok engellenen izleyiciler
function ozetKutu() {
  const k = el('div', { className: 'ozet' })
  P.sor('ozet').then((o) => {
    if (!o) return
    const en = Math.max(1, ...o.gunler.map((g) => g.n)), sayi = (n) => n.toLocaleString('tr')
    k.replaceChildren(el('b', { className: 'ozetSay' }, sayi(o.toplam)), el('span', {}, o.toplam ? `reklam ve izleyici isteği engellendi. ${o.cesit ? o.cesit + ' farklı yerden geldiler.' : ''}` : 'Henüz engellenen bir şey yok. Gezdikçe burada görünür.'),
      el('div', { className: 'ozetGun' }, ...o.gunler.map((g, i) => el('div', { title: `${new Date(g.ad + 'T12:00').toLocaleDateString('tr', { weekday: 'long' })}: ${sayi(g.n)}` }, el('i', { style: `height:${g.n ? Math.max(4, Math.round(g.n / en * 54)) : 2}px`, className: i === 6 ? 'bugun' : '' }), el('small', {}, new Date(g.ad + 'T12:00').toLocaleDateString('tr', { weekday: 'short' }))))),
      ...o.kim.map(([ad, n]) => el('div', { className: 'ozetKim' }, el('span', {}, ad), el('b', {}, sayi(n)))))
  })
  return k
}
function yedekKutu() {
  const k = el('div', { className: 'yedekler' })
  P.sor('yedekler').then((l) => k.replaceChildren(...(l?.length ? l.slice(0, 5).map((y) => satir(new Date(y.zaman).toLocaleString('tr', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }), `${y.yerImi} yer imi, ${y.not} not${y.sifre ? ', şifreler' : ''}`, () => P.yap('yedekDon', y.ad), ikon('klasor'), dugme('geri', 'Bu yedeğe dön', () => P.yap('yedekDon', y.ad), 'dugme hep'))) : [bos('Henüz yedek yok. İlki birazdan kendiliğinden alınır.')])))
  return k
}
function guncelSatir() {
  const g = D.guncel
  if (!g.paketli) return ['Bu kopya klasörden çalışıyor, kendiliğinden güncellenmez.', isDugme('Neler yeni', () => P.yap('yeniliklerAc'))]
  if (g.asama === 'hazir') return [`Yeni sürüm ${g.yeni} hazır.`, isDugme('Yeniden başlat', () => P.yap('guncelleKur'), 'ana')]
  if (g.asama === 'iniyor') return [`Yeni sürüm ${g.yeni} iniyor, %${g.yuzde}.`]
  return ['Yeni sürümler kendiliğinden iner, Pusula kapanınca kurulur.', isDugme('Neler yeni', () => P.yap('yeniliklerAc')), isDugme('Şimdi bak', () => P.yap('guncelleBak'))]
}
function ayarlarIcerigi() {
  const sec = panelAlt.ayarlar || 'genel'
  const ust = sekmeli([['genel', 'Genel'], ['gizlilik', 'Gizlilik'], ['hareketler', 'Hareketler'], ['eklentiler', 'Eklentiler']], sec, (x) => { panelAlt = { ...panelAlt, ayarlar: x } })
  const h = (m) => el('h3', { className: 'baslik' }, m)
  if (sec === 'hareketler') return [ust, ...hareketIcerigi(h)]
  if (sec === 'eklentiler') {
    return [ust, el('div', { className: 'panelUst' }, isDugme('Chrome Web Mağazası', () => P.yap('magaza'), 'ana')),
      ...(D.eklentiler.length ? D.eklentiler.map((e) => satir(e.ad, `Sürüm ${e.surum}`, () => P.yap('eklentiAyar', e.id), ikon('yapboz'), e.ayar && dugme('ayar', 'Eklenti ayarları', () => P.yap('eklentiAyar', e.id), 'dugme hep'), dugme('cop', 'Eklentiyi kaldır', () => P.yap('eklentiKaldir', e.id), 'dugme hep')))
        : [bos('Henüz eklenti yok. Mağazada bir eklenti aç, sonra camdaki yapboz düğmesine bas.')]),
      bos('Her eklenti RAM kullanır ve bazıları bu tarayıcıda çalışmayabilir. Gizli sekmelerde eklentiler kapalıdır.')]
  }
  if (sec === 'gizlilik') {
    const aralik = { value: '3600000' }, aralikSec = dilim([['3600000', 'Son saat'], ['86400000', '24 saat'], ['604800000', '7 gün'], ['0', 'Hepsi']], aralik.value, (v) => { aralik.value = v }, 'Zaman aralığı')
    const kutu = (ad, alt, acik = true) => { const k = el('input', { type: 'checkbox', className: 'anahtar', checked: acik }); return [k, el('label', { className: 'ayar' }, el('span', {}, ad, alt && el('small', {}, alt)), k)] }
    const [g, g2] = kutu('Geçmiş'), [i, i2] = kutu('İndirme listesi', 'Dosyalar silinmez.'), [c, c2] = kutu('Çerezler ve site verileri', 'Sitelerden ve uygulamalardan çıkış yapılır. Zamana bakılmaz, hepsi silinir.', false), [o, o2] = kutu('Önbellek', 'Zamana bakılmaz, hepsi silinir.')
    return [ust, h('Bu hafta'), ozetKutu(), h('Koruma'), anahtarli('kalkan', 'Tüm reklamları engelle', 'İzleyiciler ve çerez uyarıları da engellenir.'), anahtarli('popupEngel', 'Pop-up pencereleri engelle', 'Sen tıklamadan açılan pencereler durdurulur.'), anahtarli('cerezEngelle', 'Tüm çerezleri engelle', 'Giriş yapacağın sitede camdaki site simgesinden izin ver.'), anahtarli('vpn', 'VPN (Tor ağı)', 'IP adresini gizler. Sayfalar yavaşlar, bazı siteler açılmaz.'),
      h('Yalnızca VPN ile açılan siteler'), ...(D.vpnSiteler.length ? D.vpnSiteler.map((k) => satir(k, 'Hep Tor ağından açılır', () => P.yap('yeniSekmede', 'https://' + k), ikon('kalkan'), dugme('cop', 'Listeden çıkar', () => P.yap('vpnSite', k), 'dugme hep'))) : [bos('Bir siteyi eklemek için onu aç, camdaki site simgesine bas ve “Yalnızca bu siteyi VPN ile aç” seçeneğini aç.')]),
      anahtarli('oneriAc', 'Yazarken arama önerileri', 'Adres satırına yazdıkların DuckDuckGo’ya gönderilir.'), anahtarli('cikistaSil', 'Kapatınca verileri sil', 'Geçmiş, çerezler ve önbellek silinir.'),
      h('Şifreler'), anahtarli('sifreOner', 'Şifre kaydetmeyi öner'), anahtarli('sizintiBak', 'Sızan şifreleri bildir', 'Haftada bir haveibeenpwned.com listesinde aranır. Şifren gönderilmez, yalnızca özetinin ilk 5 harfi sorulur.'), anahtarli('formDoldur', 'Formlarda bilgilerimi öner', 'Ad, adres ve iletişim bilgilerini Şifreler panelinden eklersin.'), anahtarli('kasaKilit', 'Şifre kullanırken Windows Hello iste', 'Onay 5 dakika geçerli kalır.'),
      h('Verileri sil'), el('div', { className: 'ayar dik' }, el('span', {}, 'Zaman aralığı'), aralikSec), g2, i2, c2, o2, el('div', { style: 'padding:8px' }, isDugme('Seçilenleri sil', () => P.yap('verileriSil', { sure: Number(aralik.value), gecmis: g.checked, indirme: i.checked, cerez: c.checked, onbellek: o.checked }), 'tehlike'))]
  }
  const a = D.alanlar.find((x) => x.id === D.alan)
  const ozelAd = el('input', { type: 'text', placeholder: 'Ad', 'aria-label': 'Motor adı', required: true }), ozelUrl = el('input', { type: 'text', placeholder: 'https://ornek.com/ara?q=%s', 'aria-label': 'Arama adresi', required: true })
  const ozel = el('form', { className: 'kartForm', hidden: true, onsubmit: (e) => { e.preventDefault(); P.yap('motorEkle', { ad: ozelAd.value, url: ozelUrl.value }) } }, ozelAd, ozelUrl, el('small', { className: 'aciklama' }, 'Aranan metnin geleceği yere %s yaz.'), el('button', { className: 'ana' }, 'Ekle'))
  return [ust, h('Ana tarayıcı'), el('div', { className: 'varsayilan' }, el('p', {}, D.varsayilan ? 'Pusula ana tarayıcın. Başka programlardaki bağlantılar burada açılır.' : 'Başka programlarda tıkladığın bağlantılar Pusula’da açılsın.'), !D.varsayilan && isDugme('Ana tarayıcı yap', () => P.yap('varsayilanYap'), 'ana')), h(`${a.ad} alanının rengi`), renkSec(a.renk, (renk) => P.yap('alanDuzenle', { id: a.id, renk })),
    h('Arayüz'), duzenSec(), anahtarli('halka', 'Halka', 'Sağ tuşu basılı tutunca imlecin çevresinde açılır. İkisiyle de çalışır.'),
    anahtarli('camKucul', 'Kaydırınca küçül', 'Aşağı kaydırınca sol altta tek yuvarlak kalır.'), anahtarli('animasyon', 'Cam animasyonları', 'Kapatınca uzama, kayma ve geçişler olmaz. Her şey anında açılır.'), secimli('camHiz', 'Açılma hızı', '', [['sakin', 'Sakin'], ['normal', 'Normal'], ['hizli', 'Hızlı']]), secimli('cam', 'Cam', 'Sade ve kapalı daha az RAM kullanır.', [['tam', 'Tam'], ['sade', 'Sade'], ['kapali', 'Kapalı']]),
    secimli('solUst', 'Medya denetimi', 'Çalan şarkı ya da video sağ üstte, pencere düğmelerinin yanında görünür.', [['oto', 'Otomatik'], ['kapali', 'Kapalı']]),
    secimli('eglenceYeri', 'Eğlence uygulamaları', 'Sağa sabitlenince sayfa daralır.', [['ust', 'Sitenin üstünde'], ['yan', 'Sağa sabitli']]),
    h('Ana sayfa kartları'), ...[['hava', 'Hava durumu', 'Yalnızca yazdığın şehrin yaklaşık yeri open-meteo.com’a gider.'], ['not', 'Notlar'], ['video', 'Yarım kalan video', 'Gizli sekmede izlediklerin yazılmaz.']].map(([id, ad, alt]) => el('label', { className: 'ayar' }, el('span', {}, ad, alt && el('small', {}, alt)), el('input', { type: 'checkbox', className: 'anahtar', checked: D.ayarlar.kartSira.includes(id), onchange: (e) => P.yap('ayar', { ad: 'kartSira', deger: e.target.checked ? [...D.ayarlar.kartSira, id] : D.ayarlar.kartSira.filter((x) => x !== id) }) }))),
    h('Görünüm'), ayarSatiri('Başlangıç zemini', D.ayarlar.arka === 'foto' ? 'Kendi fotoğrafın' : 'Saate göre değişen harita', D.ayarlar.arka === 'foto' && isDugme('Harita', () => P.yap('ayar', { ad: 'arka', deger: 'harita' })), isDugme('Fotoğraf seç', () => P.yap('arkaSec'))), D.ayarlar.arka === 'foto' && anahtarli('arkaTema', 'Renkler fotoğraftan gelsin', 'Cam ve menüler fotoğrafının rengini alır.'), anahtarli('camGun', 'Güne göre değişen cam', D.hava ? `Gündüz açık, gece koyu. ${D.hava} yağmurluysa cama damla düşer.` : 'Gündüz açık, gece koyu. Ana sayfadaki hava kartına şehrini yazarsan yağmurda cama damla düşer.'), anahtarli('cubuk', 'Yer imleri çubuğu'), anahtarli('siteRenk', 'Cam sitenin rengini alsın', 'YouTube’da hafif kırmızı, WhatsApp’ta yeşil gibi.'), secimli('siteTema', 'Sitelerin teması', '', [['system', 'Windows gibi'], ['dark', 'Koyu'], ['light', 'Açık']]),
    h('Profil ve hesap'), ayarSatiri(D.profil.liste.find((x) => x.id === D.profil.simdi)?.ad || 'Ana profil', D.hesap.ad ? `Hesap: ${D.hesap.ad}` : 'Bu profilde hesap yok, veriler yalnızca bu bilgisayarda.', isDugme('Profiller ve hesap', () => P.yap('profilKutu'))),
    h('Yedek'), anahtarli('yedek', 'Otomatik yedek', 'Her gün yer imlerin, notların, ayarların ve şifrelerin kopyalanır. Gezinti geçmişin alınmaz.'), el('div', { className: 'panelUst', style: 'padding:4px 8px' }, isDugme('Şimdi yedekle', () => P.yap('yedekAl')), isDugme('Klasörü aç', () => P.yap('yedekGoster'))), yedekKutu(),
    h('Arama'), secimli('motor', 'Arama motoru', '', D.motorlar.map((m) => [m.id, m.ad])), ozel, el('div', { style: 'padding:0 8px' }, isDugme('Arama motoru ekle', () => { ozel.hidden = !ozel.hidden; if (!ozel.hidden) ozelAd.focus() })),
    h('Kullanım'), ayarSatiri('Fare hareketleri', 'Sağ tuşu basılı tutup çizerek geri git, sekme aç, sekme kapat.', isDugme('Öğren ve ekle', () => P.yap('panelAc', 'ayarlar:hareketler'))), anahtarli('otoVideo', 'Videoyu kendiliğinden küçült', 'Video oynarken başka sekmeye geçince küçük pencerede sürer.'),
    anahtarli('hizliAc', 'Hızlı açılış', 'Windows açılınca Pusula’nın dosyalarını birkaç saniye hazırlayıp kapanır. Arkada çalışmaz.'), anahtarli('sekmeleriAc', 'Açık sekmeleri geri getir', 'Tarayıcıyı açınca kaldığın yerden devam eder.'), anahtarli('indirmeSor', 'İndirirken yer sor', 'Kapalıyken aşağıdaki klasöre kaydeder.'), ayarSatiri('İndirme klasörü', D.ayarlar.indirmeYeri || 'İndirilenler', D.ayarlar.indirmeYeri && isDugme('Varsayılan', () => P.yap('ayar', { ad: 'indirmeYeri', deger: '' })), isDugme('Değiştir', () => P.yap('indirmeYeriSec'))),
    secimli('ramSinir', 'RAM sınırı', 'Yaklaşınca bakmadığın sekmelerin boş duran belleği RAM’den çekilir. Sekmeler açık kalır.', [['700', '700 MB'], ['1000', '1 GB'], ['2000', '2 GB'], ['4000', '4 GB']], Number),
    ...(D.siteUyg.length ? [h('Masaüstü uygulamaların'), ...D.siteUyg.map((u) => satir(u.ad, site(u.url), () => P.yap('siteUygAc', u.id), siteSimge(u.ad, u.ikon), dugme('cop', 'Kaldır', () => P.yap('siteUygSil', u.id), 'dugme hep')))] : []),
    h('Başka tarayıcıdan'), el('div', { className: 'panelUst', style: 'padding:0 8px' }, isDugme('Verileri aktar', () => window.kurulumAc('aktar')), isDugme('Kurulumu yeniden aç', () => window.kurulumAc())),
    h('Güncelleme'), ayarSatiri(`Pusula ${D.guncel.surum}`, ...guncelSatir())]
}
