// Ayarlar, yer imleri, geçmiş ve açık sekmeler: JSON dosyaları.
const fs = require('node:fs')
const path = require('node:path')
const { app } = require('electron')

const VARSAYILAN = {
  ayarlar: { motor: 'duckduckgo', kalkan: true, popupEngel: true, cerezEngelle: true, vpn: false, cikistaSil: false, sekmeleriAc: true, hizliAc: false, ramSinir: 1000, oneriAc: false, cubuk: false, hareketler: true, hareketEk: {}, otoVideo: false, indirmeSor: false, indirmeYeri: '', formDoldur: true, sifreOner: true, kasaKilit: true, siteTema: 'system', duzen: 'damla', halka: true, cam: 'tam', camHiz: 'sakin', camKucuk: false, animasyon: true, kartSira: ['hava', 'not', 'video'], siteRenk: true, yedek: true, sponsorAtla: true, camKucul: true, arka: 'harita', arkaNo: 0, arkaRenk: null, arkaTema: true, camGun: false, sizintiBak: true, eglenceYeri: 'ust', solUst: 'oto' },
  kurulum: false,
  sonSurum: '', // yenilikleri en son gösterilen sürüm
  odak: null, // { bitis, dk }
  odakSite: ['youtube.com', 'instagram.com', 'tiktok.com', 'x.com', 'twitch.tv', 'reddit.com', 'facebook.com', 'netflix.com'],
  fiyat: [], // takip edilen ürünler
  vpnSiteler: [], // yalnızca VPN üzerinden açılan sitelerin kök adları
  alanlar: [{ id: 'gunluk', ad: 'Günlük', renk: 'alaca' }, { id: 'is', ad: 'İş', renk: 'derya' }, { id: 'oyun', ad: 'Oyun', renk: 'cam' }, { id: 'muzik', ad: 'Müzik', renk: 'kor' }],
  alan: 'gunluk',
  notlar: [],
  okuma: [],
  siteUyg: [],
  siteIzin: {},
  motorlar: [],
  indirmeler: [],
  ikonlar: {},
  kalkansiz: [],
  cerezli: [],
  vpnYolu: '',
  yerImleri: [], // { url, baslik, klasor }: klasörsüzler çubukta görünür
  gecmis: [],
  esitNo: null, // hesapla en son eşitlenen sürüm
  hesapIste: false, // yeni profil kurulumdan sonra hesap kutusunu açsın
  hava: null, // { ad, lat, lon }
  video: [], // yarım kalan videolar: { url, baslik, kapak, konum, sure, zaman }
  engel: {}, // gün -> { n: engellenen istek, k: { izleyici: adet } }
  sekmeler: [],
  pencereler: [], // açık pencerelerin yeri: { x, y, width, height, buyuk, alan }
  kapananPen: [], // Ctrl+Shift+T ile geri açılacak son pencereler
  uygulamalar: null, // eglence.js doldurur
  eklentiSabit: [], // pencere çubuğunda duran eklentiler
  uygSabit: [], // pencere çubuğunda duran Eğlence uygulamaları
  hizli: [
    { ad: 'YouTube', url: 'https://www.youtube.com/' },
    { ad: 'Twitch', url: 'https://www.twitch.tv/' },
    { ad: 'Vikipedi', url: 'https://tr.wikipedia.org/' },
    { ad: 'Reddit', url: 'https://www.reddit.com/' },
    { ad: 'Haritalar', url: 'https://www.openstreetmap.org/' }
  ]
}

const kok = app.getPath('userData')
const dosya = path.join(kok, 'pusula.json')
// Büyük ve sık değişen veriler ayrı dosyada durur, her sekme değişiminde yeniden yazılmaz.
const AYRI = { gecmis: 'gecmis.json', ikonlar: 'ikonlar.json', engel: 'engel.json' }
function oku(f) {
  try { return JSON.parse(fs.readFileSync(f, 'utf8')) } catch (e) {
    // Bozuk dosyanın üzerine yazmadan önce bir kopyasını sakla.
    if (e.code !== 'ENOENT') { try { fs.copyFileSync(f, f + '.bozuk') } catch {} }
    return null
  }
}
const okunan = oku(dosya)
let veri = structuredClone(VARSAYILAN)
if (okunan) veri = { ...veri, ...okunan, ayarlar: { ...veri.ayarlar, ...okunan.ayarlar } }
// Eskiden köşeye tek uygulama sabitlenebiliyordu, artık pencere çubuğunda durur.
if (!['oto', 'kapali'].includes(veri.ayarlar.solUst)) { veri.uygSabit = [...new Set([...veri.uygSabit, veri.ayarlar.solUst])]; veri.ayarlar.solUst = 'oto' }
for (const [k, f] of Object.entries(AYRI)) veri[k] = oku(path.join(kok, f)) || veri[k]
if (!veri.alanlar.some((a) => a.id === veri.alan)) veri.alan = veri.alanlar[0].id

const kirli = new Set()
let donuk = false // yeniden başlatılırken dosyalara dokunulmaz
const zamanlar = {}
function yazDosya(f, v) { fs.mkdirSync(kok, { recursive: true }); fs.writeFileSync(f + '.tmp', JSON.stringify(v)); fs.renameSync(f + '.tmp', f) }
function yaz(ad) {
  if (donuk) return
  for (const k of ad ? [ad] : ['ana', ...Object.keys(AYRI)]) {
    clearTimeout(zamanlar[k]); zamanlar[k] = null
    if (k === 'ana') { yazDosya(dosya, Object.fromEntries(Object.entries(veri).filter(([a]) => !AYRI[a]))) } else if (kirli.delete(k) || !ad) yazDosya(path.join(kok, AYRI[k]), veri[k])
  }
}
function kaydet(k = 'ana') {
  if (k !== 'ana') kirli.add(k)
  zamanlar[k] ??= setTimeout(() => { try { yaz(k) } catch (e) { zamanlar[k] = null; console.error('Kayıt hatası', e) } }, k === 'ana' ? 800 : 4000)
}

module.exports = { veri, kaydet, yaz, dondur: () => { yaz(); donuk = true } }
