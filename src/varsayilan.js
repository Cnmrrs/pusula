// Pusula'yı Windows'a tarayıcı olarak tanıtır. Son seçimi Windows Ayarları'nda kullanıcı yapar, programlar bunu kendisi değiştiremez.
// Yalnızca bu kullanıcının kaydına (HKCU) yazılır, yönetici izni gerekmez.
const path = require('node:path')
const { execFile } = require('node:child_process')
const { app, shell } = require('electron')

const reg = (...a) => new Promise((tamam, hata) => execFile(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32/reg.exe'), a, { windowsHide: true }, (e, c) => (e ? hata(e) : tamam(c))))
const HTML = 'PusulaHTML', PDF = 'PusulaPDF'

function kayitlar() {
  const simge = path.join(__dirname, '..', 'ui', 'pusula.ico')
  const kok = app.isPackaged ? '' : ` "${path.join(__dirname, '..')}"`
  const ac = `"${process.execPath}"${kok} -- "%1"`, M = 'HKCU\\Software\\Clients\\StartMenuInternet\\Pusula', S = 'HKCU\\Software\\Classes\\'
  const l = [
    [M, '', 'Pusula'], [M + '\\DefaultIcon', '', simge], [M + '\\shell\\open\\command', '', `"${process.execPath}"${kok}`],
    [M + '\\Capabilities', 'ApplicationName', 'Pusula'], [M + '\\Capabilities', 'ApplicationIcon', simge], [M + '\\Capabilities', 'ApplicationDescription', 'Gizlilik odaklı kişisel web tarayıcısı'],
    [M + '\\Capabilities\\StartMenu', 'StartMenuInternet', 'Pusula']
  ]
  for (const p of ['http', 'https']) l.push([M + '\\Capabilities\\URLAssociations', p, HTML])
  for (const u of ['.htm', '.html']) l.push([M + '\\Capabilities\\FileAssociations', u, HTML], [`${S}${u}\\OpenWithProgids`, HTML, ''])
  l.push([M + '\\Capabilities\\FileAssociations', '.pdf', PDF], [`${S}.pdf\\OpenWithProgids`, PDF, ''])
  for (const [id, ad] of [[HTML, 'Pusula web sayfası'], [PDF, 'PDF belgesi']]) l.push([S + id, '', ad], [`${S}${id}\\DefaultIcon`, '', simge], [`${S}${id}\\Application`, 'ApplicationName', 'Pusula'], [`${S}${id}\\Application`, 'ApplicationIcon', simge], [`${S}${id}\\shell\\open\\command`, '', ac])
  l.push(['HKCU\\Software\\RegisteredApplications', 'Pusula', M.slice(5) + '\\Capabilities'])
  return l
}
async function kaydol() {
  for (const [anahtar, ad, deger] of kayitlar()) await reg('add', anahtar, ...(ad ? ['/v', ad] : ['/ve']), '/t', 'REG_SZ', '/d', deger, '/f')
}
const bizMi = async (p) => { try { return path.resolve((await app.getApplicationInfoForProtocol(p)).path).toLowerCase() === path.resolve(process.execPath).toLowerCase() } catch { return false } }

// Daha önce kaydolduysa ve Pusula'nın yeri değiştiyse kayıt yeni yeri gösterir.
async function onar() {
  const k = await reg('query', 'HKCU\\Software\\Clients\\StartMenuInternet\\Pusula\\shell\\open\\command', '/ve').catch(() => '')
  if (k && !k.toLowerCase().includes(process.execPath.toLowerCase())) await kaydol()
}

module.exports = {
  onar,
  kaydol, kayitlar,
  mi: async () => (await bizMi('https://')) && (await bizMi('http://')),
  sec: async () => { await kaydol(); await shell.openExternal('ms-settings:defaultapps?registeredAppUser=Pusula') }
}
