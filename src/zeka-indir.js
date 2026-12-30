// Yapay zekânın dosyalarını indirir: çalıştırıcı (llama.cpp) ve dil modeli (Qwen3.5, Apache 2.0).
// Dosyalar kullanıcı isteyince iner, yarıda kalırsa kaldığı yerden sürer, parmak izi tutmazsa kullanılmaz.
const fs = require('node:fs')
const path = require('node:path')
const { createHash } = require('node:crypto')
const DOSYA = [
  { ad: 'motor.zip', boy: 31228562, iz: '67f728bc4dd33dbf12750da5f0c46bc35da8f2274230e580a650d723154722da', url: 'https://github.com/ggml-org/llama.cpp/releases/download/b13816/llama-b13816-bin-win-vulkan-x64.zip' },
  { ad: 'Qwen3.5-4B-Q4_K_M.gguf', boy: 2740937888, iz: '00fe7986ff5f6b463e62455821146049db6f9313603938a70800d1fb69ef11a4', url: 'https://huggingface.co/unsloth/Qwen3.5-4B-GGUF/resolve/e87f176479d0855a907a41277aca2f8ee7a09523/Qwen3.5-4B-Q4_K_M.gguf' }
]
// Aynı indirme konuşma tanıma dosyalarında da kullanılır (ses.js). İlk dosya çalıştırıcının zip'i, kalanlar modeldir.
async function indir({ klasor, getir, ilerle, signal, dosyalar = DOSYA }) {
  const TOPLAM = dosyalar.reduce((a, d) => a + d.boy, 0)
  const gecici = path.join(klasor, 'inen')
  await fs.promises.mkdir(gecici, { recursive: true })
  const yer = await fs.promises.statfs(gecici)
  const var_ = dosyalar.reduce((a, d) => { try { return a + fs.statSync(path.join(gecici, d.ad)).size } catch { return a } }, 0)
  if (yer.bavail * yer.bsize < TOPLAM - var_ + 3e8) throw Object.assign(new Error('yer'), { yer: true })
  let once = 0
  for (const d of dosyalar) {
    const f = path.join(gecici, d.ad), h = createHash('sha256')
    let n = 0
    if (fs.existsSync(f)) {
      if (fs.statSync(f).size > d.boy) fs.rmSync(f)
      else for await (const p of fs.createReadStream(f)) { h.update(p); n += p.length }
    }
    if (n < d.boy) {
      const y = await getir(d.url, { signal, headers: n ? { Range: `bytes=${n}-` } : {} })
      if (!y.ok || (n && y.status !== 206)) { if (n) fs.rmSync(f); throw new Error('indirme ' + y.status) }
      const c = await fs.promises.open(f, 'a')
      try {
        for await (const p of y.body) {
          if (n + p.length > d.boy) throw new Error('boy')
          await c.write(p); h.update(p); n += p.length; ilerle((once + n) / TOPLAM)
        }
      } finally { await c.close() }
    }
    if (n !== d.boy) throw new Error('yarım')
    if (h.digest('hex') !== d.iz) { fs.rmSync(f); throw new Error('parmak izi') }
    once += d.boy
  }
  const motor = path.join(klasor, 'motor'), yeni = path.join(gecici, 'motor')
  fs.rmSync(yeni, { recursive: true, force: true })
  new (require('adm-zip'))(await fs.promises.readFile(path.join(gecici, 'motor.zip'))).extractAllTo(yeni)
  const { ic = '', al } = dosyalar[0], kaynak = path.join(yeni, ic)
  if (al) for (const a of fs.readdirSync(kaynak)) if (!al.test(a)) fs.rmSync(path.join(kaynak, a), { recursive: true, force: true })
  fs.rmSync(motor, { recursive: true, force: true }); fs.renameSync(kaynak, motor)
  fs.mkdirSync(path.join(klasor, 'model'), { recursive: true })
  for (const d of dosyalar.slice(1)) fs.renameSync(path.join(gecici, d.ad), path.join(klasor, 'model', d.ad))
  fs.rmSync(gecici, { recursive: true, force: true })
}
module.exports = { indir, DOSYA }
