// Yalıtılmış preload'lar require kullanamadığı için kütüphanenin düğme bileşeni tek dosyaya çevrilir.
const fs = require('node:fs')
const path = require('node:path')
const kok = path.join(__dirname, '..')
const k = fs.readFileSync(path.join(kok, 'node_modules/electron-chrome-extensions/dist/cjs/browser-action.js'), 'utf8')
fs.writeFileSync(path.join(kok, 'src/eklenti-dugmeleri.js'), '// araclar/kur.js üretir, elle değiştirme.\n' + k + '\nmodule.exports.injectBrowserAction()\n')
