// Sekmeyi ya da seçilen alanı video olarak kaydeder. Video geldikçe diske yazılır, uzun kayıtlar bellekte birikmez.
const fs = require('node:fs'), path = require('node:path')
const { app, screen, shell } = require('electron')
const isci = require('./isci')
module.exports = function kayit(o) {
  let k = null, son = null
  const klasor = () => path.join(app.getPath('videos'), 'Pusula')
  function bitir(hata) {
    const x = k
    if (!x) return
    k = null; o.degisti()
    x.yaz = x.yaz.then(async () => {
      x.is?.kapat()
      await x.d?.close()
      if (!x.d) return hata && o.not(hata)
      if (!x.boy) { fs.rmSync(x.gecici, { force: true }); return o.not(hata || 'Kayıt boş kaldı.') }
      const yol = x.gecici.replace(/\.yarim$/, '')
      fs.renameSync(x.gecici, yol); son = yol
      o.goster(x.p, { ad: path.basename(yol), mb: Math.max(0.1, x.boy / 1048576), sn: Math.round((x.bitti || Date.now()) / 1000 - x.bas / 1000), yarim: !!hata })
    }).catch((e) => { console.error('Kayıt', e.message); o.not('Kayıt tamamlanamadı. Diskte yer olmayabilir.') })
  }
  async function basla(tur) {
    if (k) return dur()
    const s = o.aktif(), wc = s && o.sayfa()
    if (!wc) return o.not('Önce kaydedeceğin sayfayı aç.')
    const x = k = { p: o.su(), s, is: null, bas: 0, boy: 0, d: null, yaz: Promise.resolve(), gecici: '', alanli: tur === 'alan' }
    try {
      o.kapat()
      let alan = null
      if (tur === 'alan') {
        const a = await o.alanSec(wc)
        if (!a || k !== x) { if (k === x) k = null; return }
        const [w, h] = await wc.executeJavaScript('[innerWidth, innerHeight]')
        alan = { x: Math.max(0, a.x / w), y: Math.max(0, a.y / h), w: a.w / w, h: a.h / h }
      }
      x.is = await isci.ac((v) => {
        if (v.ad === 'basladi' && k === x) {
          const n = new Date(), iki = (y) => String(y).padStart(2, '0'), site = (() => { try { return new URL(wc.getURL()).hostname.replace(/^www\./, '') } catch { return '' } })() || 'sayfa'
          fs.mkdirSync(klasor(), { recursive: true })
          x.gecici = path.join(klasor(), `${site} ${n.getFullYear()}-${iki(n.getMonth() + 1)}-${iki(n.getDate())} ${iki(n.getHours())}.${iki(n.getMinutes())}.${iki(n.getSeconds())}.${v.tur === 'mp4' ? 'mp4' : 'webm'}.yarim`)
          x.yaz = x.yaz.then(async () => { x.d = await fs.promises.open(x.gecici, 'w') })
          x.bas = Date.now(); o.degisti()
        }
        if (v.ad === 'parca') { x.boy += v.veri.length; x.yaz = x.yaz.then(() => x.d.write(Buffer.from(v.veri))); x.yaz.catch(() => { if (k === x) bitir('Diske yazılamadı.') }) }
        if (v.ad === 'bitti') { x.bitti ||= Date.now(); if (k === x) bitir() }
        if (v.ad === 'hata') { console.error('Kayıt', v.neden); if (k === x) bitir('Kayıt başlatılamadı.') }
      }, () => { if (k === x) bitir('Kayıt yarıda kesildi.') })
      if (k !== x || !o.canli(s)) { x.is.kapat(); if (k === x) k = null; return }
      const b = s.view.getBounds(), oran = screen.getDisplayMatching(x.p.win.getBounds()).scaleFactor || 1, kucult = Math.min(1, 2560 / (b.width * oran), 1600 / (b.height * oran)), cift = (y) => Math.max(16, Math.round(y * oran * kucult / 2) * 2)
      x.is.yolla({ is: 'kayit', id: x.is.kaynak(wc), en: cift(b.width), boy: cift(b.height), alan })
    } catch (e) { console.error('Kayıt', e.message); if (k === x) bitir('Kayıt başlatılamadı.') }
  }
  function dur() { if (!k) return; if (!k.bas) return bitir(); k.bitti = Date.now(); k.is?.yolla({ is: 'dur' }); const x = k; setTimeout(() => { if (k === x) bitir() }, 6000) }
  return {
    durum: () => (k?.bas ? { bas: k.bas, sekme: k.s.id, alan: k.alanli } : null), dur, suruyor: () => !!k, bekle: async () => { const x = k; if (!x) return; dur(); for (let i = 0; i < 70 && k === x; i++) await new Promise((r) => setTimeout(r, 100)); await x.yaz.catch(() => {}) },
    komutlar: { kayitBasla: (tur) => basla(tur), kayitDur: dur, kayitGoster: () => son && shell.showItemInFolder(son), kayitAc: () => son && shell.openPath(son) }
  }
}
