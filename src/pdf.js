// PDF düzenleyici: belge kendi sekmesinde, internete erişimi olmayan ayrı bir oturumda açılır.
const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const { pathToFileURL } = require('node:url')
const { app, dialog, ipcMain, protocol, session } = require('electron')

const SEMA = 'pusula-pdf'
const KOK = path.join(__dirname, '..')
const EN_BUYUK = 300 * 1024 * 1024
const TUR = { html: 'text/html; charset=utf-8', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', wasm: 'application/wasm', gif: 'image/gif', png: 'image/png', ttf: 'font/ttf', pfb: 'application/octet-stream', bcmap: 'application/octet-stream', icc: 'application/octet-stream' }
const CSP = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data: blob:; connect-src 'self' blob: data:; base-uri 'none'; form-action 'none'"
// Sayfanın okuyabildiği klasörler. Başka hiçbir dosya verilmez.
const YERLER = {
  '/': 'ui/pdf', '/ui/': 'ui', '/pdfjs/': 'node_modules/pdfjs-dist', '/pdf-lib/': 'node_modules/pdf-lib/dist', '/fontkit/': 'node_modules/@pdf-lib/fontkit/dist'
}

module.exports = function pdf(o) {
  const belge = (s) => s.pdf
  const pdfMi = (b) => b.subarray(0, 1024).includes('%PDF-')

  function dosyaVer(yol) {
    const on = Object.keys(YERLER).sort((a, b) => b.length - a.length).find((k) => yol.startsWith(k))
    const kok = path.join(KOK, YERLER[on])
    const f = path.normalize(path.join(kok, yol.slice(on.length)))
    if (!f.startsWith(kok + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) return null
    return { b: fs.readFileSync(f), tur: TUR[path.extname(f).slice(1)] || 'application/octet-stream' }
  }
  function cevap(istek) {
    const u = new URL(istek.url), yol = decodeURIComponent(u.pathname)
    try {
      if (yol.startsWith('/belge/')) {
        const s = o.sekmeler().find((x) => x.pdf?.anahtar === yol.slice(7))
        if (!s) return new Response('', { status: 404 })
        if (s.pdf.veri) return new Response(s.pdf.veri, { headers: { 'Content-Type': 'application/pdf' } })
        const st = fs.statSync(s.pdf.yol)
        if (st.size > EN_BUYUK) return new Response('', { status: 413 })
        s.pdf.zaman = st.mtimeMs
        return new Response(fs.readFileSync(s.pdf.yol), { headers: { 'Content-Type': 'application/pdf' } })
      }
      // Türkçe harfler her programda görünsün diye yazılar bu yazı tipiyle belgeye gömülür.
      if (yol === '/yazitipi') return new Response(fs.readFileSync(path.join(process.env.SystemRoot || 'C:\\Windows', 'Fonts', 'arial.ttf')), { headers: { 'Content-Type': 'font/ttf' } })
      const d = dosyaVer(yol)
      if (d) return new Response(d.b, { headers: { 'Content-Type': d.tur, 'Content-Security-Policy': CSP, 'X-Content-Type-Options': 'nosniff' } })
    } catch (e) { console.error('PDF', e.message) }
    return new Response('', { status: 404 })
  }

  function kur() {
    const ses = session.fromPartition(module.exports.BOLUM)
    ses.protocol.handle(SEMA, cevap)
    ses.webRequest.onBeforeRequest((d, cb) => cb({ cancel: !/^(pusula-pdf|blob|data|devtools):/i.test(d.url) }))
    ses.setPermissionRequestHandler((_w, izin, cb) => cb(izin === 'clipboard-sanitized-write'))
    ses.setPermissionCheckHandler((_w, izin) => izin === 'clipboard-sanitized-write')
    ses.on('will-download', (e) => e.preventDefault())
  }

  const yeni = (y) => ({ anahtar: crypto.randomUUID(), ad: 'belge.pdf', yol: '', veri: null, kirli: false, zaman: 0, ...y })
  function ac(url, p, { gizli = false, yanina = null } = {}) {
    const bos = o.aktif()
    const s = o.sekmeAc({ url, gizli, yanina: yanina || (bos?.gizli === gizli ? bos?.id : null), baslik: p.ad, pdf: p })
    if (bos && !bos.url && !bos.gizli) o.sekmeKapat(bos.id)
    return s
  }
  function dosyaAc(yol) {
    const f = path.resolve(yol)
    const acik = o.sekmeler().find((s) => s.pdf?.yol.toLowerCase() === f.toLowerCase())
    if (acik) return o.sekmeSec(acik.id)
    if (!fs.existsSync(f)) return o.not('Bu dosya artık yerinde değil.')
    return ac(pathToFileURL(f).href, yeni({ ad: path.basename(f), yol: f }))
  }
  // Sitede açık olan PDF'in kopyasını düzenleyicide açar. Belge, sekmenin kendi bağlantısıyla (VPN dahil) alınır.
  async function sekmeden(s) {
    if (!s?.url || s.pdf) return
    if (/^file:/.test(s.url)) return dosyaAc(require('node:url').fileURLToPath(s.url))
    const ses = o.oturum(s)
    if (!ses) return
    try {
      const y = await ses.fetch(s.url, { credentials: 'include' })
      if (Number(y.headers.get('content-length')) > EN_BUYUK) return o.not('Bu PDF düzenlemek için çok büyük.')
      const b = Buffer.from(await y.arrayBuffer())
      if (!y.ok || !pdfMi(b)) return o.not('Bu sayfada düzenlenecek bir PDF bulunamadı.')
      let ad = 'belge'
      try { ad = decodeURIComponent(new URL(s.url).pathname.split('/').pop()) || ad } catch {}
      ad = ad.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').slice(0, 120)
      return ac(s.url, yeni({ ad: /\.pdf$/i.test(ad) ? ad : ad + '.pdf', veri: b }), { gizli: s.gizli, yanina: s.id })
    } catch { o.not('PDF indirilemedi.') }
  }

  function yaz(yol, b) {
    const g = `${yol}.${process.pid}.gecici`
    try { fs.writeFileSync(g, b); fs.renameSync(g, yol) } catch (e) { fs.rmSync(g, { force: true }); throw e }
  }
  const IS = {
    bilgi: (s) => ({ ad: s.pdf.ad, anahtar: s.pdf.anahtar, web: !s.pdf.yol, renk: o.renk(s) }),
    kirli: (s, v) => { if (s.pdf.kirli !== !!v) { s.pdf.kirli = !!v; o.bildir() } },
    bulundu: (_s, v) => o.olay('bulundu', { sira: Number(v?.sira) || 0, toplam: Number(v?.toplam) || 0 }),
    kaydet: async (s, { veri, farkli }) => {
      const b = Buffer.from(veri)
      if (!pdfMi(b)) return { hata: 'Belge oluşturulamadı.' }
      const p = belge(s)
      let yol = farkli ? '' : p.yol
      if (yol && fs.existsSync(yol) && Math.abs(fs.statSync(yol).mtimeMs - p.zaman) > 2 && !await o.sor(`${p.ad} başka bir programda değişmiş. Üzerine yazılsın mı?`, 'Oradaki değişiklikler kaybolur.', 'Üzerine yaz')) return { vazgecti: true }
      if (!yol) {
        const oneri = p.yol ? p.yol.replace(/\.pdf$/i, '') + ' (düzenlenmiş).pdf' : path.join(app.getPath('documents'), p.ad)
        const c = await dialog.showSaveDialog(o.pencere(), { title: 'PDF’i kaydet', defaultPath: oneri, filters: [{ name: 'PDF', extensions: ['pdf'] }] })
        if (c.canceled || !c.filePath) return { vazgecti: true }
        yol = c.filePath
      }
      try { yaz(yol, b) } catch (e) { return { hata: ['EBUSY', 'EPERM', 'EACCES'].includes(e.code) ? 'Dosyaya yazılamadı. Başka bir programda açık ya da korumalı olabilir.' : 'Dosya kaydedilemedi.' } }
      Object.assign(p, { yol, ad: path.basename(yol), veri: null, kirli: false, zaman: fs.statSync(yol).mtimeMs })
      s.url = pathToFileURL(yol).href
      s.baslik = p.ad
      o.bildir()
      return { ad: p.ad }
    }
  }
  ipcMain.handle('pdf', (e, ad, v) => {
    const s = o.wcSekmesi(e.sender)
    if (!s?.pdf || e.senderFrame !== e.sender.mainFrame || !e.senderFrame.url.startsWith(SEMA + '://') || !Object.hasOwn(IS, ad)) return null
    return IS[ad](s, v)
  })

  return { ...module.exports, kur, dosyaAc, sekmeden, geri: (url) => { try { const f = require('node:url').fileURLToPath(url); return fs.existsSync(f) ? yeni({ ad: path.basename(f), yol: f }) : null } catch { return null } }, soyle: (s, ad, v) => s.view.webContents.send('pdf', ad, v) }
}
module.exports.BOLUM = 'pdf'
module.exports.PRELOAD = path.join(__dirname, 'pdf-preload.js')
module.exports.ADRES = `${SEMA}://duzenle/index.html`
module.exports.semaKur = () => protocol.registerSchemesAsPrivileged([{ scheme: SEMA, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }])
