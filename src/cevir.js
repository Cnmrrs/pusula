// Sayfayı yerinde Türkçeye çevirir. Çeviri bu bilgisayarda yapılır, okunan sayfa hiçbir yere gitmez.
// İngilizce hazır gelir. Başka dillerin dosyası ilk kullanımda sorularak Mozilla'dan bir kez iner ve özeti doğrulanır.
const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const { app, utilityProcess } = require('electron')
const { webMi } = require('./adres')
const SAYFA = require('./cevir-sayfa')

const DUNYA = 996, KOK = path.join(__dirname, '..', 'paketler', 'ceviri'), BOS = 60000
const LISTE = 'https://firefox.settings.services.mozilla.com/v1/buckets/main/collections/translations-models/records', EK = 'https://firefox-settings-attachments.cdn.mozilla.net/'
const DILLER = { de: 'Almanca', fr: 'Fransızca', es: 'İspanyolca', it: 'İtalyanca', pt: 'Portekizce', nl: 'Felemenkçe', pl: 'Lehçe', sv: 'İsveççe', ru: 'Rusça', uk: 'Ukraynaca', bg: 'Bulgarca', el: 'Yunanca', cs: 'Çekçe', fa: 'Farsça', ro: 'Rumence', hu: 'Macarca', da: 'Danca', fi: 'Fince', hr: 'Hırvatça', sr: 'Sırpça', sk: 'Slovakça', id: 'Endonezce', vi: 'Vietnamca', hi: 'Hintçe', he: 'İbranice' }

module.exports = function cevir({ sor, not, getir, bildir }) {
  const inenler = path.join(app.getPath('userData'), 'Diller')
  const klasor = (d) => (d === 'en' ? path.join(KOK, 'en-tr') : path.join(inenler, d + '-en'))
  const tamMi = (d) => ['model.bin', 'lex.bin', 'vocab.spm'].every((f) => fs.existsSync(path.join(klasor(d), f)))
  let isci = null, no = 0, bosZaman = null
  const bekleyen = new Map()
  function gonder(d, metin) {
    if (!isci) {
      const p = (isci = utilityProcess.fork(path.join(__dirname, 'cevir-isci.js'), [], { serviceName: 'Pusula çeviri', stdio: 'ignore' }))
      p.on('message', (m) => { const b = bekleyen.get(m.no); bekleyen.delete(m.no); m.hata ? b?.hata(new Error(m.hata)) : b?.tamam(m.l) })
      p.on('exit', () => { if (isci === p) isci = null; for (const [n, b] of bekleyen) if (b.p === p) { bekleyen.delete(n); b.hata(new Error('Çeviri motoru kapandı')) } })
    }
    clearTimeout(bosZaman); bosZaman = setTimeout(() => { if (!bekleyen.size) { isci?.kill(); isci = null } }, BOS)
    const p = isci
    return new Promise((tamam, hata) => { bekleyen.set(++no, { tamam, hata, p }); p.postMessage({ no, klasor: KOK, yol: d === 'en' ? [klasor('en')] : [klasor(d), klasor('en')], metin }) })
  }
  const kos = (wc, kod) => wc.executeJavaScriptInIsolatedWorld(DUNYA, [{ code: kod }])

  async function dilHazir(d) {
    if (tamMi(d)) return true
    if (!DILLER[d]) { not('Bu dil henüz çevrilemiyor.'); return false }
    let k
    try {
      const y = await getir(LISTE, { credentials: 'omit', signal: AbortSignal.timeout(20000) })
      const l = (await y.json()).data.filter((r) => r.fromLang === d && r.toLang === 'en' && /^1\./.test(r.version)), surum = l.map((r) => r.version).sort((a, b) => /a/.test(a) - /a/.test(b) || parseFloat(b) - parseFloat(a))[0]
      const bul = (t) => l.find((r) => r.version === surum && r.fileType === t)?.attachment
      k = { 'model.bin': bul('model'), 'lex.bin': bul('lex'), 'vocab.spm': bul('vocab') }
    } catch (e) { console.error('Dil listesi', e.message); not('Dil dosyasına ulaşılamadı. İnternetini kontrol et.'); return false }
    if (Object.values(k).some((a) => !a || !/^[0-9a-f]{64}$/.test(a.hash) || !/^[\w./-]+$/.test(a.location) || a.size > 80e6)) { not('Bu dil henüz çevrilemiyor.'); return false }
    if (!await sor(`${DILLER[d]} dil dosyası indirilsin mi?`, `Mozilla’dan bir kez iner, ${Math.round(Object.values(k).reduce((a, b) => a + b.size, 0) / 1e6)} MB. Çeviri bilgisayarında yapılır, sayfa hiçbir yere gitmez.`, 'İndir')) return false
    not(`${DILLER[d]} dil dosyası iniyor`, 6000)
    const gecici = klasor(d) + '.yarim'
    try {
      fs.rmSync(gecici, { recursive: true, force: true }); fs.mkdirSync(gecici, { recursive: true })
      await Promise.all(Object.entries(k).map(async ([f, a]) => {
        const y = await getir(EK + a.location, { credentials: 'omit', signal: AbortSignal.timeout(300000) }), b = Buffer.from(await y.arrayBuffer())
        if (!y.ok || crypto.createHash('sha256').update(b).digest('hex') !== a.hash) throw new Error('Dosya özeti tutmadı: ' + f)
        fs.writeFileSync(path.join(gecici, f), b)
      }))
      fs.rmSync(klasor(d), { recursive: true, force: true }); fs.renameSync(gecici, klasor(d))
      return true
    } catch (e) { console.error('Dil dosyası', e.message); fs.rmSync(gecici, { recursive: true, force: true }); not('Dil dosyası indirilemedi. Birazdan yeniden dene.'); return false }
  }

  // s: sekme. s.cevrili çevrilen siteyi tutar: aynı sitede gezinirken çeviri sürer.
  async function ac(s, kendiliginden) {
    const wc = s.view?.webContents
    if (!wc || !webMi(s.url)) return
    const is = (s.ceviriIsi = {}), gecerli = () => s.ceviriIsi === is && !wc.isDestroyed()
    let bitir
    const gitti = new Promise((r) => { bitir = () => r('gitti') })
    wc.once('did-navigate', bitir); wc.once('destroyed', bitir)
    try {
      const d = await kos(wc, `(${SAYFA})()`)
      if (d === 'tr') { await kos(wc, 'pusulaCeviri.birak()'); s.cevrili = kendiliginden ? s.cevrili : ''; if (!kendiliginden) not('Bu sayfa zaten Türkçe.'); return }
      if (kendiliginden ? !tamMi(d) : !await dilHazir(d)) { if (gecerli()) await kos(wc, 'globalThis.pusulaCeviri?.birak()'); return }
      if (!gecerli()) return
      s.cevrili = new URL(s.url).hostname; bildir()
      if (!kendiliginden) not('Türkçeye çevriliyor', 1800)
      await kos(wc, 'pusulaCeviri.basla()')
      let art = 0
      while (gecerli()) {
        const l = await Promise.race([kos(wc, 'globalThis.pusulaCeviri?.al()'), gitti])
        if (l === 'gitti' || !l || !gecerli()) return
        try {
          const c = await gonder(d, l.map((x) => x[1])); art = 0
          if (gecerli()) await Promise.race([kos(wc, `globalThis.pusulaCeviri?.koy(${JSON.stringify(l.map((x, i) => [x[0], c[i]]))})`), gitti])
        } catch (e) { console.error('Çeviri', e.message); if (++art > 2) { not('Çeviri durdu. Yeniden denemek için bir daha bas.'); return kapat(s) } }
      }
    } catch (e) { if (gecerli() && !/destroyed|navigat/i.test(e.message)) console.error('Çeviri', e.message) } finally { if (!wc.isDestroyed()) { wc.off('did-navigate', bitir); wc.off('destroyed', bitir) } }
  }
  async function kapat(s) {
    s.ceviriIsi = null; s.cevrili = ''; bildir()
    const wc = s.view?.webContents
    if (wc && !wc.isDestroyed()) await kos(wc, 'globalThis.pusulaCeviri?.birak()').catch(() => {})
  }
  return {
    degis: (s) => (s.cevrili ? kapat(s) : ac(s)),
    // Yeni sayfa yüklendi: aynı sitedeyse çeviriyi sürdür.
    yuklendi: (s) => { if (!s.cevrili) return; let h = ''; try { h = new URL(s.url).hostname } catch {} if (h === s.cevrili) ac(s, true); else { s.cevrili = ''; s.ceviriIsi = null } },
    kapatMotor: () => { isci?.kill(); isci = null }
  }
}
