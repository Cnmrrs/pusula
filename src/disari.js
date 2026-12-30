// Sitelerin bilgisayardaki uygulamaları açması (ör. zoommtg: Zoom'u açar). Her zaman önce kullanıcıya sorulur.
const { app, shell } = require('electron')
// Tarayıcının kendi adresleri ve Windows'ta kötüye kullanılan adresler dışarı verilmez.
const YASAK = new Set(['http', 'https', 'ws', 'wss', 'ftp', 'about', 'blob', 'data', 'file', 'filesystem', 'javascript', 'vbscript', 'chrome', 'chrome-extension', 'devtools', 'view-source', 'afp', 'smb', 'disk', 'disks', 'hcp', 'ie.http', 'its', 'ms-its', 'mk', 'ms-help', 'nntp', 'res', 'shell', 'search', 'search-ms', 'ms-msdt', 'ms-officecmd', 'ms-cxh', 'ms-cxh-full', 'ms-appinstaller', 'vnd.ms.radio', 'ldap', 'jar'])
const tur = (url) => (/^([a-z][a-z0-9+.-]*):/i.exec(url || '')?.[1] || '').toLowerCase()
const disariMi = (url) => { const t = tur(url); return !!t && !YASAK.has(t) }
const uygAdi = (url) => { try { return app.getApplicationNameForProtocol(url) } catch { return '' } }

const bilgi = async (url) => {
  const ad = uygAdi(url)
  if (!ad) return null
  const b = await app.getApplicationInfoForProtocol(url).catch(() => null)
  return { ad, simge: b?.icon && !b.icon.isEmpty() ? b.icon.toDataURL() : '' }
}

const soruluyor = new Set() // aynı site aynı uygulama için soru üstüne soru açamaz
let sonAcilan = { url: '', zaman: 0 }
// o: { url, site, sor(soru), izinli(izin), izinYaz(izin), not(metin), one() }
// Uygulamayı sayfa değil Pusula açar: Zoom gibi siteler sekmeyi hemen kapatır ve sayfanın isteği onunla birlikte kaybolur.
async function ac(o) {
  if (!disariMi(o.url)) return
  const izin = 'openExternal:' + tur(o.url), anahtar = o.site + '|' + izin
  if (soruluyor.has(anahtar) || (sonAcilan.url === o.url && Date.now() - sonAcilan.zaman < 2000)) return
  soruluyor.add(anahtar)
  try {
    const u = await bilgi(o.url)
    if (!u) return o.not('Bu bağlantıyı açacak uygulama bilgisayarında yüklü değil.')
    if (!o.izinli(izin)) {
      const c = await o.sor({ simge: u.simge, ikon: 'disari', baslik: `${u.ad} açılsın mı?`, alt: `${o.site || 'Bu site'} bu uygulamayı açmak istiyor.`, evet: 'Aç', hayir: 'Vazgeç', sorma: 'Bu sitede bir daha sorma' })
      if (!c.evet) return
      if (c.sorma) o.izinYaz(izin)
    }
    sonAcilan = { url: o.url, zaman: Date.now() }
    o.one() // Windows, öndeki programın açtığı pencereyi öne getirir
    await shell.openExternal(o.url)
    o.not(`${u.ad} açılıyor.`)
  } catch (e) { console.error('Uygulama açma', e.message); o.not('Uygulama açılamadı.') } finally { soruluyor.delete(anahtar) }
}
module.exports = { ac, disariMi }
