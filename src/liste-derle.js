// Ayrı süreç: indirilen metin listelerini tek dosyada derler ve kapanır, belleği Windows'a geri döner.
const fs = require('node:fs')
const { FiltersEngine } = require('@ghostery/adblocker')
process.parentPort.once('message', async ({ data: { metinler, dosya } }) => {
  try {
    const m = await FiltersEngine.fromPrebuiltFull(async (url) => ({ text: async () => metinler[url] }))
    fs.writeFileSync(dosya + '.tmp', m.serialize())
    fs.renameSync(dosya + '.tmp', dosya)
    process.exit(0)
  } catch (e) { console.error(e); process.exit(1) }
})
