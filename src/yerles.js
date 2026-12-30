// Pusula başka bir sürücüye taşınınca verileri de yanında durur: <Pusula klasörü>\Veriler.
// İlk açılışta eski veriler oraya kopyalanır. Eski klasöre dokunulmaz.
const fs = require('node:fs')
const path = require('node:path')
const { spawn } = require('node:child_process')
const { app, dialog, shell } = require('electron')

const kok = path.join(__dirname, '..')
const ONBELLEK = /^(Cache|Code Cache|GPUCache|DawnCache|DawnGraphiteCache|DawnWebGPUCache|GrShaderCache|ShaderCache|Crashpad|lockfile|Eklentiler-bekleyen)$/i
const kullanimda = (klasor) => { try { fs.closeSync(fs.openSync(path.join(klasor, 'lockfile'), 'r+')); return false } catch (e) { return e.code !== 'ENOENT' } }

const esit = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase()
const EXE = 'node_modules/electron/dist/electron.exe'

// yeni-yer.json, Pusula'nın taşındığı klasörü söyler. Oradaki kopya tamsa o açılır, değilse bu kopya çalışmaya devam eder.
function yonlendir() {
  let yol
  try { yol = JSON.parse(fs.readFileSync(path.join(kok, 'yeni-yer.json'), 'utf8')).yol } catch { return false }
  if (!yol || esit(yol, kok) || ![EXE, 'node_modules/electron/dist/resources/default_app.asar', 'package.json', 'src/main.js', 'src/yerles.js', 'ui/index.html', 'ui/cam.html'].every((f) => fs.existsSync(path.join(yol, f)))) return false
  spawn(path.join(yol, EXE), [yol, ...process.argv.slice(2)], { cwd: yol, detached: true, stdio: 'ignore' }).unref()
  app.exit(0)
  return true
}

// Masaüstündeki Pusula kısayolu eski klasörü gösteriyorsa bu klasöre bağlanır.
function kisayolOnar(dosya = path.join(app.getPath('desktop'), 'Pusula.lnk')) {
  try {
    const k = shell.readShortcutLink(dosya)
    if (k.appUserModelId !== 'Pusula.Tarayici' || esit(k.target, process.execPath)) return
    shell.writeShortcutLink(dosya, 'update', { ...k, target: process.execPath, args: `"${kok}"`, cwd: kok, icon: path.join(kok, 'ui', 'pusula.ico'), iconIndex: 0 })
  } catch {}
}

// Ana profil Veriler klasöründe, ötekiler Profiller\<kimlik> altında durur. --profil= ile açılır.
function kur(s) {
  const e = module.exports
  yerSec(s)
  const ana = app.getPath('userData')
  e.profilKok = path.join(e.yaninda ? kok : ana, 'Profiller')
  const id = process.argv.map((a) => /^--profil=([a-z0-9]{8})$/.exec(a)?.[1]).find(Boolean)
  if (id && fs.existsSync(path.join(e.profilKok, id))) { app.setPath('userData', path.join(e.profilKok, id)); e.profil = id }
  e.yedekKok = e.yaninda ? path.join(kok, 'Yedekler', path.basename(app.getPath('userData'))) : path.join(app.getPath('userData'), 'Yedekler')
}
function yerSec({ eski = path.join(app.getPath('appData'), 'Pusula'), yeni = path.join(kok, 'Veriler') } = {}) {
  if (yonlendir()) return
  if (path.resolve(app.getPath('userData')).toLowerCase() !== path.resolve(eski).toLowerCase()) return // yer elle seçilmiş
  const surucu = (p) => path.parse(path.resolve(p)).root.toLowerCase()
  if (!fs.existsSync(yeni)) {
    if (app.isPackaged || surucu(kok) === surucu(eski)) return
    if (fs.existsSync(path.join(eski, 'pusula.json'))) {
      if (kullanimda(eski)) {
        dialog.showErrorBox('Önce açık olan Pusula’yı kapat', 'Pusula yeni yerine taşındı. Sekmelerin, şifrelerin ve ayarların da taşınabilmesi için eski Pusula’nın kapalı olması gerekiyor. Onu kapatıp Pusula’yı yeniden aç.')
        return app.exit(0)
      }
      const gecici = yeni + '.gecici'
      try {
        fs.rmSync(gecici, { recursive: true, force: true })
        fs.cpSync(eski, gecici, { recursive: true, filter: (f) => !ONBELLEK.test(path.basename(f)) })
        fs.renameSync(gecici, yeni)
        module.exports.tasindi = true
      } catch (e) {
        console.error('Taşıma', e)
        try { fs.rmSync(gecici, { recursive: true, force: true }) } catch {}
        dialog.showErrorBox('Veriler taşınamadı', 'Pusula bu kez eski yerindeki verilerle açılacak, hiçbir şey kaybolmadı. ' + (e.code === 'ENOSPC' ? 'Yeni sürücüde yer kalmamış.' : String(e.message).slice(0, 200)))
        return
      }
    } else fs.mkdirSync(yeni, { recursive: true })
  }
  app.setPath('userData', yeni)
  module.exports.yaninda = true
}
module.exports = { kur, kullanimda, kisayolOnar, tasindi: false, yaninda: false, profil: '', profilKok: '', yedekKok: '' }
