'use strict'
// İnternetsiz mini oyunlar. window.oyunlar(kok) kökün içine çizer.
;(() => {
  const el = (t, s, m) => { const e = document.createElement(t); if (s) e.className = s; if (m != null) e.textContent = m; return e }
  const enIyi = (ad, p) => { const b = Math.max(Number(localStorage.getItem('rekor-' + ad)) || 0, p); localStorage.setItem('rekor-' + ad, b); return b }
  const YON = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1] }

  function iki(alan, puanYaz) {
    const izgara = el('div', 'iki')
    const kutular = Array.from({ length: 16 }, () => { const k = el('div'); izgara.append(k); return k })
    let t, puan, bitti
    const ekle = () => { const b = t.flatMap((v, i) => (v ? [] : [i])); if (b.length) t[b[Math.floor(Math.random() * b.length)]] = Math.random() < 0.9 ? 2 : 4 }
    const satir = ([x, y], i) => [0, 1, 2, 3].map((j) => { const k = x + y > 0 ? 3 - j : j; return x ? i * 4 + k : k * 4 + i })
    const kaydir = (h, y) => {
      let kazanc = 0; const yeni = [...h]
      for (let i = 0; i < 4; i++) {
        const s = satir(y, i); const d = s.map((k) => h[k]).filter(Boolean); const c = []
        while (d.length) { const v = d.shift(); if (v === d[0]) { d.shift(); c.push(v * 2); kazanc += v * 2 } else c.push(v) }
        s.forEach((k, j) => { yeni[k] = c[j] || 0 })
      }
      return { yeni, kazanc, degisti: yeni.some((v, k) => v !== h[k]) }
    }
    const ciz = () => {
      t.forEach((v, i) => { kutular[i].textContent = v || ''; kutular[i].className = v ? 'd' + Math.min(v, 2048) : '' })
      puanYaz(puan, enIyi('2048', puan), bitti ? 'Hamle kalmadı' : t.includes(2048) ? '2048 yaptın!' : '')
    }
    const basla = () => { t = Array(16).fill(0); puan = 0; bitti = false; ekle(); ekle(); ciz() }
    alan.append(izgara); basla()
    return {
      basla, dur() {},
      tus(k) {
        const y = YON[k]; if (!y || bitti) return !!y
        const r = kaydir(t, y)
        if (r.degisti) { t = r.yeni; puan += r.kazanc; ekle(); bitti = !Object.values(YON).some((z) => kaydir(t, z).degisti); ciz() }
        return true
      }
    }
  }

  function yilan(alan, puanYaz) {
    const N = 17
    const tuval = el('canvas', 'yilan'); tuval.width = tuval.height = N * 20
    const c = tuval.getContext('2d')
    let govde, yon, sira, yem, saat = null, bitti
    const yemKoy = () => { do yem = [Math.floor(Math.random() * N), Math.floor(Math.random() * N)]; while (govde.some(([x, y]) => x === yem[0] && y === yem[1])) }
    const ciz = () => {
      c.fillStyle = '#1c1119'; c.fillRect(0, 0, N * 20, N * 20)
      c.fillStyle = '#ff8f6b'; c.beginPath(); c.arc(yem[0] * 20 + 10, yem[1] * 20 + 10, 7, 0, 7); c.fill()
      govde.forEach(([x, y], i) => { c.fillStyle = i ? '#f3bd7f' : '#fff1dd'; c.beginPath(); c.roundRect(x * 20 + 1, y * 20 + 1, 18, 18, 5); c.fill() })
      const p = govde.length - 3
      puanYaz(p, enIyi('yilan', p), bitti ? 'Çarptın' : saat ? '' : 'Başlamak için bir ok tuşuna bas')
    }
    const adim = () => {
      if (sira.length) yon = sira.shift()
      const b = [govde[0][0] + yon[0], govde[0][1] + yon[1]]
      const yedi = b[0] === yem[0] && b[1] === yem[1]
      const kuyruk = yedi ? null : govde.pop()
      if (b.some((v) => v < 0 || v >= N) || govde.some(([x, y]) => x === b[0] && y === b[1])) { if (kuyruk) govde.push(kuyruk); bitti = true; dur(); return ciz() }
      govde.unshift(b); if (yedi) yemKoy(); ciz()
    }
    const dur = () => { clearInterval(saat); saat = null }
    const basla = () => { dur(); govde = [[8, 8], [7, 8], [6, 8]]; yon = [1, 0]; sira = []; bitti = false; yemKoy(); ciz() }
    alan.append(tuval); basla()
    return {
      basla, dur,
      tus(k) {
        const y = YON[k]; if (!y || bitti) return !!y
        const o = sira.at(-1) || yon
        if (o[0] !== -y[0] || o[1] !== -y[1]) { if (sira.length < 2) sira.push(y) }
        if (!saat) saat = setInterval(adim, 120)
        return true
      }
    }
  }

  window.oyunlar = (kok) => {
    const secim = el('div', 'oyunSec'); const bilgi = el('div', 'oyunBilgi'); const alan = el('div', 'oyunAlan'); const not = el('p', 'aciklama')
    const yeniden = el('button', 'ana', 'Yeniden başla'); let o = null
    alan.tabIndex = 0; alan.setAttribute('aria-label', 'Oyun alanı, ok tuşlarıyla oynanır')
    const puanYaz = (p, r, m) => { bilgi.replaceChildren(el('span', '', `Puan ${p}`), el('span', '', `Rekor ${r}`)); not.textContent = m || 'Ok tuşları ya da W A S D' }
    const sec = (ad, fn, b) => { o?.dur(); alan.replaceChildren(); o = fn(alan, puanYaz); [...secim.children].forEach((x) => x.classList.toggle('acik', x === b)); alan.focus() }
    for (const [ad, fn] of [['2048', iki], ['Yılan', yilan]]) { const b = el('button', '', ad); b.onclick = () => sec(ad, fn, b); secim.append(b) }
    yeniden.onclick = () => { o.basla(); alan.focus() }
    alan.onkeydown = (e) => { if (!e.ctrlKey && !e.altKey && o.tus(e.key.length === 1 ? e.key.toLowerCase() : e.key)) e.preventDefault() }
    alan.onblur = () => o?.dur()
    kok.replaceChildren(secim, bilgi, alan, not, yeniden)
    secim.firstChild.click()
    return { dur: () => o?.dur(), odak: () => alan.focus() }
  }
})()
