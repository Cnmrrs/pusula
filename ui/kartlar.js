'use strict'
// Başlangıç sayfasının canlı kartları: hava, notlar, yarım kalan video. Tutup sürükleyince yer değiştirirler.
{
  IKON.gunes = 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 3v1.500M12 19.500V21M3 12h1.500M19.500 12H21M5.600 5.600l1.100 1.100M17.300 17.300l1.100 1.100M5.600 18.400l1.100-1.100M17.300 6.700l1.100-1.100'
  IKON.bulut = 'M7.500 18a4 4 0 0 1-.3-8A5 5 0 0 1 17 9.500a4.300 4.300 0 0 1-.500 8.500z'
  IKON.yagmur = 'M7.500 14.500a3.700 3.700 0 0 1-.3-7.400A4.800 4.800 0 0 1 16.700 6.600a4 4 0 0 1-.400 7.900M9 17l-1 3M12.500 16.500l-1.300 4M16 17l-1 3'
  IKON.kar = 'M7.500 14a3.700 3.700 0 0 1-.3-7.400A4.800 4.800 0 0 1 16.700 6.100a4 4 0 0 1-.400 7.900M8.500 17.500v.01M12 17v.01M15.500 17.500v.01M10.200 20.500v.01M13.800 20.500v.01'
  IKON.sis = 'M5 8h14M4 12h12M18.500 12H20M7 16h13M4 16h.500M6 20h11'
  IKON.simsek = 'M7.500 14a3.700 3.700 0 0 1-.3-7.400A4.800 4.800 0 0 1 16.700 6.100a4 4 0 0 1-.400 7.900M12.500 11.500L10 16h3.500L11 21'
  const HAVA = (k, g) => (k <= 1 ? [g ? 'gunes' : 'ay2', k ? 'Az bulutlu' : 'Açık'] : k <= 3 ? ['bulut', k === 2 ? 'Parçalı bulutlu' : 'Bulutlu'] : k <= 48 ? ['sis', 'Sisli'] : k <= 57 ? ['yagmur', 'Çiseliyor'] : k <= 67 ? ['yagmur', 'Yağmurlu'] : k <= 77 ? ['kar', 'Karlı'] : k <= 82 ? ['yagmur', 'Sağanak'] : k <= 86 ? ['kar', 'Kar yağışlı'] : ['simsek', 'Fırtınalı'])
  const sureYaz = (s) => (s >= 3600 ? `${Math.floor(s / 3600)} sa ${Math.floor(s % 3600 / 60)} dk` : `${Math.max(1, Math.round(s / 60))} dk`)
  let hava = null, havaZaman = 0

  const TUR = {
    hava: {
      anahtar: () => [D.hava, hava && JSON.stringify(hava)],
      ic() {
        if (!D.hava) {
          const liste = el('div', { className: 'kaListe' })
          let z = null, no = 0
          const g = el('input', { type: 'text', placeholder: 'Şehrini yaz', 'aria-label': 'Şehir', oninput: () => { clearTimeout(z); const n = ++no; z = setTimeout(async () => { const l = await P.sor('sehir', g.value); if (n !== no) return; liste.replaceChildren(...(l === null ? [el('p', {}, 'Hava servisine ulaşılamadı.')] : l.slice(0, 2).map((s) => el('button', { type: 'button', onclick: () => P.yap('havaSec', s) }, el('b', {}, s.ad), el('small', {}, s.alt))))) }, 350) } })
          return [el('h3', {}, 'Hava durumu'), g, liste]
        }
        if (!hava || hava.hata) return [el('h3', {}, D.hava), el('p', {}, hava ? 'Şu an alınamadı.' : 'Bakılıyor')]
        const [im, ad] = HAVA(hava.kod, hava.gunduz)
        return [el('div', { className: 'kaHava' }, el('b', {}, hava.derece + '°'), ikon(im)), el('p', {}, el('strong', {}, hava.ad), `${ad}, ${hava.az}° ile ${hava.cok}° arası`),
          el('div', { className: 'kaSaat' }, ...hava.saat.map((s) => el('span', {}, el('small', {}, s.s), ikon(HAVA(s.kod, s.gunduz)[0]), s.d + '°'))), dugme('kalem', 'Şehri değiştir', () => { hava = null; P.yap('havaSec', null) }, 'dugme kaX')]
      }
    },
    not: {
      anahtar: () => [D.notlar.length, D.notlar.slice(0, 3).map((n) => n.metin)],
      ic() {
        const gun = new Date().toDateString(), bugun = D.notlar.filter((n) => n.metin.trim() && new Date(n.zaman).toDateString() === gun), l = (bugun.length ? bugun : D.notlar.filter((n) => n.metin.trim())).slice(0, 2)
        const g = el('input', { type: 'text', placeholder: 'Not yaz, Enter’a bas', 'aria-label': 'Yeni not' })
        return [el('h3', {}, bugun.length ? 'Bugünkü notlar' : l.length ? 'Son notlar' : 'Notlar'), el('div', { className: 'kaListe tek' }, ...l.map((n) => el('button', { type: 'button', title: n.metin, onclick: () => P.yap('panelAc', 'notlar') }, n.metin.trim().replace(/\s+/g, ' ')))),
          el('form', { onsubmit: (e) => { e.preventDefault(); const m = g.value.trim(); if (m) { g.value = ''; P.yap('notEkle', { metin: m }) } } }, g)]
      }
    },
    video: {
      var: () => D.video, anahtar: () => [D.video?.url, D.video?.baslik, D.video?.kapak.length, Math.round((D.video?.konum || 0) / 20)],
      ic() {
        const v = D.video
        return [v.kapak && el('img', { className: 'kaKapak', src: v.kapak, alt: '', draggable: false }), el('button', { type: 'button', className: 'kaVideo', title: 'Kaldığın yerden sürdür', onclick: () => P.yap('videoDevam', v.url) }, el('span', { className: 'kaOynat' }, ikon('oynat')), el('span', {}, el('strong', {}, v.baslik), el('small', {}, `${sureYaz(v.sure - v.konum)} kaldı`))),
          el('i', { className: 'kaCizgi' }, el('i', { style: `width:${v.konum / v.sure * 100}%` })), dugme('kapat', 'Listeden çıkar', () => P.yap('videoSil', v.url), 'dugme kaX')]
      }
    }
  }
  const gorunen = () => D.ayarlar.kartSira.filter((id) => TUR[id] && (!TUR[id].var || TUR[id].var()))
  function doldur(kok) {
    if (kok.tut) return
    const l = gorunen(), eski = new Map([...kok.children].map((k) => [k.dataset.kart, k]))
    const yeni = l.map((id) => {
      const k = eski.get(id) || el('section', { className: 'ka ka-' + id, 'data-kart': id }), a = JSON.stringify(TUR[id].anahtar())
      // Yazı yazılırken kart baştan çizilmez.
      if (k.anahtar !== a && !(k.anahtar && k.contains(document.activeElement) && document.activeElement.value)) { k.anahtar = a; k.replaceChildren(...TUR[id].ic().filter(Boolean)) }
      return k
    })
    if (yeni.length !== kok.children.length || yeni.some((k, i) => kok.children[i] !== k)) { kok.replaceChildren(...yeni); yeni.forEach((k) => camla(k, 30, 18)) }
    kok.hidden = !yeni.length
  }
  async function havaBak() {
    if (!D.hava || !D.ayarlar.kartSira.includes('hava')) { hava = null; return }
    if (hava?.ad === D.hava && !hava.hata && Date.now() - havaZaman < 10 * 60000) return
    if (Date.now() - havaZaman < 4000 && hava?.ad === D.hava) return
    havaZaman = Date.now()
    hava = await P.sor('hava')
    document.querySelectorAll('.kartlar').forEach(doldur)
  }
  // Sürükleme: kart parmağa yapışır, ötekiler kayarak yer açar. Bırakınca yerine yaylanır.
  function surukle(kok) {
    let t = null
    kok.addEventListener('pointerdown', (e) => { const k = e.target.closest('.ka'); if (k && !e.button && !e.target.closest('input')) t = { k, x: e.clientX, y: e.clientY, bas: false, id: e.pointerId } })
    kok.addEventListener('pointermove', (e) => {
      if (!t) return
      const dx = e.clientX - t.x, dy = e.clientY - t.y
      if (!t.bas) { if (Math.hypot(dx, dy) < 7) return; t.bas = kok.tut = true; t.sol = t.k.offsetLeft; kok.setPointerCapture(t.id); t.k.classList.add('tutuldu') }
      const orta = t.sol + dx + t.k.offsetWidth / 2, oteki = [...kok.children].filter((k) => k !== t.k), sonra = oteki.find((k) => k.offsetLeft + k.offsetWidth / 2 > orta) || null
      if (t.k.nextElementSibling !== sonra) {
        const once = new Map(oteki.map((k) => [k, k.getBoundingClientRect().left]))
        kok.insertBefore(t.k, sonra)
        if (!azMi()) for (const [k, x] of once) { const f = x - k.getBoundingClientRect().left; if (f) k.animate([{ transform: `translateX(${f}px)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,1.35,.4,1)' }) }
      }
      t.k.style.transform = `translate(${t.sol + dx - t.k.offsetLeft}px,${dy * 0.5}px) scale(1.04)`
    })
    for (const o of ['pointerup', 'pointercancel']) kok.addEventListener(o, () => {
      const b = t
      t = null
      if (!b?.bas) return
      kok.tut = false; b.k.classList.remove('tutuldu')
      const eski = b.k.style.transform
      b.k.style.transform = ''
      if (!azMi()) b.k.animate([{ transform: eski }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.2,1.5,.4,1)' })
      kok.addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault() }, { capture: true, once: true }); setTimeout(() => kok.dispatchEvent(new Event('click')), 0)
      const s = [...kok.children].map((k) => k.dataset.kart)
      P.yap('ayar', { ad: 'kartSira', deger: [...s, ...D.ayarlar.kartSira.filter((x) => !s.includes(x))] })
    })
  }
  window.kartlar = () => { const kok = el('div', { className: 'kartlar' }); surukle(kok); doldur(kok); setTimeout(havaBak, 0); return kok }
  window.kartlariTazele = () => { const l = document.querySelectorAll('.kartlar'); if (!l.length) return; l.forEach(doldur); havaBak() }
}
