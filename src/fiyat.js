// Fiyat takibi. Ürün sayfaları Pusula açıkken 6 saatte bir gizlice yüklenir, fiyat sayfanın kendisinden okunur. Araya başka bir hizmet girmez.
const { randomUUID } = require('node:crypto')
const bekle = (ms) => new Promise((r) => setTimeout(r, ms))
const ARA = 6 * 3600000, PARA = { '₺': 'TRY', TL: 'TRY', TRY: 'TRY', $: 'USD', USD: 'USD', '€': 'EUR', EUR: 'EUR', '£': 'GBP', GBP: 'GBP' }

// "1.299,90 TL", "$1,299.00", "1299.9" -> sayı
function sayi(m) {
  if (typeof m === 'number') return m > 0 && Number.isFinite(m) ? m : null
  let s = String(m ?? '').trim()
  if (/^\d+(\.\d{1,2})?$/.test(s)) return Number(s) || null
  s = (/\d[\d.,\s\u00a0\u202f']*/.exec(s)?.[0] || '').replace(/[\s\u00a0\u202f']/g, '').replace(/[.,]+$/, '')
  if (!s) return null
  const n = s.lastIndexOf('.'), v = s.lastIndexOf(',')
  if (n >= 0 && v >= 0) { const o = n > v ? '.' : ','; s = s.split(o === '.' ? ',' : '.').join('').replace(o, '.') }
  else if (n >= 0 || v >= 0) { const o = n >= 0 ? '.' : ',', p = s.split(o); s = p.length > 2 || p[1].length === 3 ? p.join('') : p.join('.') }
  const x = Number(s)
  return x > 0 && Number.isFinite(x) ? x : null
}
const para = (m) => { const s = String(m || '').toUpperCase(); return Object.entries(PARA).find(([k]) => s.includes(k))?.[1] || (/^[A-Z]{3}$/.test(s.trim()) ? s.trim() : '') }
const yazi = (f, p) => { try { return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: p || 'TRY', minimumFractionDigits: f % 1 ? 2 : 0 }).format(f) } catch { return `${f} ${p}` } }

// Sayfada çalışır: önce mağazanın arama motorları için yazdığı bilgi, yoksa ekrandaki en büyük fiyat.
const OKU = `(() => {
  const m = (s, a = 'content') => { const e = document.querySelector(s); return e && (e.getAttribute(a) || '').trim() }
  const ad = (m('meta[property="og:title"]') || document.querySelector('h1')?.innerText || document.title || '').trim().slice(0, 160)
  const bul = []
  const gez = (x, d) => {
    if (!x || typeof x !== 'object' || d > 6) return
    if (Array.isArray(x)) return x.forEach((y) => gez(y, d + 1))
    if ([x['@type']].flat().some((t) => /^(Product|ProductGroup)$/.test(t))) {
      for (const o of [x.offers, ...[x.hasVariant].flat().map((v) => v?.offers)].flat()) {
        if (!o) continue
        const s = [o.priceSpecification].flat()[0] || {}, f = o.price ?? o.lowPrice ?? s.price ?? [o.offers].flat()[0]?.price
        if (f !== undefined && f !== '') { bul.push({ fiyat: f, para: o.priceCurrency || s.priceCurrency || '', ad: String(x.name || '').slice(0, 160) }); break }
      }
    }
    for (const k of ['@graph', 'mainEntity', 'itemListElement', 'item']) gez(x[k], d + 1)
  }
  for (const s of document.querySelectorAll('script[type="application/ld+json"]')) { try { gez(JSON.parse(s.textContent), 0) } catch {} }
  if (bul.length) return { ...bul[0], ad: ad || bul[0].ad }
  const f = m('meta[property="product:price:amount"],meta[property="og:price:amount"]')
  if (f) return { fiyat: f, para: m('meta[property="product:price:currency"],meta[property="og:price:currency"]') || '', ad }
  const i = document.querySelector('[itemprop=price]')
  if (i && (i.getAttribute('content') || i.textContent.trim())) return { fiyat: i.getAttribute('content') || i.textContent, para: m('[itemprop=priceCurrency]') || i.textContent, ad }
  const kal = /^(?:[₺$€£]\\s?\\d[\\d.,\\s]*|\\d[\\d.,\\s]*\\s?(?:TL|TRY|USD|EUR|₺|\\$|€|£))$/i
  let en = null
  for (const e of document.querySelectorAll('span,div,p,b,strong,ins,bdi,h2,h3,h4')) {
    if (e.childElementCount > 4) continue
    const t = (e.textContent || '').replace(/\\s+/g, ' ').trim()
    if (t.length > 24 || !kal.test(t)) continue
    const r = e.getBoundingClientRect(), s = getComputedStyle(e)
    if (!r.width || r.top + scrollY > 1400 || s.visibility === 'hidden' || e.closest('del,s,strike') || /line-through/.test(s.textDecorationLine)) continue
    const b = parseFloat(s.fontSize)
    if (!en || b > en.b + .5) en = { b, t }
  }
  return en ? { fiyat: en.t, para: en.t, ad } : null
})()`

module.exports = function fiyat({ veri, kaydet, degisti, not, gorunumAc, dustu, internetVar }) {
  let z = null, calisiyor = false
  const simdi = new Set() // şu an bakılan ürünler
  async function oku(wc) {
    const v = await wc.executeJavaScriptInIsolatedWorld(992, [{ code: OKU }]).catch(() => null), f = v && sayi(v.fiyat)
    return f ? { fiyat: f, para: para(v.para), ad: String(v.ad || '').replace(/\s+/g, ' ').trim() } : null
  }
  async function bakBir(u) {
    if (simdi.has(u.id)) return
    simdi.add(u.id); degisti()
    const g = gorunumAc(), wc = g.webContents
    let v = null
    try {
      wc.setAudioMuted(true); wc.setWindowOpenHandler(() => ({ action: 'deny' }))
      await Promise.race([wc.loadURL(u.url).catch(() => {}), bekle(20000)])
      for (let i = 0; i < 6 && !v && !wc.isDestroyed(); i++) { v = await Promise.race([oku(wc), bekle(4000).then(() => null)]); if (!v) await bekle(1500) }
    } finally { if (!wc.isDestroyed()) wc.close() }
    simdi.delete(u.id)
    if (!veri.fiyat.includes(u)) return
    u.zaman = Date.now()
    // Para birimi değiştiyse iki fiyat karşılaştırılamaz.
    if (!v || (v.para && u.para && v.para !== u.para)) u.hata = true
    else {
      const once = u.fiyat
      u.hata = false; u.fiyat = v.fiyat; u.enAz = Math.min(u.enAz, v.fiyat)
      if (v.fiyat < once - 0.005) { u.once = once; dustu(u, once) } else if (v.fiyat > once + 0.005) u.once = once
    }
    kaydet(); degisti()
  }
  async function tur(hepsi) {
    if (calisiyor) return
    calisiyor = true
    try { for (const u of [...veri.fiyat]) if (veri.fiyat.includes(u) && (hepsi || Date.now() - u.zaman > ARA) && internetVar()) { await bakBir(u); await bekle(hepsi ? 300 : 4000) } } finally { calisiyor = false }
  }
  return {
    oku, sayi, para, yazi, tur,
    baslat: () => { clearInterval(z); setTimeout(() => tur(false), 120000); z = setInterval(() => tur(false), 20 * 60000) },
    liste: () => veri.fiyat.map((u) => ({ ...u, bakiliyor: simdi.has(u.id), yazi: yazi(u.fiyat, u.para), ilkYazi: yazi(u.ilk, u.para), enAzYazi: yazi(u.enAz, u.para) })),
    ekle: (url, v) => {
      const e = veri.fiyat.find((x) => x.url === url)
      if (e) return e
      if (veri.fiyat.length >= 50) { not('En çok 50 ürün takip edilebilir.'); return null }
      const u = { id: randomUUID(), url, ad: v.ad || new URL(url).hostname, para: v.para, ilk: v.fiyat, fiyat: v.fiyat, enAz: v.fiyat, zaman: Date.now(), hata: false }
      veri.fiyat.unshift(u); kaydet(); degisti()
      return u
    },
    komutlar: {
      fiyatSil: (id) => { veri.fiyat = veri.fiyat.filter((x) => x.id !== id); kaydet() },
      fiyatBak: (id) => { if (!internetVar()) return not('İnternet bağlantısı yok.'); if (id) { const u = veri.fiyat.find((x) => x.id === id); if (u) bakBir(u).catch((e) => console.error('Fiyat', e.message)) } else tur(true).catch((e) => console.error('Fiyat', e.message)) }
    }
  }
}
