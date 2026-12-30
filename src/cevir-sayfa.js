// Sayfanın içinde, siteden ayrı bir dünyada çalışır. Yalnızca ekrana yakın yazıları sırayla çevirtir.
// Her parça bir cümle dizisidir: içindeki bağlantı ve kalın yazılar numaralı etiketle gider, geri gelince yerlerine konur.
module.exports = () => {
  if (globalThis.pusulaCeviri) return globalThis.pusulaCeviri.dil
  const ATLA = 'script,style,noscript,code,pre,kbd,samp,svg,math,textarea,input,select,iframe,object,[translate=no],.notranslate,[contenteditable=""],[contenteditable=true]'
  const HARF = /\p{L}{2}/u
  const yapilan = new WeakSet(), yazdik = new WeakMap(), geri = [], sira = new Map()
  let no = 0, bekleyen = null, kapali = false
  const kac = (m) => m.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const coz = (m) => m.replace(/&(lt|gt|quot|amp|#39|nbsp);/g, (_, a) => ({ lt: '<', gt: '>', quot: '"', amp: '&', '#39': "'", nbsp: '\u00a0' })[a])
  const metinler = (e) => { const l = [], y = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); while (y.nextNode()) if (y.currentNode.nodeValue.trim()) l.push(y.currentNode); return l }
  // Bir satır içi öğe tek yazı taşıyorsa cümlenin parçasıdır.
  const parca = (n) => {
    if (n.nodeType === 3) return { n, t: n }
    if (n.nodeType !== 1 || n.matches(ATLA) || n.shadowRoot || n.querySelector('br,img,video,button,input,' + ATLA)) return null
    const l = metinler(n)
    return l.length === 1 && getComputedStyle(n).display.startsWith('inline') ? { n, t: l[0] } : null
  }
  const goz = new IntersectionObserver((l) => { for (const x of l) if (x.isIntersecting && sira.has(x.target)) { hazir.push(...sira.get(x.target)); sira.delete(x.target); goz.unobserve(x.target); ver() } }, { rootMargin: '90% 0px' })
  const hazir = [], yolda = new Map()
  function blok(e) {
    if (yapilan.has(e)) return
    yapilan.add(e)
    const dizi = []
    let c = []
    const bitir = () => { if (c.some((p) => HARF.test(p.t.nodeValue))) dizi.push(c); c = [] }
    for (const n of [...e.childNodes]) { if (n.nodeType === 8) continue; const p = parca(n); if (p) c.push(p); else { bitir(); if (n.nodeType === 1) gez(n) } }
    bitir()
    if (dizi.length) { sira.set(e, [...(sira.get(e) || []), ...dizi.map((p) => ({ e, p }))]); goz.observe(e) }
  }
  function gez(k) {
    if (k.nodeType === 1 && (k.closest(ATLA) || k.isContentEditable)) return
    if (k.shadowRoot) { for (const x of k.shadowRoot.children) gez(x); izle(k.shadowRoot) }
    if ([...k.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim())) return blok(k)
    for (const x of k.children) gez(x)
  }
  function ver() {
    if (!bekleyen || !hazir.length) return
    const b = bekleyen, l = []
    bekleyen = null
    // Araya giren işler ekranı bekletmesin diye toplu iş küçük tutulur.
    for (let u = 0; hazir.length && l.length < 24 && u < 1800;) {
      const s = hazir.shift()
      if (!s.e.isConnected) continue
      s.ilk = s.p.map((p) => p.t.nodeValue)
      const m = s.p.map((p, i) => `<i x=${i}>${kac(p.t.nodeValue.replace(/\s+/g, ' '))}</i>`).join('')
      if (m.length > 9000) continue
      const id = ++no
      yolda.set(id, s); l.push([id, m]); u += m.length
    }
    if (l.length) b(l); else bekleyen = b
  }
  function koy(l) {
    for (const [id, m] of l) {
      const s = yolda.get(id)
      yolda.delete(id)
      if (!s || kapali || s.p.some((p, i) => p.n.parentNode !== s.e || p.t.nodeValue !== s.ilk[i])) continue
      const akis = []
      let x = null
      for (const y of m.split(/(<[^>]*>)/)) { const a = /^<i x="?(\d+)"?/.exec(y); if (a) x = +a[1]; else if (y[0] === '<') x = null; else if (y) { const i = x ?? akis.at(-1)?.[0] ?? 0; if (!s.p[i]) continue; if (akis.at(-1)?.[0] === i) akis.at(-1)[1] += y; else akis.push([i, y]) } }
      const gorulen = new Set(), dizilis = [], ek = []
      for (const [i, y] of akis) {
        const p = s.p[i], t = coz(y)
        if (!gorulen.has(i)) { gorulen.add(i); dizilis.push([p.n, p.t, t]) } else if (p.n === p.t) { const n = document.createTextNode(''); ek.push(n); dizilis.push([n, n, t]) } else { const d = dizilis.find((q) => q[1] === p.t); d[2] += t }
      }
      if (!dizilis.length) continue
      const son = s.p.at(-1).n.nextSibling
      geri.push({ e: s.e, p: s.p, ilk: s.ilk, ek })
      for (const [i, p] of s.p.entries()) if (!gorulen.has(i)) yaz(p.t, '')
      dizilis.forEach(([n, t, m2], i) => {
        // Sözcükler yapışmasın: özgün boşluk kenarda korunur.
        if (i === 0) m2 = /^\s*/.exec(s.ilk[0])[0] + m2.trimStart()
        if (i === dizilis.length - 1) m2 = m2.trimEnd() + /\s*$/.exec(s.ilk.at(-1))[0]
        yaz(t, m2)
        if (n.nextSibling !== son || n.parentNode !== s.e) s.e.insertBefore(n, son)
      })
    }
    for (const g of gozcu) g.takeRecords()
    return geri.length
  }
  const yaz = (t, m) => { yazdik.set(t, m); t.nodeValue = m }
  const gozcu = [], izlenen = new WeakSet(), kirli = new Set()
  let z = null
  function izle(k) {
    if (izlenen.has(k)) return
    izlenen.add(k)
    const g = new MutationObserver((l) => {
      for (const m of l) {
        if (m.type === 'characterData') { if (yazdik.get(m.target) !== m.target.nodeValue && m.target.parentElement) kirli.add(m.target.parentElement) } else for (const n of m.addedNodes) { if (n.nodeType === 1) kirli.add(n); else if (n.nodeType === 3 && n.nodeValue.trim() && yazdik.get(n) !== n.nodeValue && n.parentElement) kirli.add(n.parentElement) }
      }
      if (kirli.size) z ??= setTimeout(() => { z = null; const l2 = [...kirli]; kirli.clear(); for (const e of l2) if (e.isConnected) { yapilan.delete(e); gez(e) } }, 350)
    })
    g.observe(k, { childList: true, subtree: true, characterData: true })
    gozcu.push(g)
  }
  // Dilini bul: önce yazının kendisi, sonra sayfanın söylediği.
  const ornek = (document.body?.innerText || '').slice(0, 6000), soz = {
    tr: 've bir bu için ile da de çok daha olarak olan gibi', en: 'the and of to in is that for with on are this', de: 'der die und das ist nicht mit ein für den von zu', fr: 'le la les et des est une dans pour que qui pas', es: 'el los las que del una por con para es en se', it: 'il di che per una con sono della non del più gli',
    pt: 'os uma para com não que dos mais por ao em do', nl: 'de het een van en dat niet zijn voor met op te', pl: 'nie się jest że na do to jak przez od dla oraz', sv: 'och att det som är på för med inte av till en' }
  const say = Object.entries(soz).map(([d, s]) => { const k = new Set(s.split(' ')); return [d, (ornek.toLowerCase().match(/\p{L}+/gu) || []).filter((w) => k.has(w)).length] }).sort((a, b) => b[1] - a[1])
  const yaziSistemi = [['ja', /[\u3040-\u30ff]/g], ['ko', /[\uac00-\ud7af]/g], ['zh-Hans', /[\u4e00-\u9fff]/g], ['ru', /[\u0400-\u04ff]/g], ['ar', /[\u0600-\u06ff]/g], ['el', /[\u0370-\u03ff]/g], ['he', /[\u0590-\u05ff]/g]].find(([, r]) => (ornek.match(r) || []).length > ornek.length * 0.12)
  const soylenen = (document.documentElement.lang || '').toLowerCase().split('-')[0]
  let dil = yaziSistemi ? (yaziSistemi[0] === 'ru' && ['uk', 'bg', 'sr', 'be'].includes(soylenen) ? soylenen : yaziSistemi[0] === 'ar' && ['fa', 'ur'].includes(soylenen) ? soylenen : yaziSistemi[0]) : say[0][1] >= 4 && say[0][1] > say[1][1] * 1.25 ? say[0][0] : soylenen || 'en'
  globalThis.pusulaCeviri = {
    dil,
    basla() { izle(document.body); gez(document.body) },
    al: () => new Promise((r) => { bekleyen = r; ver() }),
    koy,
    // Özgün hal: yazılar, sıra ve eklenen parçalar geri alınır.
    birak() {
      kapali = true; for (const g of gozcu) g.disconnect(); goz.disconnect(); clearTimeout(z); bekleyen?.(null)
      for (const { e, p, ilk, ek } of geri.reverse()) {
        for (const n of ek) n.remove()
        p.forEach((q, i) => { if (yazdik.get(q.t) === q.t.nodeValue) q.t.nodeValue = ilk[i] })
        if (p.every((q) => q.n.parentNode === e)) { const isaret = document.createComment(''); e.insertBefore(isaret, p.map((q) => q.n).reduce((a, b) => (a.compareDocumentPosition(b) & 2 ? b : a))); for (const q of p) e.insertBefore(q.n, isaret); isaret.remove() }
      }
      delete globalThis.pusulaCeviri
    }
  }
  return dil
}
