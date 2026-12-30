// Sağ tuşla çizilen hareketler. Çizim, yön harfleriyle yazılır: L sola, R sağa, U yukarı, D aşağı.
// Kullanıcının değişiklikleri ayrı tutulur: { yol: iş }, boş iş o hareketi kaldırır.
const ISLER = {
  geri: ['Geri', 'geri'], ileri: ['İleri', 'ileri'], yenile: ['Yenile', 'yenile'], basa: ['Sayfanın başı', 'basa'], sona: ['Sayfanın sonu', 'sona'],
  sekmeAc: ['Yeni sekme', 'sekmeAc'], sekmeKapat: ['Sekmeyi kapat', 'sekmeKapat'], kapananAc: ['Kapatılan sekmeyi aç', 'kapananAc'], onceki: ['Önceki sekme', 'sekmeSirasi', -1], sonraki: ['Sonraki sekme', 'sekmeSirasi', 1], cogalt: ['Sekmeyi çoğalt', 'sekmeCogalt'], sessiz: ['Sesi kapat ya da aç', 'sessizAktif'],
  gizli: ['Gizli sekme', 'sekmeAc', { gizli: true }], pencere: ['Yeni pencere', 'pencereYeni'], tamEkran: ['Tam ekran', 'tamEkran'], bol: ['Ekranı böl', 'bol'],
  buyut: ['Sayfayı büyüt', 'yakinlik', 1], kucult: ['Sayfayı küçült', 'yakinlik', -1], gercek: ['Gerçek boyut', 'yakinlik', 0],
  ara: ['Adres yaz', 'aramaAc'], yerImi: ['Yer imlerine ekle', 'yerImi'], cevir: ['Türkçeye çevir', 'cevir'], okuma: ['Okuma modu', 'okuma'], pip: ['Video penceresi', 'pip'], goruntu: ['Alan görüntüsü çek', 'goruntu', 'alan'],
  eglence: ['Son eğlence uygulaması', 'uygSon'], gecmis: ['Geçmiş', 'panelAc', 'gecmis'], indirilenler: ['İndirilenler', 'panelAc', 'indirilenler'], notlar: ['Notlar', 'panelAc', 'notlar']
}
const HAZIR = { L: 'geri', R: 'ileri', D: 'sekmeAc', U: 'basa', DR: 'sekmeKapat', DL: 'kapananAc', UL: 'onceki', UR: 'sonraki', UD: 'yenile' }
const gecerli = (yol) => typeof yol === 'string' && /^[LRUD]{1,6}$/.test(yol) && !/(.)\1/.test(yol)
const siteMi = (is) => typeof is === 'string' && /^site:https?:\/\//.test(is)
const isVar = (is) => Object.hasOwn(ISLER, is) || siteMi(is)
function ad(is) {
  if (!siteMi(is)) return ISLER[is][0]
  try { return new URL(is.slice(5)).hostname.replace(/^www\./, '') + ' aç' } catch { return 'Site aç' }
}
function liste(ek = {}) {
  const m = { ...HAZIR }
  for (const [y, is] of Object.entries(ek || {})) if (gecerli(y)) { delete m[y]; if (isVar(is)) m[y] = is }
  return Object.entries(m).map(([yol, is]) => ({ yol, is, ad: ad(is), kendi: HAZIR[yol] !== is }))
}
// Çizim sürerken gösterilenler: şimdiki karşılığı ve devam edilirse olacaklar.
function bak(ek, yol) {
  const l = liste(ek), s = l.find((x) => x.yol === yol)
  return { yol, is: s?.is || '', ad: s?.ad || '', devam: l.filter((x) => x.yol.length > yol.length && x.yol.startsWith(yol)).sort((a, b) => a.yol.length - b.yol.length).slice(0, 4).map((x) => ({ yol: x.yol, ad: x.ad })) }
}
function kaydet(ek, yol, is) {
  const y = { ...ek }
  if (HAZIR[yol] === is || (!is && !HAZIR[yol])) delete y[yol]; else y[yol] = is
  return y
}
module.exports = { ISLER, liste, bak, kaydet, gecerli, isVar, isler: Object.entries(ISLER).map(([id, [a]]) => [id, a]) }
