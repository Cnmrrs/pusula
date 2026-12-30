// Ekran görüntüsü. Tüm sayfa, sayfayı kaydırmadan Chromium'un kendi çekim komutuyla parça parça alınır.
const fs = require('node:fs')
const path = require('node:path')
const zlib = require('node:zlib')
const { app, clipboard, nativeImage, shell } = require('electron')
const { once } = require('node:events')

const EN_UZUN = 60000 // satır
const bekle = (ms) => new Promise((r) => setTimeout(r, ms))
const sureli = (p, ms, ne) => Promise.race([p, bekle(ms).then(() => { throw new Error(ne + ' zaman aşımı') })])

// Parçaları tek PNG'ye satır satır yazar, tüm resim aynı anda bellekte durmaz.
function pngYazici(dosya, en, boy) {
  const cikis = fs.createWriteStream(dosya)
  const parca = (tur, veri) => {
    const b = Buffer.alloc(8 + veri.length + 4)
    b.writeUInt32BE(veri.length); b.write(tur, 4, 'latin1'); veri.copy(b, 8)
    b.writeUInt32BE(zlib.crc32(b.subarray(4, 8 + veri.length)), 8 + veri.length)
    cikis.write(b)
  }
  cikis.write(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  const bas = Buffer.alloc(13)
  bas.writeUInt32BE(en); bas.writeUInt32BE(boy, 4); bas[8] = 8; bas[9] = 2
  parca('IHDR', bas)
  const z = zlib.createDeflate({ level: 5 })
  z.on('data', (d) => parca('IDAT', d))
  const hata = new Promise((_t, r) => { cikis.once('error', r); z.once('error', r) })
  hata.catch(() => {})
  return {
    async ekle(bgra, kaynakEn, satir) {
      const s = Buffer.alloc((en * 3 + 1) * satir)
      for (let y = 0; y < satir; y++) {
        let i = y * kaynakEn * 4, j = y * (en * 3 + 1) + 1
        for (let x = 0; x < en; x++, i += 4, j += 3) { s[j] = bgra[i + 2]; s[j + 1] = bgra[i + 1]; s[j + 2] = bgra[i] }
      }
      if (!z.write(s)) await Promise.race([once(z, 'drain'), hata])
    },
    async bitir() { const son = once(z, 'end'); z.end(); await Promise.race([son, hata]); parca('IEND', Buffer.alloc(0)); const k = once(cikis, 'close'); cikis.end(); await Promise.race([k, hata]) }
  }
}

module.exports = function goruntu(o) {
  let son = null
  let calisiyor = false

  async function cek(wc, tur, dosya) {
    const d = wc.debugger
    const bizim = !d.isAttached()
    if (bizim) d.attach('1.3')
    const git = (k, v) => sureli(d.sendCommand(k, v), 20000, k)
    let genisledi = false
    let kaydirma = null
    try {
      let alan = null
      if (tur === 'alan') { alan = await alanSec(wc); if (!alan) return null }
      const { cssContentSize: tum, cssVisualViewport: gor } = await git('Page.getLayoutMetrics')
      const oran = await wc.executeJavaScript('devicePixelRatio')
      if (tur !== 'tam') {
        const r = await git('Page.captureScreenshot', { format: 'png', ...(alan ? { clip: { x: gor.pageX + alan.x, y: gor.pageY + alan.y, width: alan.w, height: alan.h, scale: 1 } } : {}) })
        const b = Buffer.from(r.data, 'base64')
        fs.writeFileSync(dosya, b)
        return { ...nativeImage.createFromBuffer(b).getSize() }
      }
      const en = Math.ceil(gor.clientWidth)
      let boy = Math.min(Math.ceil(tum.height), Math.floor(EN_UZUN / oran))
      // Görünüm geçici olarak sayfa boyuna uzatılır: aşağıdaki resimler de yüklenir, sabit başlıklar bir kez çıkar.
      kaydirma = await wc.executeJavaScript('[scrollX, scrollY]')
      const ilk = Math.min(boy, Math.floor(16000 / oran))
      await wc.executeJavaScriptInIsolatedWorld(991, [{ code: `document.querySelectorAll('img[loading=lazy],iframe[loading=lazy]').forEach((e) => { e.loading = 'eager' }); 0` }]).catch(() => {})
      genisledi = true
      await git('Emulation.setScrollbarsHidden', { hidden: true })
      await git('Emulation.setDeviceMetricsOverride', { width: en, height: ilk, deviceScaleFactor: 0, mobile: false })
      await bekle(500)
      await sureli(wc.executeJavaScriptInIsolatedWorld(991, [{ code: `Promise.race([Promise.all([...document.images].filter((i) => !i.complete).map((i) => new Promise((r) => { i.onload = i.onerror = r }))), new Promise((r) => setTimeout(r, 4000))]).then(() => 1)` }]), 6000, 'resimler').catch(() => {})
      await bekle(250)
      // vh ile boyutlanan sayfalar uzayabilir: ilk ölçülen boy esas alınır.
      const yeni = Math.ceil((await git('Page.getLayoutMetrics')).cssContentSize.height)
      boy = Math.min(Math.max(boy, Math.min(yeni, boy * 1.6)), Math.floor(EN_UZUN / oran)) | 0
      const W = Math.round(en * oran), PARCA = Math.floor(Math.min(4000, 8000 / oran))
      let yaz = null, toplam = 0
      const parcalar = []
      for (let y = 0; y < boy; y += PARCA) parcalar.push([y, Math.min(PARCA, boy - y)])
      const H = parcalar.reduce((t, [, h]) => t + Math.round(h * oran), 0)
      for (const [y, h] of parcalar) {
        const r = await git('Page.captureScreenshot', { format: 'png', captureBeyondViewport: y + h > ilk, clip: { x: 0, y, width: en, height: h, scale: 1 } })
        const im = nativeImage.createFromBuffer(Buffer.from(r.data, 'base64')), b = im.getSize()
        yaz ??= pngYazici(dosya, W, H)
        const satir = Math.round(h * oran)
        if (b.width < W || b.height < satir) throw new Error(`Parça boyu tutmadı ${b.width}x${b.height}`)
        await yaz.ekle(im.toBitmap(), b.width, satir)
        toplam += satir
      }
      await yaz.bitir()
      return { width: W, height: toplam, kesildi: tum.height > boy + 2 }
    } finally {
      if (genisledi) {
        await d.sendCommand('Emulation.setScrollbarsHidden', { hidden: false }).catch(() => {})
        await d.sendCommand('Emulation.clearDeviceMetricsOverride').catch(() => {})
        await bekle(120)
        await wc.executeJavaScript(`scrollTo({ left: ${kaydirma[0]}, top: ${kaydirma[1]}, behavior: 'instant' })`).catch(() => {})
      }
      if (bizim && d.isAttached()) d.detach()
    }
  }

  // Kullanıcı sayfanın üstünde bir dikdörtgen çizer. Esc vazgeçer.
  const alanSec = (wc) => wc.executeJavaScriptInIsolatedWorld(991, [{ code: `new Promise((bitti) => {
    const kok = document.createElement('div'); kok.style.cssText = 'position:fixed;inset:0;z-index:2147483647;cursor:crosshair'
    const g = kok.attachShadow({ mode: 'closed' })
    const k = document.createElement('div'); k.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;box-shadow:0 0 0 99999px rgba(0,0,0,.45);outline:2px solid #fff'
    g.append(k); document.documentElement.append(kok)
    let b = null
    const son = (v) => { removeEventListener('keydown', tus, true); kok.remove(); requestAnimationFrame(() => setTimeout(() => bitti(v), 60)) }
    const tus = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); son(null) } }
    addEventListener('keydown', tus, true)
    const r = (e) => ({ x: Math.min(b.x, e.clientX), y: Math.min(b.y, e.clientY), w: Math.abs(e.clientX - b.x), h: Math.abs(e.clientY - b.y) })
    kok.onpointerdown = (e) => { b = { x: e.clientX, y: e.clientY }; kok.setPointerCapture(e.pointerId) }
    kok.onpointermove = (e) => { if (!b) return; const v = r(e); k.style.cssText += ';left:' + v.x + 'px;top:' + v.y + 'px;width:' + v.w + 'px;height:' + v.h + 'px' }
    kok.onpointerup = (e) => { const v = r(e); son(v.w > 4 && v.h > 4 ? v : null) }
  })` }])

  return {
    cek, alanSec,
    komutlar: {
      goruntu: async (tur) => {
        const wc = o.sayfa()
        if (!wc || calisiyor) return
        calisiyor = true
        try {
          o.kapat()
          if (tur === 'tam') o.not('Tüm sayfa çekiliyor.', 25000)
          const klasor = path.join(app.getPath('pictures'), 'Pusula')
          fs.mkdirSync(klasor, { recursive: true })
          const n = new Date(), iki = (x) => String(x).padStart(2, '0')
          const ad = `${(new URL(wc.getURL()).hostname || 'sayfa').replace(/^www\./, '')} ${n.getFullYear()}-${iki(n.getMonth() + 1)}-${iki(n.getDate())} ${iki(n.getHours())}.${iki(n.getMinutes())}.${iki(n.getSeconds())}.png`
          const dosya = path.join(klasor, ad)
          let b
          await o.yayin(false)
          try { b = await cek(wc, tur, dosya) } catch (e) { try { fs.rmSync(dosya, { force: true }) } catch {} throw e }
          if (!b) return o.kapat()
          son = dosya
          let resim = ''
          // Çok uzun resimde küçük önizleme için ekranda görünen kısım yeter.
          const kucuk = b.height < 9000 ? nativeImage.createFromPath(dosya) : await wc.capturePage().catch(() => null)
          if (kucuk && !kucuk.isEmpty()) resim = kucuk.resize({ width: 330 }).crop({ x: 0, y: 0, width: 330, height: Math.min(230, Math.max(1, Math.floor(kucuk.getSize().height * 330 / kucuk.getSize().width))) }).toDataURL()
          o.goster({ resim, ad, olcu: `${b.width} × ${b.height}${b.kesildi ? ' (sayfanın başı)' : ''}` })
        } catch (e) {
          console.error('Görüntü', e)
          o.not(e.code === 'ENOSPC' ? 'Diskte yer olmadığı için görüntü kaydedilemedi.' : 'Bu sayfanın görüntüsü alınamadı.')
        } finally { calisiyor = false; o.yayin(true) }
      },
      goruntuKopyala: () => { if (!son) return; const r = nativeImage.createFromPath(son); if (r.isEmpty()) return o.not('Görüntü panoya sığmayacak kadar uzun. Dosyadan kullanabilirsin.'); clipboard.writeImage(r); o.not('Görüntü panoya kopyalandı.') },
      goruntuGoster: () => son && shell.showItemInFolder(son),
      goruntuAc: () => son && shell.openPath(son)
    }
  }
}
