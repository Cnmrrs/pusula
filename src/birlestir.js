// İki bilgisayardaki değişiklikleri birleştirir. "taban" en son eşitlenen haldir:
// kim değiştirdiyse onunki alınır, ikisi de değiştirdiyse yazı kaybolmaz.
const crypto = require('node:crypto')

// Bilgisayara özel ayarlar eşitlenmez.
const YEREL = new Set(['indirmeYeri', 'indirmeSor', 'ramSinir', 'vpn', 'camKucuk', 'kasaKilit', 'arka', 'arkaNo', 'arkaRenk', 'cikistaSil'])
const sirali = (v) => (Array.isArray(v) ? v.map(sirali) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => [k, sirali(v[k])])) : v)
const yazi = (v) => JSON.stringify(sirali(v))
const esit = (a, b) => yazi(a) === yazi(b)
const harita = (l, k) => Object.fromEntries((l || []).map((x) => [k(x), x]))
const yerA = (x) => x.url + '\n' + (x.klasor || '')

const al = (veri) => ({
  yer: harita(veri.yerImleri, yerA), not: harita(veri.notlar, (n) => n.id), okuma: harita(veri.okuma, (o) => o.url), hizli: harita(veri.hizli, (h) => h.url),
  ayar: Object.fromEntries(Object.entries(veri.ayarlar).filter(([k]) => !YEREL.has(k)))
})

function birlestir(taban, yerel, uzak) {
  const s = {}
  for (const tur of new Set([...Object.keys(uzak), ...Object.keys(yerel)])) {
    const t = taban?.[tur] || {}, y = yerel[tur] || {}, u = uzak[tur] || {}, c = (s[tur] = {})
    // Bu sürümün bilmediği türler olduğu gibi korunur.
    if (!yerel[tur]) { Object.assign(c, u); continue }
    for (const k of new Set([...Object.keys(u), ...Object.keys(y)])) {
      const a = y[k], b = u[k], e = t[k]
      if (tur === 'ayar' && a === undefined) c[k] = b
      else if (esit(a, b)) c[k] = a
      else if (esit(a, e)) { if (b !== undefined) c[k] = b }
      else if (esit(b, e)) { if (a !== undefined) c[k] = a }
      else if (a === undefined || b === undefined) c[k] = a ?? b
      else if (tur === 'not') {
        c[k] = b
        if (a.metin !== b.metin) { const id = k + '-' + crypto.createHash('sha256').update(a.metin).digest('hex').slice(0, 8); c[id] = { ...a, id } }
      } else c[k] = tur === 'ayar' && !taban ? b : a
    }
  }
  return s
}

// Yerel sıra korunur, yeni gelenler notlarda ve okuma listesinde başa, ötekilerde sona eklenir.
function uygula(veri, s, ayarla) {
  const diz = (l, m, k, basa) => { const kalan = { ...m }, c = []; for (const x of l) { const a = k(x); if (kalan[a]) { c.push(kalan[a]); delete kalan[a] } } const yeni = Object.values(kalan).sort((a, b) => (b.zaman || 0) - (a.zaman || 0)); return basa ? [...yeni, ...c] : [...c, ...yeni] }
  const koy = (alan, y) => { if (!esit(veri[alan], y)) veri[alan] = y }
  koy('yerImleri', diz(veri.yerImleri, s.yer || {}, yerA)); koy('notlar', diz(veri.notlar, s.not || {}, (n) => n.id, true)); koy('okuma', diz(veri.okuma, s.okuma || {}, (o) => o.url, true)); koy('hizli', diz(veri.hizli, s.hizli || {}, (h) => h.url))
  for (const [k, v] of Object.entries(s.ayar || {})) if (!YEREL.has(k) && Object.hasOwn(veri.ayarlar, k) && typeof v === typeof veri.ayarlar[k] && !esit(veri.ayarlar[k], v)) ayarla(k, v)
}
module.exports = { al, birlestir, uygula, esit, yazi }
