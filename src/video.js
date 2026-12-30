// Açık sekmedeki videonun hızı ve sesi, bir de YouTube'daki sponsorlu kısımları atlama.
const { createHash, randomBytes } = require('node:crypto')
const AD = JSON.stringify('_' + randomBytes(9).toString('hex'))
const BUL = 'const l=[...document.querySelectorAll("video,audio")].filter((e)=>e.readyState>0),a=l.find((e)=>!e.paused&&!e.ended)||l.sort((x,y)=>y.duration-x.duration)[0];'
const DURUM = `(()=>{${BUL}if(!a)return null;const k=window[${AD}];return{hiz:a.playbackRate,guc:k?.ses?.get(a)?.gain.value||1,gucOlur:a.currentSrc.startsWith('blob:')||(()=>{try{return new URL(a.currentSrc).origin===location.origin}catch{return false}})()}})()`
const HIZ = (v) => `(()=>{${BUL}if(!a)return false;a.preservesPitch=true;a.playbackRate=${v};return true})()`
// Ses, sayfanın kendi yayınıysa yükseltilebilir. Başka sunucudan gelen seste tarayıcı bunu engeller ve ses tümüyle kesilirdi.
const GUC = (v) => `(()=>{${BUL}if(!a)return false;const k=window[${AD}]||Object.defineProperty(window,${AD},{value:{}})[${AD}];k.ses??=new WeakMap();let g=k.ses.get(a);if(!g){if(${v}===1)return true;k.ctx??=new AudioContext();g=k.ctx.createGain();const s=k.ctx.createDynamicsCompressor();s.threshold.value=-6;s.ratio.value=12;k.ctx.createMediaElementSource(a).connect(g).connect(s).connect(k.ctx.destination);k.ses.set(a,g)}k.ctx.resume();g.gain.value=${v};return true})()`
const ATLA = (id, l) => `(()=>{const k=window[${AD}]||Object.defineProperty(window,${AD},{value:{}})[${AD}];k.sp={id:${JSON.stringify(id)},l:${JSON.stringify(l)}};if(k.spB)return;k.spB=1;document.addEventListener('timeupdate',(e)=>{const v=e.target,s=k.sp;if(!(v instanceof HTMLVideoElement)||v.paused||document.querySelector('.ad-showing')||new URLSearchParams(location.search).get('v')!==s.id)return;const p=s.l.find(([b,c])=>v.currentTime>=b&&v.currentTime<c-.4);if(p){v.currentTime=Math.min(p[1],v.duration-.2)}},true)})()`

const GIT = (t) => `(()=>{if(document.querySelector('.ad-showing'))return false;const a=[...document.querySelectorAll('video')].filter((e)=>e.readyState>0&&e.duration>${t}+3).sort((x,y)=>y.duration-x.duration)[0];if(!a)return false;if(Math.abs(a.currentTime-${t})>4)a.currentTime=${t};return true})()`

module.exports = function video({ ayar }) {
  const cerceveler = (wc) => wc.mainFrame.framesInSubtree.filter((f) => /^https?:/.test(f.url)).slice(0, 12)
  const sor = (f, k) => Promise.race([f.executeJavaScript(k, true).catch(() => null), new Promise((r) => setTimeout(r, 700, null))])
  async function hepsinde(wc, k) { for (const f of cerceveler(wc)) { const s = await sor(f, k); if (s) return s } return null }
  const kimlik = (url) => { try { const u = new URL(url); return /(^|\.)youtube\.com$/.test(u.hostname) && u.pathname === '/watch' && /^[\w-]{11}$/.test(u.searchParams.get('v')) ? u.searchParams.get('v') : null } catch { return null } }
  // Sunucuya videonun adı değil, adının karmasının ilk dört harfi gider: hangi videoyu izlediğin anlaşılmaz.
  async function sponsor(wc, url) {
    const id = kimlik(url)
    if (!id || !ayar('sponsorAtla')) return
    try {
      const y = await wc.session.fetch(`https://sponsor.ajay.app/api/skipSegments/${createHash('sha256').update(id).digest('hex').slice(0, 4)}?categories=["sponsor"]`, { signal: AbortSignal.timeout(8000) })
      if (!y.ok) return
      const v = (await y.json()).find((x) => x.videoID === id)
      const l = (v?.segments || []).filter((s) => s.actionType === 'skip').map((s) => s.segment.map(Number)).filter(([a, b]) => Number.isFinite(a) && b > a)
      if (l.length && !wc.isDestroyed() && kimlik(wc.getURL()) === id) await wc.mainFrame.executeJavaScript(ATLA(id, l)).catch(() => {})
    } catch {}
  }
  return {
    durum: (wc) => (wc ? hepsinde(wc, DURUM) : null), sponsor,
    // Kalınan yerden sürdürme: video yüklenene kadar birkaç kez denenir.
    async devam(wc, t) { for (let i = 0; i < 40 && !wc.isDestroyed(); i++) { await new Promise((r) => setTimeout(r, 500)); if (await hepsinde(wc, GIT(Math.max(0, Number(t) || 0)))) return true } return false },
    hiz: (wc, v) => hepsinde(wc, HIZ(Math.max(0.25, Math.min(4, Number(v) || 1)))),
    guc: (wc, v) => hepsinde(wc, GUC(Math.max(1, Math.min(4, Number(v) || 1))))
  }
}
