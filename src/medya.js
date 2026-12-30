// Çalan medyayı bulur ve yönetir. Başlık ve kapak sitenin kendi medya bilgisinden gelir.
const { app, nativeImage } = require('electron')
const { randomBytes } = require('node:crypto')
// Sayfadaki kayıt, her açılışta değişen gizli bir adla tutulur.
const AD = JSON.stringify('_' + randomBytes(9).toString('hex'))
// Bazı siteler (ör. Spotify) oynatıcıyı sayfaya hiç eklemez, bu yüzden oynatma anında not edilir.
const BETIK = `(()=>{const k={h:{},l:[]};Object.defineProperty(window,${AD},{value:k});
const S=MediaSession.prototype,s=S.setActionHandler;S.setActionHandler=function setActionHandler(a,f){const r=s.apply(this,arguments);if(f)k.h[a]=f;else delete k.h[a];return r};
const M=HTMLMediaElement.prototype,p=M.play;M.play=function play(){if(!k.l.some((r)=>r.deref()===this)){k.l=k.l.filter((r)=>r.deref()).slice(-12);k.l.push(new WeakRef(this))}return p.apply(this,arguments)}})()`
const BUL = `const K=window[${AD}]||{h:{},l:[]},l=[...new Set([...K.l.map((r)=>r.deref()).filter(Boolean),...document.querySelectorAll('video,audio')])].filter((e)=>!e.muted&&e.volume>0&&e.duration>5&&(e.currentTime>0||!e.paused)),oy=l.find((e)=>!e.paused&&!e.ended),a=oy||l[0];`
const DURUM = `(()=>{${BUL}if(!a)return null;const m=navigator.mediaSession?.metadata,g=(x)=>parseInt(x.sizes)||0,r=[...(m?.artwork||[])].sort((x,y)=>g(x)-g(y));return{oynuyor:!!oy,baslik:m?.title||'',sanatci:m?.artist||'',kapak:(r.find((x)=>g(x)>=96)||r.at(-1))?.src||'',onceki:!!K.h.previoustrack,sonraki:!!K.h.nexttrack,goruntu:l.some((e)=>e instanceof HTMLVideoElement&&e.videoWidth>0),pip:!!document.pictureInPictureElement,v:a instanceof HTMLVideoElement&&isFinite(a.duration)&&!document.querySelector('.ad-showing')?{konum:a.currentTime,sure:a.duration,baslik:m?.title||document.title}:null}})()`
// Küçük pencere (PiP): her pencerenin üstünde durur, yeniden basınca kapanır.
const PIP = `(async()=>{if(document.pictureInPictureElement){await document.exitPictureInPicture();return true}${BUL}const v=a instanceof HTMLVideoElement?a:l.find((e)=>e instanceof HTMLVideoElement);if(!v)return false;v.disablePictureInPicture=false;await v.requestPictureInPicture();return true})()`
const YAP = (ne) => ne === 'pip' ? PIP : `(()=>{${BUL}const c=(n)=>K.h[n]&&(K.h[n]({action:n}),true);${ne === 'oynat' ? 'if(!a)return;oy?(c("pause")||oy.pause()):(c("play")||a.play())' : `c("${ne === 'onceki' ? 'previoustrack' : 'nexttrack'}")`}})()`

module.exports = function medya(o) {
  const l = new Map() // webContents -> { son, m, kapak, kapakUrl, gizli, yok }
  const giden = new WeakMap()
  let zaman = null

  app.on('web-contents-created', (_e, wc) => {
    wc.on('media-started-playing', () => { if (!o.bul(wc)) return; const k = l.get(wc) || {}; l.set(wc, { ...k, son: Date.now(), gizli: false, yok: 0 }); planla(250) })
    wc.on('media-paused', () => { if (l.has(wc)) planla(120) })
    wc.once('destroyed', () => { if (l.delete(wc)) hepsi() })
  })
  const planla = (ms) => { clearTimeout(zaman); zaman = setTimeout(bak, ms) }
  const cerceveler = (wc) => wc.mainFrame.framesInSubtree.filter((f) => /^https?:/.test(f.url)).slice(0, 12)
  const sor = (f, k) => Promise.race([f.executeJavaScript(k, true).catch(() => null), new Promise((r) => setTimeout(r, 600, null))])

  async function bak() {
    for (const [wc, k] of [...l]) {
      if (wc.isDestroyed() || !o.bul(wc)) { l.delete(wc); continue }
      let m = null
      for (const f of cerceveler(wc)) if ((m = await sor(f, DURUM))) { k.cerceve = f; break }
      if (!m) { if (++k.yok > 3) l.delete(wc); continue }
      const { v, ...kalan } = m
      m = kalan; k.yok = 0; k.m = m
      if (v) o.izle?.(o.bul(wc), v, k.kapak || '')
      if (m.kapak !== k.kapakUrl) { k.kapakUrl = m.kapak; k.kapak = ''; kapakAl(wc, k, m.kapak) }
    }
    hepsi()
    if (l.size) planla(1300)
  }
  // Kapak, sayfanın kendi oturumundan indirilir: VPN'li sitede yine VPN'den gelir.
  async function kapakAl(wc, k, url) {
    if (!/^https?:/.test(url)) return
    try {
      const y = await wc.session.fetch(url), tur = (y.headers.get('content-type') || '').split(';')[0], b = Buffer.from(await y.arrayBuffer())
      if (!y.ok || !tur.startsWith('image/') || k.kapakUrl !== url) return
      const r = nativeImage.createFromBuffer(b)
      k.kapak = r.isEmpty() ? (b.length < 200000 ? `data:${tur};base64,${b.toString('base64')}` : '') : `data:image/jpeg;base64,${r.resize({ height: 150, quality: 'good' }).toJPEG(80).toString('base64')}`
      hepsi()
    } catch {}
  }
  const uygAdi = (u) => ({ tur: 'uyg', id: u.id, ad: u.ad, ikon: u.ikon || '' })
  function sec(p) {
    const ayar = o.ayar()
    if (ayar === 'kapali') return null
    const s = [...l].filter(([, k]) => k.m && !k.gizli).map(([wc, k]) => ({ k, x: o.bul(wc) })).filter(({ x }) => x && (typeof x.id === 'string' || x.pen === p))
      .sort((a, b) => b.k.m.oynuyor - a.k.m.oynuyor || b.k.son - a.k.son)
    const yap = ({ k, x }) => {
      const u = typeof x.id === 'string' && o.uygulama(x.id.slice(2)), { kapak, ...m } = k.m
      return { ...(u ? uygAdi(u) : { tur: 'sekme', id: x.id, ad: x.baslik, ikon: x.ikon }), gorunur: o.gorunur(p, x), medya: { ...m, kapak: k.kapak || '' } }
    }
    return s.length ? yap(s[0]) : null
  }
  function gonder(p) {
    const cam = p.cam
    if (!cam?.hazirMi()) return
    const v = sec(p), a = JSON.stringify(v)
    if (giden.get(cam) === a) return
    giden.set(cam, a)
    cam.yolla('medya', { v })
  }
  const hepsi = () => o.pencereler().forEach((p) => o.ic(p, gonder, p))
  const kimin = (v) => [...l].find(([wc]) => o.bul(wc)?.id === (v.tur === 'uyg' ? 'u:' + v.id : v.id))
  return {
    BETIK, gonder,
    yap: async (ne, v) => { const b = kimin(v); if (!b?.[1].cerceve) return; await sor(b[1].cerceve, YAP(ne)); planla(180) },
    gizle: (v) => { const b = kimin(v); if (b) b[1].gizli = true; hepsi() }
  }
}
