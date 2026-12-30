'use strict'
// Karekod (QR) üretici: bayt kipi, M düzeyi, 1-25. sürümler. Dışarıya hiçbir şey göndermez.
window.karekod = (() => {
  const EK = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28] // öbek başına düzeltme baytı
  const OB = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21] // öbek sayısı
  const U = new Uint8Array(512), L = new Uint8Array(256)
  for (let i = 0, x = 1; i < 255; i++) { U[i] = U[i + 255] = x; L[x] = i; x = x << 1 ^ (x & 128 ? 0x11d : 0) }
  const carp = (a, b) => (a && b ? U[L[a] + L[b]] : 0)
  const ham = (v) => { let r = (16 * v + 128) * v + 64; if (v > 1) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v > 6) r -= 36 } return r >> 3 }
  const hizalar = (v) => { if (v < 2) return []; const n = Math.floor(v / 7) + 2, adim = Math.floor((v * 8 + n * 3 + 5) / (n * 4 - 4)) * 2, l = [6]; for (let p = v * 4 + 10; l.length < n; p -= adim) l.splice(1, 0, p); return l }
  function duzelt(d, n) {
    let g = [1]
    for (let i = 0; i < n; i++) { const y = Array(g.length + 1).fill(0); g.forEach((c, j) => { y[j] ^= c; y[j + 1] ^= carp(c, U[i]) }); g = y }
    const r = [...d, ...Array(n).fill(0)]
    for (let i = 0; i < d.length; i++) { const c = r[i]; if (c) g.forEach((x, j) => { r[i + j] ^= carp(x, c) }) }
    return r.slice(d.length)
  }
  function ceza(m) {
    const N = m.length
    let t = 0, kara = 0
    for (const yon of [0, 1]) for (let a = 0; a < N; a++) {
      let s = 1, dizi = ''
      for (let b = 0; b < N; b++) { const x = yon ? m[b][a] : m[a][b]; dizi += x; if (b && x === +dizi[b - 1]) { s++; if (s === 5) t += 3; else if (s > 5) t++ } else s = 1 }
      for (let i = 0; i + 11 <= N; i++) { const p = dizi.slice(i, i + 11); if (p === '10111010000' || p === '00001011101') t += 40 }
    }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { kara += m[y][x]; if (x && y && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x] && m[y][x] === m[y - 1][x - 1]) t += 3 }
    return t + Math.floor(Math.abs(kara * 20 / (N * N) - 10)) * 10
  }
  const MASKE = [(x, y) => (x + y) % 2, (_x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2]
  // Sığmayan metinde null döner. Sonuç 0 ve 1'lerden kare tablo.
  return (metin, zorla) => {
    const b = new TextEncoder().encode(metin)
    let v = 1
    for (; v <= 25; v++) if (4 + (v < 10 ? 8 : 16) + b.length * 8 <= (ham(v) - EK[v] * OB[v]) * 8) break
    if (v > 25) return null
    const yer = ham(v) - EK[v] * OB[v], bit = [], koy = (x, n) => { for (let i = n - 1; i >= 0; i--) bit.push(x >> i & 1) }
    koy(4, 4); koy(b.length, v < 10 ? 8 : 16); b.forEach((x) => koy(x, 8)); koy(0, Math.min(4, yer * 8 - bit.length)); while (bit.length % 8) bit.push(0)
    const d = []; for (let i = 0; i < bit.length; i += 8) d.push(parseInt(bit.slice(i, i + 8).join(''), 2))
    for (let i = 0; d.length < yer; i++) d.push(i % 2 ? 17 : 236)
    const kisa = OB[v] - ham(v) % OB[v], boy = Math.floor(ham(v) / OB[v]) - EK[v], V = [], E = []
    for (let i = 0, k = 0; i < OB[v]; i++) { const n = boy + (i >= kisa); V.push(d.slice(k, k + n)); E.push(duzelt(d.slice(k, k + n), EK[v])); k += n }
    const akis = []
    for (let i = 0; i <= boy; i++) for (const x of V) if (i < x.length) akis.push(x[i])
    for (let i = 0; i < EK[v]; i++) for (const x of E) akis.push(x[i])
    const N = v * 4 + 17, m = Array.from({ length: N }, () => Array(N).fill(0)), sabit = m.map((s) => [...s]), yaz = (x, y, k) => { if (x >= 0 && y >= 0 && x < N && y < N) { m[y][x] = +!!k; sabit[y][x] = 1 } }
    for (let i = 0; i < N; i++) { yaz(6, i, i % 2 === 0); yaz(i, 6, i % 2 === 0) }
    for (const [cx, cy] of [[3, 3], [N - 4, 3], [3, N - 4]]) for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const u = Math.max(Math.abs(i), Math.abs(j)); yaz(cx + i, cy + j, u !== 2 && u !== 4) }
    const H = hizalar(v)
    H.forEach((x, i) => H.forEach((y, j) => { if ((!i && !j) || (!i && j === H.length - 1) || (i === H.length - 1 && !j)) return; for (let a = -2; a <= 2; a++) for (let c = -2; c <= 2; c++) yaz(x + a, y + c, Math.max(Math.abs(a), Math.abs(c)) !== 1) }))
    if (v > 6) { let r = v; for (let i = 0; i < 12; i++) r = r << 1 ^ (r >> 11) * 0x1f25; const q = v << 12 | r; for (let i = 0; i < 18; i++) { const a = N - 11 + i % 3, c = Math.floor(i / 3); yaz(a, c, q >> i & 1); yaz(c, a, q >> i & 1) } }
    const bicim = (k) => {
      let r = k // M düzeyi 00
      for (let i = 0; i < 10; i++) r = r << 1 ^ (r >> 9) * 0x537
      const q = (k << 10 | r) ^ 0x5412, al = (i) => q >> i & 1
      for (let i = 0; i <= 5; i++) yaz(8, i, al(i))
      yaz(8, 7, al(6)); yaz(8, 8, al(7)); yaz(7, 8, al(8))
      for (let i = 9; i < 15; i++) yaz(14 - i, 8, al(i))
      for (let i = 0; i < 8; i++) yaz(N - 1 - i, 8, al(i))
      for (let i = 8; i < 15; i++) yaz(8, N - 15 + i, al(i))
      yaz(8, N - 8, 1)
    }
    bicim(0)
    let i = 0
    for (let sag = N - 1; sag >= 1; sag -= 2) { if (sag === 6) sag = 5; for (let k = 0; k < N; k++) for (let j = 0; j < 2; j++) { const x = sag - j, y = (sag + 1 & 2) === 0 ? N - 1 - k : k; if (!sabit[y][x]) { if (i < akis.length * 8) m[y][x] = akis[i >> 3] >> 7 - (i & 7) & 1; i++ } } }
    const cevir = (k) => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!sabit[y][x] && MASKE[k](x, y) === 0) m[y][x] ^= 1 }
    let en = Infinity, sec = 0
    for (let k = 0; k < 8; k++) { cevir(k); bicim(k); const c = ceza(m); if (c < en) { en = c; sec = k } cevir(k) }
    if (zorla !== undefined) sec = zorla
    cevir(sec); bicim(sec)
    return m
  }
})()
