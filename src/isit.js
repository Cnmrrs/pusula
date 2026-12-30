// Hızlı açılış: Windows açılınca Pusula'nın dosyalarını bir kez okuyup hemen kapanır, arkada çalışan bir şey kalmaz.
// Böylece günün ilk açılışında program diskten beklenmez. Yalnızca ayardan açılınca Windows başlangıcına eklenir.
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { app, BrowserWindow } = require('electron')

const kok = path.join(__dirname, '..')
const OKU = ['src', 'ui', 'node_modules/@ghostery/adblocker/dist/commonjs', 'node_modules/electron-chrome-extensions/dist', 'node_modules/electron-chrome-web-store/dist', 'node_modules/tldts-experimental/dist/cjs']
async function oku(yol) {
  const d = await fs.promises.stat(yol).catch(() => null)
  if (d?.isDirectory()) for (const a of await fs.promises.readdir(yol)) await oku(path.join(yol, a))
  else if (d && !yol.endsWith('.map')) await fs.promises.readFile(yol).catch(() => {})
}
function calis() {
  try { os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL) } catch {}
  app.setPath('userData', path.join(app.getPath('temp'), 'pusula-isit')) // asıl verilere dokunmaz, açık Pusula'yla çakışmaz
  setTimeout(() => app.exit(0), 20000)
  app.whenReady().then(async () => {
    const w = new BrowserWindow({ show: false, skipTaskbar: true, webPreferences: { sandbox: true } })
    await Promise.all([w.loadURL('data:text/html,<p>.').catch(() => {}), (async () => { for (const y of OKU) await oku(path.join(kok, y)); await oku(path.join(kok, 'Veriler', 'filtreler-tam.bin')) })()])
    app.exit(0)
  })
}
const ayarla = (acik) => app.setLoginItemSettings({ openAtLogin: !!acik, name: 'Pusula hızlı açılış', path: process.execPath, args: [`"${kok}"`, '--isit'] })
module.exports = { calis, ayarla }
