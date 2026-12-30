// Sızan şifre denetimi (Have I Been Pwned). Şifre ve tam özeti bilgisayardan çıkmaz: özetin yalnızca ilk 5 harfi gönderilir,
// gelen yüzlerce kaydın içinde eşleşme burada aranır.
const { createHash } = require('node:crypto')
const ozet = (s) => createHash('sha1').update(s, 'utf8').digest('hex').toUpperCase()
async function bak(sifreler, getir) {
  const grup = new Map(), sonuc = new Map()
  for (const s of new Set(sifreler)) { const h = ozet(s), k = h.slice(0, 5); if (!grup.has(k)) grup.set(k, []); grup.get(k).push([h.slice(5), s]) }
  const is = [...grup]
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let g; (g = is.pop());) {
      const y = await getir('https://api.pwnedpasswords.com/range/' + g[0], { credentials: 'omit', headers: { 'Add-Padding': 'true' }, signal: AbortSignal.timeout(15000) })
      if (!y.ok) throw new Error('sızıntı ' + y.status)
      const l = new Map((await y.text()).split(/\r?\n/).map((x) => x.trim().split(':')))
      for (const [son, s] of g[1]) sonuc.set(s, Number(l.get(son)) || 0)
    }
  }))
  return sonuc // şifre -> kaç kez görüldüğü
}
module.exports = { bak }
