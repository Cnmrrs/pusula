// adm-zip'in yamasız açıkları (dizin dışına yazma, sembolik bağ, zip bombası) nedeniyle
// eklenti paketlerini açan küçük yerine geçen sürüm. Şüpheli her pakette hata verir.
const fs = require('node:fs')
const path = require('node:path')
const zlib = require('node:zlib')

const EN_COK_DOSYA = 20000
const EN_COK_BAYT = 400 * 1024 * 1024

module.exports = class GuvenliZip {
  constructor(tampon) { this.b = Buffer.from(tampon) }

  * girdiler() {
    const b = this.b
    let s = b.length - 22
    const enAz = Math.max(0, s - 65535)
    while (s >= enAz && b.readUInt32LE(s) !== 0x06054b50) s--
    if (s < enAz) throw new Error('Geçersiz zip')
    const adet = b.readUInt16LE(s + 10)
    if (adet > EN_COK_DOSYA) throw new Error('Zip çok fazla dosya içeriyor')
    let p = b.readUInt32LE(s + 16)
    for (let i = 0; i < adet; i++) {
      if (b.readUInt32LE(p) !== 0x02014b50) throw new Error('Zip dizini bozuk')
      const adU = b.readUInt16LE(p + 28)
      yield {
        ad: b.toString('utf8', p + 46, p + 46 + adU), sifreli: b.readUInt16LE(p + 8) & 1, yontem: b.readUInt16LE(p + 10),
        sikisik: b.readUInt32LE(p + 20), acik: b.readUInt32LE(p + 24), kip: b.readUInt32LE(p + 38) >>> 16, yer: b.readUInt32LE(p + 42)
      }
      p += 46 + adU + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32)
    }
  }

  extractAllTo(hedef) {
    const kok = path.resolve(hedef)
    const gorulen = new Set()
    let toplam = 0
    const is = []
    for (const g of this.girdiler()) {
      const yol = path.resolve(kok, g.ad)
      if (g.ad.includes('\0') || /^[\\/]|^[a-z]:/i.test(g.ad) || (yol !== kok && !yol.startsWith(kok + path.sep))) throw new Error('Zip dizin dışına yazmaya çalışıyor')
      if ((g.kip & 0o170000) === 0o120000) throw new Error('Zip sembolik bağ içeriyor')
      if (g.sifreli) throw new Error('Şifreli zip desteklenmiyor')
      if (/[\\/]$/.test(g.ad)) { is.push([yol, null]); continue }
      if (gorulen.has(yol.toLowerCase())) throw new Error('Zip aynı dosyayı iki kez içeriyor')
      gorulen.add(yol.toLowerCase())
      toplam += g.acik
      if (toplam > EN_COK_BAYT) throw new Error('Zip açılınca çok büyük')
      is.push([yol, g])
    }
    // Önce hepsi denetlenir, sonra yazılır.
    for (const [yol, g] of is) {
      if (!g) { fs.mkdirSync(yol, { recursive: true }); continue }
      if (this.b.readUInt32LE(g.yer) !== 0x04034b50) throw new Error('Zip girdisi bozuk')
      const bas = g.yer + 30 + this.b.readUInt16LE(g.yer + 26) + this.b.readUInt16LE(g.yer + 28)
      const ham = this.b.subarray(bas, bas + g.sikisik)
      let icerik
      if (g.yontem === 0) icerik = ham
      else if (g.yontem === 8) icerik = zlib.inflateRawSync(ham, { maxOutputLength: Math.max(1, g.acik) })
      else throw new Error('Desteklenmeyen sıkıştırma')
      if (icerik.length !== g.acik) throw new Error('Zip boyutu tutmuyor')
      fs.mkdirSync(path.dirname(yol), { recursive: true })
      fs.writeFileSync(yol, icerik)
    }
  }
}
