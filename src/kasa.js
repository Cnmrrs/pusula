// Şifre kasası. Dosya Windows hesabına bağlı anahtarla şifrelenir (DPAPI), her şifre ayrıca kendi içinde de şifrelidir.
// Şifre hiçbir zaman kendiliğinden sayfaya yazılmaz: kullanıcı listeden seçince, yalnızca kayıtlı olduğu siteye ya da aynı hesabı kullanan adreslerine gider.
const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const { execFile } = require('node:child_process')
const { app, clipboard, dialog, safeStorage } = require('electron')
const { ayniMi } = require('./aile')

const PS = (is) => `$ErrorActionPreference='Stop';[void][Windows.Security.Credentials.UI.UserConsentVerifier,Windows.Security.Credentials.UI,ContentType=WindowsRuntime];Add-Type -AssemblyName System.Runtime.WindowsRuntime;$m=([System.WindowsRuntimeSystemExtensions].GetMethods()|?{$_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1'})[0];${is}`
const KONTROL = PS("$t=$m.MakeGenericMethod([Windows.Security.Credentials.UI.UserConsentVerifierAvailability]).Invoke($null,@([Windows.Security.Credentials.UI.UserConsentVerifier]::CheckAvailabilityAsync()));$t.Wait();[string]$t.Result")
const SOR = PS("$t=$m.MakeGenericMethod([Windows.Security.Credentials.UI.UserConsentVerificationResult]).Invoke($null,@([Windows.Security.Credentials.UI.UserConsentVerifier]::RequestVerificationAsync('Pusula kayitli sifreni kullanmak istiyor.')));$t.Wait();[string]$t.Result")
const powershell = (betik, sure) => new Promise((r) => execFile(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32/WindowsPowerShell/v1.0/powershell.exe'), ['-NoProfile', '-NonInteractive', '-Command', betik], { windowsHide: true, timeout: sure }, (e, cikti) => r(e ? 'Hata' : String(cikti).trim())))

const ALANLAR = ['ad', 'soyad', 'eposta', 'tel', 'adres', 'ilce', 'sehir', 'posta', 'ulke', 'sirket']

module.exports = function kasa(o) {
  const dosya = path.join(app.getPath('userData'), 'kasa.bin')
  let k = null // { liste: [{ id, koken, kul, sifre, zaman }], asla: [] }
  let bozuk = false
  let hello = null
  let acikKadar = 0
  let aday = null
  const kilitle = (m) => safeStorage.encryptString(m).toString('base64')
  const coz = (m) => safeStorage.decryptString(Buffer.from(m, 'base64'))

  function yukle() {
    if (k) return k
    k = { liste: [], asla: [] }
    try { k = JSON.parse(safeStorage.decryptString(fs.readFileSync(dosya))) } catch (e) { if (e.code !== 'ENOENT') { bozuk = true; try { fs.copyFileSync(dosya, dosya + '.bozuk') } catch {} console.error('Kasa okunamadı') } }
    return k
  }
  function yaz() {
    fs.writeFileSync(dosya + '.tmp', safeStorage.encryptString(JSON.stringify(k)))
    fs.renameSync(dosya + '.tmp', dosya)
    o.degisti()
  }
  const helloVar = async () => (hello ??= (await powershell(KONTROL, 15000)) === 'Available')
  async function ac() {
    if (!o.ayar('kasaKilit') || Date.now() < acikKadar || !await helloVar()) return true
    const s = await powershell(SOR, 120000)
    if (s === 'Verified') { acikKadar = Date.now() + 5 * 60000; return true }
    if (s !== 'Canceled') o.not('Windows Hello onayı alınamadı.')
    return false
  }
  const kokenAl = (url) => { try { const u = new URL(/^[a-z]+:\/\//i.test(url) ? url : 'https://' + url); return /^https?:$/.test(u.protocol) ? u.origin : '' } catch { return '' } }
  const hostAl = (koken) => { try { return new URL(koken).host.replace(/^www\./, '') } catch { return '' } }
  // Aynı site: alt adresler ve aynı hesabı kullanan siteler sayılır (outlook.live.com ile login.live.com gibi). Şifreli sayfanın kaydı şifresiz sayfaya verilmez.
  const birebir = (kayit, koken) => hostAl(kayit.koken) === hostAl(koken)
  const uyar = (kayit, koken) => (birebir(kayit, koken) || ayniMi(kayit.koken, koken)) && !(kayit.koken.startsWith('https:') && !koken.startsWith('https:'))
  const uygunMu = (koken) => /^https:/.test(koken) || /^http:\/\/(localhost|127\.0\.0\.1)(:|$)/.test(koken)
  const bul = (koken) => yukle().liste.filter((x) => uyar(x, koken)).sort((a, b) => birebir(b, koken) - birebir(a, koken) || b.zaman - a.zaman)
  function ekle(koken, kul, sifre) {
    yukle()
    const v = k.liste.find((x) => x.koken === koken && x.kul === kul)
    if (v) { v.sifre = kilitle(sifre); v.zaman = Date.now(); delete v.sizdi; return false }
    k.liste.push({ id: crypto.randomUUID(), koken, kul, sifre: kilitle(sifre), zaman: Date.now() })
    return true
  }

  // Yeni şifre ya da haftada bir bütün kasa. Yalnızca özetin ilk 5 harfi gider (sizinti.js).
  let bakiliyor = false
  async function sizinti({ elle = false, yalniz = null } = {}) {
    if (bakiliyor || (!elle && !o.ayar('sizintiBak'))) return
    const l = yukle().liste.filter((x) => !yalniz || yalniz(x))
    if (!l.length) return elle ? o.not('Kayıtlı şifre yok.') : undefined
    bakiliyor = true
    if (elle) o.not('Şifrelerin sızıntı listelerinde aranıyor.', 20000)
    try {
      const acikl = l.map((x) => [x, coz(x.sifre)]), s = await require('./sizinti').bak(acikl.map((x) => x[1]), o.getir)
      const yeni = acikl.filter(([x, m]) => s.get(m) > 0 && !x.sizdi && coz(x.sifre) === m).map(([x]) => x)
      for (const [x, m] of acikl) { const n = s.get(m); if (n) x.sizdi = n; else delete x.sizdi }
      if (!yalniz) k.sizintiZaman = Date.now()
      yaz()
      const hepsi = k.liste.filter((x) => x.sizdi).length
      if (elle && !hepsi) o.not('Kayıtlı şifrelerin hiçbiri bilinen sızıntılarda yok.')
      else if (elle || yeni.length) { if (elle) o.not('Arama bitti.', 1500); o.sizdi({ adet: elle ? hepsi : yeni.length, siteler: (elle ? k.liste.filter((x) => x.sizdi) : yeni).slice(0, 3).map((x) => hostAl(x.koken)) }) }
    } catch (e) { console.error('Sızıntı', e.message); if (elle) o.not('Sızıntı listesine ulaşılamadı. Sonra yeniden dene.') } finally { bakiliyor = false }
  }

  // CSV: tırnaklı alanlar ve alan içi satır sonları olabilir.
  function csv(m) {
    const satirlar = [[]]
    let a = '', t = false
    for (let i = 0; i < m.length; i++) {
      const h = m[i]
      if (t) { if (h === '"') { if (m[i + 1] === '"') { a += '"'; i++ } else t = false } else a += h; continue }
      if (h === '"') t = true
      else if (h === ',') { satirlar.at(-1).push(a); a = '' }
      else if (h === '\n') { satirlar.at(-1).push(a.replace(/\r$/, '')); a = ''; satirlar.push([]) }
      else a += h
    }
    satirlar.at(-1).push(a.replace(/\r$/, ''))
    return satirlar.filter((s) => s.length > 1)
  }
  function csvAl(metin) {
    const [bas, ...s] = csv(metin.replace(/^\ufeff/, ''))
    const kolon = (...ad) => bas?.findIndex((b) => ad.includes(b.trim().toLowerCase())) ?? -1
    const u = kolon('url', 'website', 'login_uri'), n = kolon('username', 'login', 'login_username'), p = kolon('password', 'login_password')
    if (u < 0 || p < 0) return -1
    let adet = 0
    for (const r of s) { const koken = kokenAl(r[u] || ''); if (koken && r[p]) { ekle(koken, r[n] || '', r[p]); adet++ } }
    if (adet) yaz()
    return adet
  }

  const komutlar = {
    kasaKaydet: () => { if (aday) { const { koken, kul, sifre } = aday; ekle(koken, kul, sifre); aday = null; yaz(); o.not('Şifre kaydedildi.'); sizinti({ yalniz: (x) => x.koken === koken && x.kul === kul }) } },
    sizintiBak: () => sizinti({ elle: true }),
    kimlikKaydet: (v) => {
      yukle().kimlikler ??= []
      const y = Object.fromEntries(ALANLAR.map((a) => [a, String(v?.[a] || '').trim().slice(0, 200)]))
      if (!Object.values(y).some(Boolean)) return o.not('Kaydetmek için en az bir alan doldur.')
      const e = k.kimlikler.find((x) => x.id === v.id)
      if (e) Object.assign(e, y); else k.kimlikler.push({ id: crypto.randomUUID(), ...y })
      yaz(); o.not('Bilgiler kaydedildi.')
    },
    kimlikSil: async (id) => { if (yukle().kimlikler?.some((x) => x.id === id) && await o.sor('Bu bilgiler silinsin mi?', 'Formlarda artık önerilmez.', 'Sil')) { k.kimlikler = k.kimlikler.filter((x) => x.id !== id); yaz() } },
    formDoldur: (id) => { const v = yukle().kimlikler?.find((x) => x.id === id), hedef = o.hedef(); if (v && hedef) hedef.send('form-doldur', { koken: kokenAl(hedef.getURL()), v }) },
    kasaVazgec: () => { aday = null },
    kasaAsla: () => { if (aday) { yukle().asla.push(hostAl(aday.koken)); aday = null; yaz() } },
    kasaEkle: ({ url, kul, sifre }) => { const koken = kokenAl(String(url)); if (!koken || !sifre) return o.not('Site adresi ve şifre gerekli.'); ekle(koken, String(kul || ''), String(sifre)); yaz(); sizinti({ yalniz: (x) => x.koken === koken && x.kul === String(kul || '') }) },
    kasaSil: async (id) => { const v = yukle().liste.find((x) => x.id === id); if (v && await o.sor(`${hostAl(v.koken)} kaydı silinsin mi?`, 'Bu şifre geri getirilemez.', 'Sil')) { k.liste = k.liste.filter((x) => x.id !== id); yaz() } },
    kasaKopyala: async (id) => {
      const v = yukle().liste.find((x) => x.id === id)
      if (!v || !await ac()) return
      const s = coz(v.sifre)
      clipboard.writeText(s)
      o.not('Şifre kopyalandı. 30 saniye sonra panodan silinir.')
      setTimeout(() => { if (clipboard.readText() === s) clipboard.clear() }, 30000)
    },
    kasaDoldur: async (id) => {
      const v = yukle().liste.find((x) => x.id === id), hedef = o.hedef()
      if (!v || !hedef || !await ac()) return
      // Onay beklerken sayfa değişmiş olabilir: gönderilmeden hemen önce yeniden bakılır.
      if (hedef.isDestroyed()) return
      const koken = kokenAl(hedef.getURL())
      if (uyar(v, koken) && uygunMu(koken)) hedef.send('kasa-doldur', { koken, kul: v.kul, sifre: coz(v.sifre) })
    },
    kasaOner: () => {
      const hedef = o.hedef()
      if (!hedef) return
      const H = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
      const p = Array.from({ length: 4 }, () => Array.from({ length: 5 }, () => H[crypto.randomInt(H.length)]).join('')).join('-')
      hedef.send('kasa-doldur', { koken: kokenAl(hedef.getURL()), sifre: p + crypto.randomInt(10), yeni: true })
    },
    kasaAktar: async () => {
      const { filePaths: [f] } = await dialog.showOpenDialog(o.pencere(), { title: 'Şifre dosyasını seç', filters: [{ name: 'CSV', extensions: ['csv'] }], properties: ['openFile'] })
      if (!f) return
      const n = csvAl(fs.readFileSync(f, 'utf8'))
      if (n < 0) return o.not('Bu dosyada site ve şifre sütunu bulunamadı.')
      o.not(`${n} şifre alındı.`)
      if (n && await o.sor('CSV dosyası silinsin mi?', `${path.basename(f)} şifrelerini düz yazı olarak içeriyor. Bilgisayarda durması güvenli değil. Silinince geri gelmez.`, 'Dosyayı sil')) fs.rmSync(f)
    }
  }
  return {
    komutlar, csvAl,
    // Açılıştan sonra çağrılır: haftada bir bakar. Kasa boşsa dosya yazılmaz.
    haftalik: () => { if (o.ayar('sizintiBak') && fs.existsSync(dosya) && Date.now() - (yukle().sizintiZaman || 0) > 7 * 86400000) return sizinti() },
    kimlikler: () => yukle().kimlikler || [],
    liste: async () => ({ hello: await helloVar(), bozuk, bakildi: yukle().sizintiZaman || 0, liste: yukle().liste.map((x) => ({ id: x.id, koken: x.koken, host: hostAl(x.koken), kul: x.kul, sizdi: x.sizdi || 0 })).sort((a, b) => a.host.localeCompare(b.host, 'tr')) }),
    goster: async (id) => { const v = yukle().liste.find((x) => x.id === id); return v && await ac() ? coz(v.sifre) : null },
    // Sayfadaki şifre alanına girildi.
    odak: (url, yeni) => { const koken = kokenAl(url); if (!uygunMu(koken)) return null; const l = bul(koken).map((x) => ({ id: x.id, kul: x.kul, host: hostAl(x.koken) })); return l.length || yeni ? { liste: l, yeni: yeni && !l.length } : null },
    adayla: (url, kul, sifre) => {
      const koken = kokenAl(url)
      if (!o.ayar('sifreOner') || !uygunMu(koken) || yukle().asla.includes(hostAl(koken))) return null
      const ayni = bul(koken).filter((x) => x.kul === kul), v = ayni.find((x) => birebir(x, koken))
      if (ayni.some((x) => coz(x.sifre) === sifre)) return null
      aday = { koken: v?.koken || koken, kul, sifre }
      return { host: hostAl(koken), kul, guncelle: !!v }
    },
    adayUnut: () => { aday = null }
  }
}
