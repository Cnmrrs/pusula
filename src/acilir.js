// Pop-up engelleyici. Chrome'daki kural: sayfa yalnızca kullanıcı tıklayınca ya da tuşa basınca pencere açabilir,
// her tıklama bir pencereye yeter. Engellenen pencere kaybolmaz, bildirimden açılabilir.
const SURE = 5000
const son = new WeakMap() // webContents -> kullanılmamış son tıklamanın zamanı
const cerceve = new WeakMap() // webContents -> gömülü çerçeveden en son açılan pencerenin zamanı
const izle = (wc) => wc.on('input-event', (_e, g) => { if (['mouseDown', 'mouseUp', 'rawKeyDown', 'keyDown', 'gestureTap', 'touchEnd'].includes(g.type) && g.key !== 'Escape') son.set(wc, Date.now()) })
function hakVar(wc) {
  const t = son.get(wc) || 0, simdi = Date.now()
  son.delete(wc)
  if (simdi - t < SURE) return true
  // Başka siteden gömülü çerçevedeki tıklama buraya haber verilmez, ama tıklanınca odak o çerçeveye geçer. Saniyede bir pencereye yeter.
  let f = null
  try { f = wc.focusedFrame; if (!f || f === wc.mainFrame || f.osProcessId === wc.mainFrame.osProcessId) return false } catch { return false }
  if (simdi - (cerceve.get(wc) || 0) < 1000) return false
  cerceve.set(wc, simdi)
  return true
}
module.exports = { izle, hakVar }
