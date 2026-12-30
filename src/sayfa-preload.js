// Web sayfalarında çalışır, sayfaya hiçbir şey açmaz. Reklam gizleme kurallarını erkenden uygular.
const { ipcRenderer, webFrame } = require('electron')
if (/^https?:$/.test(location.protocol)) {
  for (const s of ipcRenderer.sendSync('kalkan-betik', location.href) || []) webFrame.executeJavaScript(s).catch(() => {})

  // Yarım kalmış form varsa sekme en son uyutulur.
  addEventListener('input', (e) => { if (e.isTrusted) ipcRenderer.send('kirli') }, { capture: true, once: true })

  let kz = null
  addEventListener('scroll', () => { kz ??= setTimeout(() => { kz = null; ipcRenderer.send('kaydirma', Math.round(scrollY)) }, 300) }, { passive: true })

  const gorulen = new Set()
  let yeni = { classes: [], ids: [], hrefs: [] }
  let zaman = null
  const ekle = (tur, d) => {
    const k = tur + d
    if (!d || typeof d !== 'string' || gorulen.has(k) || gorulen.size > 20000) return
    gorulen.add(k); yeni[tur].push(d)
  }
  const bak = (e) => {
    if (e.id) ekle('ids', e.id)
    if (e.classList) for (const c of e.classList) ekle('classes', c)
    if (e.localName === 'a') ekle('hrefs', e.href)
  }
  const gonder = () => {
    zaman = null
    if (yeni.classes.length + yeni.ids.length + yeni.hrefs.length) { ipcRenderer.send('kalkan-dom', yeni); yeni = { classes: [], ids: [], hrefs: [] } }
  }
  const tara = (kok) => { bak(kok); kok.querySelectorAll?.('[id],[class],a[href]').forEach(bak); zaman ??= setTimeout(gonder, 150) }
  addEventListener('DOMContentLoaded', () => {
    tara(document.documentElement)
    new MutationObserver((l) => {
      for (const m of l) { if (m.type === 'attributes') tara(m.target); else for (const n of m.addedNodes) if (n.nodeType === 1) tara(n) }
    }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'id'] })
  })
}

if (/^https?:$/.test(location.protocol)) {
  // ---------- Fare hareketleri: sağ tuş basılıyken çizilen yön dizisi ----------
  let h = null
  let menuyuYut = false
  const izAc = () => {
    h.kok = document.createElement('div'); h.kok.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none'
    const g = h.kok.attachShadow({ mode: 'closed' })
    const N = 'http://www.w3.org/2000/svg'
    const s = document.createElementNS(N, 'svg'); s.setAttribute('width', '100%'); s.setAttribute('height', '100%')
    h.cizgi = document.createElementNS(N, 'polyline')
    for (const [k, v] of Object.entries({ fill: 'none', stroke: '#f3bd7f', 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: 0.85 })) h.cizgi.setAttribute(k, v)
    s.append(h.cizgi); g.append(s); document.documentElement.append(h.kok)
  }
  addEventListener('mousedown', (e) => {
    menuyuYut = false
    if (e.button === 2 && e.isTrusted && !e.ctrlKey && !e.shiftKey) {
      h = { x: e.clientX, y: e.clientY, yol: '', nokta: [[e.clientX, e.clientY]] }
      const bu = h
      // Kıpırdatmadan basılı tutunca Halka açılır.
      setTimeout(() => { if (h !== bu || h.yol || !ipcRenderer.sendSync('halka-acik')) return; halka = true; menuyuYut = true; h = null; ipcRenderer.send('halka', { asama: 'ac', x: bu.x, y: bu.y }) }, 260)
    }
  }, true)
  let halka = false
  addEventListener('mousemove', (e) => {
    if (halka) { if (!(e.buttons & 2)) halka = false; ipcRenderer.send('halka', { asama: halka ? 'iz' : 'birak', x: e.clientX, y: e.clientY }); return }
    if (!h) return
    if (!(e.buttons & 2)) { h.kok?.remove(); h = null; return }
    const dx = e.clientX - h.x, dy = e.clientY - h.y
    if (h.kok) { h.nokta.push([e.clientX, e.clientY]); h.cizgi.setAttribute('points', h.nokta.map((p) => p.join()).join(' ')) }
    if (Math.hypot(dx, dy) < 28) return
    const y = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : (dy > 0 ? 'D' : 'U')
    h.x = e.clientX; h.y = e.clientY
    if (!h.kok && ipcRenderer.sendSync('hareket-acik')) izAc()
    if (h.kok && !h.yol.endsWith(y)) { h.yol += y; ipcRenderer.send('hareket', { yol: h.yol, bitti: false }) }
  }, true)
  addEventListener('mouseup', (e) => {
    if (e.button === 2 && halka) { halka = false; menuyuYut = true; e.preventDefault(); return ipcRenderer.send('halka', { asama: 'birak', x: e.clientX, y: e.clientY }) }
    if (e.button !== 2 || !h) return
    h.kok?.remove()
    if (h.yol) { menuyuYut = true; ipcRenderer.send('hareket', { yol: h.yol, bitti: true }) }
    h = null
  }, true)
  addEventListener('contextmenu', (e) => { if (menuyuYut) { menuyuYut = false; e.preventDefault(); e.stopImmediatePropagation() } }, true)

  // ---------- Video penceresi ----------
  addEventListener('enterpictureinpicture', () => ipcRenderer.send('pip', true), true)
  addEventListener('leavepictureinpicture', () => ipcRenderer.send('pip', false), true)

  // ---------- Şifreler ----------
  const gorunur = (e) => e.offsetWidth > 20 && e.offsetHeight > 8 && getComputedStyle(e).visibility !== 'hidden'
  const sifreler = (kok) => [...(kok || document).querySelectorAll('input[type=password]')].filter(gorunur)
  const metinMi = (e) => e instanceof HTMLInputElement && /^(text|email|tel|)$/.test(e.getAttribute('type') || '')
  const kulMu = (e) => metinMi(e) && /user|email|login|account|kullan|posta|identifier/i.test([e.autocomplete, e.name, e.id, e.placeholder, e.getAttribute('aria-label')].join(' '))
  const kulBul = (s) => { const l = [...(s?.form || document).querySelectorAll('input')].filter((e) => metinMi(e) && gorunur(e)); const once = s ? l.filter((e) => e.compareDocumentPosition(s) & 4) : l; return once.filter(kulMu).at(-1) || (s ? once.at(-1) : null) }
  const yeniMi = (e) => e.type === 'password' && (e.autocomplete === 'new-password' || (e.autocomplete !== 'current-password' && sifreler(e.form).length > 1))
  // Şifre kutusu ya da iki adımlı girişin ilk ekranındaki tek kutu (Google, Outlook gibi)
  const GIRIS = /log-?in|log-?on|sign-?in|giri[sş]|oturum|auth|sso/i
  const girisKutusu = (e) => {
    if (!(e instanceof HTMLInputElement)) return false
    if (e.type === 'password') return true
    if (!metinMi(e)) return false
    if (/\b(username|webauthn)\b/.test(e.getAttribute('autocomplete') || '')) return true
    if (!kulMu(e)) return false
    if (sifreler(e.form).length) return true
    return GIRIS.test(location.hostname + location.pathname + location.hash) && [...(e.form || document).querySelectorAll('input')].filter((x) => metinMi(x) && gorunur(x)).length === 1
  }
  // Çerezi engelli sitede oturum açılamaz: giriş sayfası görülünce bir kez haber verilir.
  let girisDendi = false
  function girisBak() {
    if (girisDendi || ![...document.querySelectorAll('input')].some((e) => gorunur(e) && girisKutusu(e) && !yeniMi(e))) return
    girisDendi = true
    ipcRenderer.send('giris-var')
  }
  addEventListener('DOMContentLoaded', () => { for (const t of [300, 1200, 3000, 6000]) setTimeout(girisBak, t) })
  let sonAlan = null
  let sonKul = ''
  const odakla = (e) => {
    const a = e.composedPath()[0]
    // Giriş kutusunda kayıtlı şifreler önerilir, adres bilgisi yalnızca öbür formlarda.
    if (!girisKutusu(a) && (formOdak(a) || !kulMu(a) || !/email/.test(a.autocomplete))) return
    girisBak()
    sonAlan = a
    const r = a.getBoundingClientRect()
    ipcRenderer.send('kasa-odak', { x: r.left, y: r.bottom, yeni: yeniMi(a) })
  }
  // Ad, adres ve iletişim alanları. Türü önce sitenin kendi işaretinden, yoksa adından anlaşılır.
  const OTO = { name: 'tam', 'given-name': 'ad', 'family-name': 'soyad', email: 'eposta', tel: 'tel', 'tel-national': 'tel', 'street-address': 'adres', 'address-line1': 'adres', 'address-level1': 'sehir', 'address-level2': 'ilce', 'postal-code': 'posta', country: 'ulke', 'country-name': 'ulke', organization: 'sirket' }
  const ADLA = [['eposta', /e-?mail|e-?posta/], ['tel', /phone|telefon|\btel\b|\bgsm\b|mobile|cep/], ['posta', /zip|postal|posta.?kodu/], ['ilce', /il[cç]e|district|county/], ['sehir', /city|[sş]ehir|\bil\b|province/], ['ulke', /country|[uü]lke/], ['adres', /address|adres/], ['sirket', /company|organi[sz]ation|[sş]irket|firma/], ['soyad', /last.?name|surname|family|soyad|soyisim/], ['ad', /first.?name|given|\bad(ı|iniz|ınız)?\b|\bisim\b/], ['tam', /full.?name|ad.?soyad|\bname\b/]]
  const bilgiTuru = (e) => {
    if (!(e instanceof HTMLInputElement || e instanceof HTMLTextAreaElement || e instanceof HTMLSelectElement) || (e instanceof HTMLInputElement && !/^(text|email|tel|)$/.test(e.getAttribute('type') || ''))) return null
    const o = (e.getAttribute('autocomplete') || '').toLowerCase().split(/\s+/).find((x) => OTO[x])
    if (o) return OTO[o]
    const m = [e.name, e.id, e.placeholder, e.getAttribute('aria-label'), e.labels?.[0]?.textContent].filter(Boolean).join(' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ').toLowerCase()
    if (/search|\bara\b|user.?name|kullan[ıi]c[ıi]|card|kart|coupon|kupon/.test(m) || e.closest('[role=search]')) return null
    if (/ad.{0,4}soyad/.test(m)) return 'tam'
    return ADLA.find(([, r]) => r.test(m))?.[0] || null
  }
  const formAlanlari = (a) => [...(a.form || a.closest('form') || document).querySelectorAll('input,textarea,select')].filter((e) => gorunur(e) && bilgiTuru(e))
  let sonForm = null
  function formOdak(a) {
    const t = a instanceof HTMLElement && bilgiTuru(a)
    if (!t || a instanceof HTMLSelectElement || sifreler(a.form).length) return false
    if (a.value) return true // dolu kutuda öneri açılmaz
    // Tek başına duran alan (bülten kutusu gibi) için, site açıkça işaretlemedikçe öneri açılmaz.
    if (!a.getAttribute('autocomplete') && new Set(formAlanlari(a).map(bilgiTuru)).size < 2) return false
    sonForm = a
    const r = a.getBoundingClientRect()
    ipcRenderer.send('form-odak', { x: r.left, y: r.bottom })
    return true
  }
  ipcRenderer.on('form-doldur', (_e, { koken, v }) => {
    if (koken !== location.origin || !sonForm?.isConnected) return
    const l = formAlanlari(sonForm), ilceVar = l.some((e) => bilgiTuru(e) === 'ilce'), sehirVar = l.some((e) => bilgiTuru(e) === 'sehir')
    for (const e of l) {
      const t = bilgiTuru(e)
      const d = t === 'tam' ? [v.ad, v.soyad].filter(Boolean).join(' ') : t === 'ilce' && !sehirVar ? v.sehir : t === 'adres' && !ilceVar ? [v.adres, v.ilce].filter(Boolean).join(', ') : v[t]
      if (!d || (e.value && e !== sonForm && !(e instanceof HTMLSelectElement))) continue
      if (e instanceof HTMLSelectElement) { const k = (x) => x.trim().toLocaleLowerCase('tr'), s = [...e.options].find((x) => k(x.text) === k(d) || k(x.value) === k(d)); if (s) { e.value = s.value; for (const t2 of ['input', 'change']) e.dispatchEvent(new Event(t2, { bubbles: true })) } continue }
      yaz(e, d)
    }
  })
  addEventListener('focusin', (e) => { if (e.isTrusted) odakla(e) }, true)
  addEventListener('click', (e) => { if (e.isTrusted && e.composedPath()[0] === document.activeElement) odakla(e) }, true)
  addEventListener('focusout', () => { ipcRenderer.send('kasa-odak', null); ipcRenderer.send('form-odak', null) }, true)
  const yaz = (e, v) => { Object.getOwnPropertyDescriptor(e instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value').set.call(e, v); for (const t of ['input', 'change']) e.dispatchEvent(new Event(t, { bubbles: true })) }
  ipcRenderer.on('kasa-doldur', (_e, { koken, kul, sifre, yeni }) => {
    if (koken !== location.origin) return
    const s = sonAlan?.type === 'password' ? sonAlan : sifreler(sonAlan?.form)[0] || sifreler()[0]
    if (yeni) { (s?.form ? sifreler(s.form) : [s]).forEach((e) => e && yaz(e, sifre)); aday(); return }
    const k = sonAlan && sonAlan.type !== 'password' ? sonAlan : kulBul(s)
    if (k && kul) yaz(k, kul)
    if (s) yaz(s, sifre)
    if (kul) sonKul = kul
  })
  // Giriş denemesi: şifre doluyken form gönderilir, Enter'a ya da bir düğmeye basılır.
  let sonAday = ''
  function aday() {
    const l = sifreler().filter((e) => e.value)
    if (!l.length) { const k = [...document.querySelectorAll('input')].find((e) => kulMu(e) && gorunur(e) && e.value); if (k) sonKul = k.value; return }
    const s = l.length > 1 ? l.at(-1) : l[0]
    const kul = kulBul(s)?.value || sonKul
    const a = kul + '\n' + s.value
    if (a === sonAday) return
    sonAday = a
    ipcRenderer.send('kasa-aday', { kul, sifre: s.value })
  }
  addEventListener('submit', (e) => { if (e.isTrusted) aday() }, true)
  addEventListener('keydown', (e) => { if (e.isTrusted && e.key === 'Enter' && e.target instanceof HTMLInputElement) aday() }, true)
  addEventListener('click', (e) => { if (e.isTrusted && e.target instanceof Element && e.target.closest('button,input[type=submit],[role=button]')) aday() }, true)
}
