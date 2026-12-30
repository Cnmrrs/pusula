// Reklam, izleyici, çerez uyarısı ve benzeri rahatsızlıkları engelleme (EasyList, EasyPrivacy ve ek listeler).
const fs = require('node:fs')
const path = require('node:path')
const { app, utilityProcess } = require('electron')
const { FiltersEngine, Request } = require('@ghostery/adblocker')

const UC_GUN = 3 * 24 * 3600 * 1000
let motor = null
let guncel = false
let durum = 'yukleniyor' // yukleniyor | hazir | hata

// Kütüphanenin istediği tüm listeleri tarayıcı oturumundan (varsa VPN'den) indirir.
async function metinleriIndir(getir) {
  const isler = {}
  await FiltersEngine.fromPrebuiltFull(async (url) => {
    isler[url] ??= getir(url).then((y) => { if (!y.ok) throw new Error('HTTP ' + y.status); return y.text() })
    isler[url].catch(() => {})
    return { text: async () => (url.endsWith('.json') ? '{"scriptlets":[],"redirects":[]}' : '') }
  }).catch(() => {})
  const metinler = {}
  for (const [url, i] of Object.entries(isler)) metinler[url] = await i
  if (!Object.keys(metinler).length) throw new Error('Liste adresi bulunamadı')
  return metinler
}
const derle = (metinler, dosya) => new Promise((tamam, hata) => {
  const p = utilityProcess.fork(path.join(__dirname, 'liste-derle.js'), [], { serviceName: 'Liste derleme' })
  p.once('spawn', () => p.postMessage({ metinler, dosya }))
  p.once('exit', (k) => (k === 0 ? tamam() : hata(new Error('Liste derlenemedi ' + k))))
})

async function yukle(getir) {
  const dosya = path.join(app.getPath('userData'), 'filtreler-tam.bin')
  let taze = false
  try {
    motor = FiltersEngine.deserialize(new Uint8Array(fs.readFileSync(dosya)))
    durum = 'hazir'
    taze = Date.now() - fs.statSync(dosya).mtimeMs < UC_GUN
  } catch {}
  if (taze) { guncel = true; return }
  // İndirilmiş liste yoksa tarayıcıyla gelen liste kullanılır: engelleme ilk sayfadan itibaren açıktır.
  if (!motor) {
    try {
      motor = FiltersEngine.deserialize(new Uint8Array(fs.readFileSync(path.join(__dirname, '..', 'liste', 'filtreler.bin'))))
      durum = 'hazir'
    } catch (e) { console.error('Hazır liste okunamadı:', e.message) }
  }
  try {
    await derle(await metinleriIndir(getir), dosya)
    guncel = true
    // Çalışan motor değiştirilmez: yeni liste sonraki açılışta kullanılır, bellekte iki motor birden durmaz.
    if (!motor) { motor = FiltersEngine.deserialize(new Uint8Array(fs.readFileSync(dosya))); durum = 'hazir' }
  } catch (e) {
    console.error('Filtre listesi alınamadı:', e.message)
    if (!motor) durum = 'hata'
  }
}

// null: izin ver. { cancel } ya da { redirectURL }: engelle.
function denetle(ayrinti, sayfaUrl) {
  if (!motor) return null
  const istek = Request.fromRawDetails({
    requestId: String(ayrinti.id), type: ayrinti.resourceType, url: ayrinti.url, sourceUrl: sayfaUrl
  })
  const { redirect, match } = motor.match(istek)
  if (redirect) return { redirectURL: redirect.dataUrl }
  return match ? { cancel: true } : null
}

const kok = (url) => { try { return Request.fromRawDetails({ url, type: 'mainFrame' }).domain || new URL(url).hostname } catch { return '' } }

// Reklam kutularını gizleyen CSS ve video reklamları gibi sayfa içi reklamları durduran betikler.
function gizleme(url, dom) {
  if (!motor) return { styles: '', scripts: [] }
  const { hostname, domain } = Request.fromRawDetails({ url, type: 'mainFrame' })
  return motor.getCosmeticsFilters(dom
    ? { url, hostname, domain, ...dom, getBaseRules: false, getInjectionRules: false, getExtendedRules: false, getRulesFromDOM: true, getRulesFromHostname: false }
    : { url, hostname, domain })
}

module.exports = { yukle, denetle, gizleme, kok, durum: () => durum, guncel: () => guncel }
