// Masaüstüne Pusula kısayolu koyar: node_modules/electron/dist/electron.exe araclar/kisayol.js
const { app, shell } = require('electron')
const fs = require('node:fs')
const path = require('node:path')
app.whenReady().then(() => {
  const kok = path.join(__dirname, '..'), yol = path.join(app.getPath('desktop'), 'Pusula.lnk')
  const tamam = shell.writeShortcutLink(yol, fs.existsSync(yol) ? 'replace' : 'create', { target: process.execPath, args: `"${kok}"`, cwd: kok, description: 'Pusula web tarayıcısı', icon: path.join(kok, 'ui', 'pusula.ico'), iconIndex: 0, appUserModelId: 'Pusula.Tarayici' })
  console.log(tamam ? 'Kısayol hazır: ' + yol : 'Kısayol oluşturulamadı')
  app.exit(tamam ? 0 : 1)
})
