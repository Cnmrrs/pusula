// Fotoğrafın baskın rengi: arayüzün tonu ve camın hafif boyası buradan gelir.
function oklch(r, g, b) {
  const d = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  r = d(r); g = d(g); b = d(b)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459945 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return { l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, c: Math.hypot(A, B), h: (Math.atan2(B, A) * 180 / Math.PI + 360) % 360 }
}
// p: BGRA baytları
function baskin(p) {
  const N = 24, k = Array.from({ length: N }, () => [0, 0, 0, 0, 0, 0]) // ağırlık, r, g, b, ton x, ton y
  let n = 0, top = 0
  for (let i = 0; i + 3 < p.length; i += 4) {
    const b = p[i] / 255, g = p[i + 1] / 255, r = p[i + 2] / 255, o = oklch(r, g, b)
    n++; top += o.c
    if (o.c < 0.025 || o.l < 0.12 || o.l > 0.97) continue
    const x = k[Math.floor(o.h / 360 * N) % N], a = o.h * Math.PI / 180, w = o.c
    x[0] += w; x[1] += r * w; x[2] += g * w; x[3] += b * w; x[4] += Math.cos(a) * w; x[5] += Math.sin(a) * w
  }
  const ton = (x) => Math.round((Math.atan2(x[5], x[4]) * 180 / Math.PI + 360) % 360), sira = [...k].sort((a, b) => b[0] - a[0]), en = sira[0], ort = n ? top / n : 0
  // Siyah beyaz fotoğrafta renk uydurulmaz.
  if (!n || en[0] < n * 0.004) return { h: 270, v: 250, c: 0.1, r: null }
  const h = ton(en), uzak = (a, b) => { const f = Math.abs(a - b) % 360; return Math.min(f, 360 - f) }
  const iki = sira.find((x) => x[0] > en[0] * 0.22 && uzak(ton(x), h) > 45)
  return { h, v: iki ? ton(iki) : h, c: Math.round(Math.min(1.2, Math.max(0.35, ort / 0.07)) * 100) / 100, r: [1, 2, 3].map((i) => Math.round(en[i] / en[0] * 1000) / 1000) }
}
module.exports = { baskin, oklch }
