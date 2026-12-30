// F7: sayfada klavyeyle gezilen yazı imleci. Oklar gezdirir, Shift seçer, Ctrl sözcük atlar, Enter bağlantıyı açar.
// Sayfanın kendi betiklerinden yalıtılmış dünyada çalışır.
module.exports = { DUNYA: 993, kod: (ac) => `(() => {
  globalThis.__imlec?.()
  if (!${!!ac}) return
  const s = getSelection()
  const c = document.createElement('div'); c.style.cssText = 'all:initial;position:fixed;width:2px;z-index:2147483645;pointer-events:none;background:#e8590c;box-shadow:0 0 0 1px #fff'
  document.documentElement.append(c)
  const yazilir = (e) => e && (e.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName))
  const yer = () => {
    if (!s.focusNode) return null
    const r = document.createRange()
    try { r.setStart(s.focusNode, s.focusOffset); r.collapse(true) } catch { return null }
    let b = r.getClientRects()[0]
    if (!b && s.focusNode.nodeType === 3 && s.focusOffset < s.focusNode.length) { r.setEnd(s.focusNode, s.focusOffset + 1); b = r.getClientRects()[0] }
    return b || (s.focusNode.nodeType === 1 ? s.focusNode : s.focusNode.parentElement)?.getBoundingClientRect()
  }
  const ciz = () => { const b = yazilir(document.activeElement) ? null : yer(); c.style.display = b ? 'block' : 'none'; if (b) { c.style.left = b.left - 1 + 'px'; c.style.top = b.top + 'px'; c.style.height = Math.min(b.height || 18, 60) + 'px' } }
  if (!s.focusNode || !yer()) {
    // Ekranda görünen ilk yazıdan başlar.
    const g = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let n; (n = g.nextNode());) { if (!n.data.trim()) continue; const b = n.parentElement.getBoundingClientRect(); if (b.bottom > 8 && b.top < innerHeight && b.width && getComputedStyle(n.parentElement).visibility !== 'hidden') { s.collapse(n, Math.max(0, n.data.search(/\\S/))); break } }
  }
  const TUS = { ArrowLeft: ['left', 'character', 'word'], ArrowRight: ['right', 'character', 'word'], ArrowUp: ['backward', 'line', 'paragraph'], ArrowDown: ['forward', 'line', 'paragraph'], Home: ['backward', 'lineboundary', 'documentboundary'], End: ['forward', 'lineboundary', 'documentboundary'] }
  const tus = (e) => {
    if (!e.isTrusted || e.altKey || e.metaKey || yazilir(document.activeElement)) return
    const t = TUS[e.key]
    if (t) {
      e.preventDefault(); e.stopImmediatePropagation()
      s.modify(e.shiftKey ? 'extend' : 'move', t[0], e.ctrlKey ? t[2] : t[1])
      const b = yer()
      if (b && (b.top < 60 || b.bottom > innerHeight - 60)) scrollBy({ top: b.top < 60 ? b.top - 120 : b.bottom - innerHeight + 120, behavior: 'instant' })
      ciz()
    } else if (e.key === 'Enter' && s.focusNode) { const a = (s.focusNode.nodeType === 1 ? s.focusNode : s.focusNode.parentElement)?.closest('a[href],button'); if (a) { e.preventDefault(); a.click() } }
  }
  addEventListener('keydown', tus, true); document.addEventListener('selectionchange', ciz); addEventListener('scroll', ciz, true); addEventListener('resize', ciz)
  globalThis.__imlec = () => { removeEventListener('keydown', tus, true); document.removeEventListener('selectionchange', ciz); removeEventListener('scroll', ciz, true); removeEventListener('resize', ciz); c.remove(); globalThis.__imlec = null }
  ciz()
})()` }
