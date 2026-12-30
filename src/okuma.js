// Okuma modu, çeviri ve metin seçimi. Kod sayfanın kendi betiklerinden yalıtılmış bir dünyada çalışır.
const fs = require('node:fs')
const { webMi } = require('./adres')
const DUNYA = 992
let kitaplik = null

const OKU = `(() => {
  if (globalThis.__okuma) { globalThis.__okuma(); return 'kapandi' }
  const m = new Readability(document.cloneNode(true), { charThreshold: 250 }).parse()
  if (!m || !m.textContent || m.textContent.trim().length < 250) return 'yok'
  const d = new DOMParser().parseFromString(m.content, 'text/html')
  d.querySelectorAll('script,style,link,iframe,object,embed,form,input,button,meta,base').forEach((e) => e.remove())
  for (const e of d.querySelectorAll('*')) for (const a of [...e.attributes]) if (!['href', 'src', 'srcset', 'alt', 'title', 'colspan', 'rowspan', 'datetime'].includes(a.name) || /^\\s*(javascript|data:text)/i.test(a.value)) e.removeAttribute(a.name)
  const kok = document.createElement('div'); kok.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483646'
  const g = kok.attachShadow({ mode: 'closed' })
  const s = new CSSStyleSheet()
  s.replaceSync(\`:host{--b:19px}.k{position:absolute;inset:0;overflow:auto;background:var(--z);color:var(--y);font:var(--b)/1.68 Georgia,'Iowan Old Style',serif}
  .k.koyu{--z:#211a1f;--y:#e9e1e4;--s:#b3a5ac;--l:#f3bd7f;--c:#3a2f36}.k.acik{--z:#fbfaf8;--y:#24201f;--s:#6b6463;--l:#8a4a10;--c:#dedad6}
  article{max-width:680px;margin:0 auto;padding:72px 28px 120px;overflow-wrap:anywhere}h1{font:650 1.95em/1.2 'Segoe UI Variable Display','Segoe UI',sans-serif;margin:0 0 .35em;text-wrap:balance}h2,h3,h4{font-family:'Segoe UI Variable Display','Segoe UI',sans-serif;line-height:1.3;margin:1.7em 0 .4em}
  .b{color:var(--s);font:.76em/1.5 'Segoe UI',sans-serif;margin:0 0 2.2em}a{color:var(--l)}img,video,svg{max-width:100%;height:auto;border-radius:8px}figure{margin:1.6em 0}figcaption{color:var(--s);font-size:.8em}pre{overflow:auto;padding:14px;background:var(--c);border-radius:8px;font-size:.8em}blockquote{margin:1.4em 0;padding-left:1.1em;border-left:3px solid var(--c);color:var(--s)}table{border-collapse:collapse;display:block;overflow:auto;font-size:.85em}td,th{border:1px solid var(--c);padding:6px 10px}
  nav{position:sticky;top:0;float:right;display:flex;gap:4px;padding:10px}nav button{font:600 14px 'Segoe UI',sans-serif;height:34px;min-width:34px;padding:0 11px;border:0;border-radius:9px;background:var(--c);color:var(--y);cursor:pointer}nav button:focus-visible{outline:2px solid var(--l)}\`)
  g.adoptedStyleSheets = [s]
  const k = document.createElement('div'); k.className = 'k ' + (matchMedia('(prefers-color-scheme: dark)').matches ? 'koyu' : 'acik')
  const a = document.createElement('article'); a.lang = m.lang || document.documentElement.lang || ''
  const h = document.createElement('h1'); h.textContent = m.title
  const b = document.createElement('p'); b.className = 'b'; b.textContent = [m.byline, m.siteName, 'yaklaşık ' + Math.max(1, Math.round(m.textContent.split(/\\s+/).length / 200)) + ' dakika'].filter(Boolean).join(', ')
  a.append(h, b, ...d.body.childNodes)
  const n = document.createElement('nav')
  let boy = 19
  const du = (t, ad, f) => { const x = document.createElement('button'); x.textContent = t; x.title = ad; x.setAttribute('aria-label', ad); x.onclick = f; n.append(x); return x }
  du('A−', 'Yazıyı küçült', () => { boy = Math.max(14, boy - 2); kok.style.setProperty('--b', boy + 'px') }); du('A+', 'Yazıyı büyüt', () => { boy = Math.min(32, boy + 2); kok.style.setProperty('--b', boy + 'px') })
  du('Renk', 'Açık ya da koyu', () => { k.classList.toggle('koyu'); k.classList.toggle('acik') })
  const oku = du('Dinle', 'Sesli oku', () => { if (speechSynthesis.speaking) { speechSynthesis.cancel(); return } const l = m.textContent.replace(/\\s+/g, ' ').match(/.{1,220}(?:[.!?…]|\\s|$)/g) || []; oku.textContent = 'Durdur'; l.forEach((c, i) => { const u = new SpeechSynthesisUtterance(c); u.lang = a.lang || 'tr'; if (i === l.length - 1) u.onend = () => { oku.textContent = 'Dinle' }; u.onerror = () => { oku.textContent = 'Dinle' }; speechSynthesis.speak(u) }) })
  const kapa = () => { speechSynthesis.cancel(); removeEventListener('keydown', tus, true); kok.remove(); document.documentElement.style.overflow = eski; globalThis.__okuma = null }
  du('Kapat', 'Okuma modunu kapat (Esc)', kapa)
  const tus = (e) => { if (e.key === 'Escape') { e.stopPropagation(); kapa() } }
  addEventListener('keydown', tus, true)
  k.append(n, a); g.append(k); const eski = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden'; document.documentElement.append(kok); globalThis.__okuma = kapa
  return 'acildi'
})()`

module.exports = function okuma(o) {
  return {
    okuma: async () => {
      const wc = o.sayfa()
      if (!wc) return
      kitaplik ??= fs.readFileSync(require.resolve('@mozilla/readability/Readability.js'), 'utf8')
      const s = await wc.executeJavaScriptInIsolatedWorld(DUNYA, [{ code: `if (!globalThis.Readability) { ${kitaplik}\n; globalThis.Readability = Readability }` }, { code: OKU }])
      if (s === 'yok') o.not('Bu sayfada okuma moduna uygun bir yazı yok.')
    }
  }
}
