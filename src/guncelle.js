// Kurulum programıyla kurulan Pusula kendini GitHub'daki yeni sürümle günceller.
// Yeni sürüm arkada iner, Pusula kapanınca ya da "Yeniden başlat" denince kurulur. Klasörden çalışan sürümde kapalıdır.
const { app } = require('electron')

module.exports = function guncelle(o) {
  const d = { surum: app.getVersion(), paketli: app.isPackaged, asama: '', yeni: '', yuzde: 0 }
  let g = null, saat = null, elle = false
  const yaz = (x) => { Object.assign(d, x); o.bildir() }
  function kur() {
    if (!app.isPackaged) return
    try { g = require('electron-updater').autoUpdater } catch (e) { return console.error('Güncelleme', e.message) }
    g.autoDownload = true; g.autoInstallOnAppQuit = true; g.allowDowngrade = false; g.logger = null
    g.requestHeaders = { 'x-user-staging-id': '0', 'User-Agent': 'Pusula' } // kurulumu tanıtan rastgele kimlik gönderilmesin
    g.on('update-available', (v) => yaz({ asama: 'iniyor', yeni: v.version, yuzde: 0 }))
    g.on('update-not-available', () => { yaz({ asama: 'guncel' }); if (elle) o.not('Pusula güncel.'); elle = false })
    g.on('download-progress', (v) => { const y = Math.floor(v.percent / 5) * 5; if (y !== d.yuzde) yaz({ yuzde: y }) })
    g.on('update-downloaded', (v) => { elle = false; yaz({ asama: 'hazir', yeni: v.version }); o.not(`Pusula ${v.version} hazır. Kapatıp açınca kurulur.`) })
    g.on('error', (e) => { console.error('Güncelleme', e?.message); yaz({ asama: 'hata' }); if (elle) o.not('Güncellemeye bakılamadı. İnternetini kontrol edip yeniden dene.'); elle = false })
    setTimeout(bak, 20000); saat = setInterval(bak, 4 * 3600000); saat.unref?.()
  }
  async function bak() {
    if (!g || ['iniyor', 'hazir'].includes(d.asama)) return
    try { await g.netSession.setProxy(await o.vekil()); await g.checkForUpdates() } catch (e) { console.error('Güncelleme', e?.message) }
  }
  return {
    durum: () => ({ ...d }), kur,
    komutlar: {
      guncelleBak: () => { if (!g) return; if (d.asama === 'hazir') return o.not('Yeni sürüm hazır. Kapatıp açınca kurulur.'); elle = true; return bak() },
      guncelleKur: () => { if (g && d.asama === 'hazir') g.quitAndInstall(true, true) }
    }
  }
}
