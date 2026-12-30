// Sayfalar arayüzün üstünde çizildiği için menüler ayrı, saydam bir görünümde açılır.
const path = require('node:path')
const { WebContentsView } = require('electron')

module.exports = function katman(o) {
  let view = null
  let hazir = null
  let acik = null
  let no = 0
  let zaman = null
  let bosta = null
  const wc = () => (view?.webContents && !view.webContents.isDestroyed() ? view.webContents : null)

  function kur() {
    if (wc()) return hazir
    view = new WebContentsView({ webPreferences: { preload: path.join(__dirname, 'preload.js'), sandbox: true, contextIsolation: true } })
    view.setBackgroundColor('#00000000')
    view.setVisible(false)
    const w = view.webContents
    w.on('will-navigate', (e) => e.preventDefault())
    w.setWindowOpenHandler(() => ({ action: 'deny' }))
    // Dışarı tıklayınca menü kapanır.
    w.on('blur', () => { if (acik?.odak && acik.tur !== 'giris') kapat() })
    hazir = new Promise((r) => w.once('did-finish-load', r))
    o.pencere().contentView.addChildView(view)
    w.loadFile(path.join(__dirname, '..', 'ui', 'katman.html'))
    return hazir
  }
  async function ac(k) {
    const eski = acik
    // Aynı düğmeye ikinci basış kapatır.
    if (k.odak && eski?.odak && eski.tur === k.tur) return kapat()
    if (k.odak && kapandi.tur === k.tur && Date.now() - kapandi.zaman < 250) return
    clearTimeout(zaman)
    clearTimeout(bosta)
    const bu = acik = { ...k, no: ++no }
    await kur()
    if (acik !== bu || !wc()) return
    const [, H] = o.pencere().getContentSize()
    wc().send('durum', o.durum())
    const { kapaninca, ...gidecek } = bu
    wc().send('katman', { ...gidecek, enBoy: Math.max(120, H - (bu.y ?? 60) - 24) })
    if (bu.sure) zaman = setTimeout(() => { if (acik === bu) kapat() }, bu.sure)
  }
  function boy({ no: n, w, h }) {
    if (!acik || acik.no !== n) return
    const [W, H] = o.pencere().getContentSize()
    let x = acik.orta ? (W - w) / 2 : acik.sagda ? acik.x - w + 14 : acik.x - 14
    let y = acik.altta ? H - h - 4 : acik.y - 8
    x = Math.max(-8, Math.min(W - w + 8, x)); y = Math.max(0, Math.min(H - h + 16, y))
    view.setBounds({ x: Math.round(x), y: Math.round(y), width: Math.round(w), height: Math.round(h) })
    if (!acik.gosterildi) {
      acik.gosterildi = true
      o.pencere().contentView.addChildView(view) // en üste al
      view.setVisible(true)
      if (acik.odak) view.webContents.focus()
    }
  }
  const kapandi = { tur: '', zaman: 0 }
  function kapat(tur) {
    if (!acik || (tur && acik.tur !== tur)) return
    Object.assign(kapandi, { tur: acik.tur, zaman: Date.now() })
    const odakta = wc()?.isFocused()
    const eski = acik
    acik = null
    clearTimeout(zaman)
    view?.setVisible(false)
    wc()?.send('katman', null)
    // Bir dakika menü açılmazsa süreci kapanır, RAM boşalır.
    clearTimeout(bosta)
    bosta = setTimeout(() => { if (acik || !wc() || !o.pencere()) return; const v = view; view = null; o.pencere().contentView.removeChildView(v); v.webContents.close() }, o.bosta || 60000)
    if (odakta) o.odakGeri()
    eski.kapaninca?.()
  }
  return {
    ac, boy, kapat, wc,
    uste: () => { if (acik?.gosterildi && wc()) o.pencere().contentView.addChildView(view) },
    acikTur: () => acik?.tur || '',
    durum: (d) => { if (acik && wc()) wc().send('durum', d) },
    // Bildirim, açık bir menünün yerine geçmez.
    bildir: (metin, sure = 3800) => { if (!acik || ['not', 'hareket', 'goruntu'].includes(acik.tur)) ac({ tur: 'not', orta: true, altta: true, y: 60, veri: { metin }, sure }) }
  }
}
