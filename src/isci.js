// Görünmeyen yardımcı pencere: ekran kaydı ve ses dinleme burada yapılır, iş bitince kapanır. Yalnızca o iş sürerken bellek kullanır.
const path = require('node:path')
const { BrowserWindow, ipcMain, session } = require('electron')
const acik = new Map() // wc id -> iş
let kurulu = false
function kur() {
  if (kurulu) return
  kurulu = true
  const ses = session.fromPartition('isci'), olur = (wc, izin) => ['media', 'display-capture'].includes(izin) && !!wc && acik.has(wc.id)
  ses.setPermissionCheckHandler((wc, izin) => olur(wc, izin))
  ses.setPermissionRequestHandler((wc, izin, cb) => cb(olur(wc, izin)))
  ipcMain.on('isci', (e, v) => { const i = acik.get(e.sender.id); if (i && v && typeof v.ad === 'string') i.mesaj(v) })
}
// Yayını istenen sayfa: izin o sayfa adına sorulur, yalnızca istendiği anda verilir.
const bekleniyor = (wc) => [...acik.values()].some((i) => i.kaynak === wc && Date.now() < i.son)
async function ac(mesaj, kapandi) {
  kur()
  const w = new BrowserWindow({ show: false, width: 320, height: 200, skipTaskbar: true, focusable: false, webPreferences: { preload: path.join(__dirname, 'isci-preload.js'), partition: 'isci', sandbox: true, contextIsolation: true, backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required' } })
  const wc = w.webContents, is = { mesaj, kaynak: null, son: 0 }, no = wc.id
  acik.set(no, is)
  wc.on('will-navigate', (e) => e.preventDefault()); wc.setWindowOpenHandler(() => ({ action: 'deny' }))
  wc.once('render-process-gone', () => { if (!w.isDestroyed()) w.destroy() })
  w.once('closed', () => { acik.delete(no); kapandi?.() })
  await w.loadFile(path.join(__dirname, '..', 'ui', 'isci.html'))
  return {
    yolla: (v) => { if (!w.isDestroyed()) wc.send('is', v) },
    kaynak: (s) => { is.kaynak = s; is.son = Date.now() + 15000; return s.getMediaSourceId(wc) },
    kapat: () => { if (!w.isDestroyed()) w.destroy() }
  }
}
module.exports = { ac, bekleniyor, kapat: () => { for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed() && acik.has(w.webContents.id)) w.destroy() } }
