// Çeviri motoru ayrı süreçte çalışır: iş bitince kapanır ve RAM geri gelir. İnternete çıkmaz.
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const AYAR = 'beam-size: 1\nnormalize: 1.0\nword-penalty: 0\ncpu-threads: 0\ngemm-precision: int8shiftAlphaAll\nskip-cost: true\nalignment: soft\nquiet: true\nquiet-translation: true\nmax-length-break: 128\nmini-batch-words: 1024\nworkspace: 128\nmax-length-factor: 2.0\n'
const GEMM = { int8_prepare_a: 'int8PrepareAFallback', int8_prepare_b: 'int8PrepareBFallback', int8_prepare_b_from_transposed: 'int8PrepareBFromTransposedFallback', int8_prepare_b_from_quantized_transposed: 'int8PrepareBFromQuantizedTransposedFallback', int8_prepare_bias: 'int8PrepareBiasFallback', int8_multiply_and_add_bias: 'int8MultiplyAndAddBiasFallback', int8_select_columns_of_b: 'int8SelectColumnsOfBFallback' }
const modeller = new Map()
let M = null, servis = null

function kur(klasor) {
  return (servis ??= new Promise((tamam, hata) => {
    const Module = {
      print() {}, printErr() {},
      instantiateWasm(info, kabul) {
        const g = Object.fromEntries(Object.entries(GEMM).map(([k, ad]) => [k, (...a) => Module.asm[ad](...a)]))
        WebAssembly.instantiate(fs.readFileSync(path.join(klasor, 'motor.wasm')), { ...info, wasm_gemm: g }).then(({ instance }) => kabul(instance), hata)
        return {}
      },
      onAbort: (e) => hata(new Error('Motor durdu: ' + e)),
      onRuntimeInitialized: () => { M = Module; tamam(new Module.BlockingService({ cacheSize: 0 })) }
    }
    Object.assign(globalThis, { Module, require, __filename: path.join(klasor, 'motor.js'), __dirname: klasor })
    vm.runInThisContext(fs.readFileSync(path.join(klasor, 'motor.js'), 'utf8'), { filename: 'motor.js' })
  }))
}
const bellek = (f, hiza) => { const b = fs.readFileSync(f), m = new M.AlignedMemory(b.length, hiza); m.getByteArrayView().set(new Int8Array(b.buffer, b.byteOffset, b.length)); return m }
function model(k) {
  if (!modeller.has(k)) {
    const v = new M.AlignedMemoryList()
    v.push_back(bellek(path.join(k, 'vocab.spm'), 64))
    modeller.set(k, new M.TranslationModel(AYAR, bellek(path.join(k, 'model.bin'), 256), bellek(path.join(k, 'lex.bin'), 64), v, null))
  }
  return modeller.get(k)
}
process.parentPort.on('message', async ({ data: { no, klasor, yol, metin } }) => {
  try {
    const s = await kur(klasor), m = yol.map(model), g = new M.VectorString(), o = new M.VectorResponseOptions()
    for (const t of metin) { g.push_back(t); o.push_back({ alignment: false, html: true, qualityScores: false }) }
    const c = m.length > 1 ? s.translateViaPivoting(...m, g, o) : s.translate(...m, g, o)
    g.delete(); o.delete()
    const l = metin.map((_, i) => c.get(i).getTranslatedText())
    c.delete()
    process.parentPort.postMessage({ no, l })
  } catch (e) { process.parentPort.postMessage({ no, hata: String(e?.message || e) }) }
})
