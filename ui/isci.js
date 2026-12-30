'use strict'
// Görünmeyen pencerede çalışır: sekmeyi videoya çeker ya da sesi parçalara bölüp ana sürece yollar.
let dur = () => {}
const son = (ad, v = {}) => isci.yolla({ ad, ...v })
const sekme = (id, video) => navigator.mediaDevices.getUserMedia({ audio: { mandatory: { chromeMediaSource: 'tab', chromeMediaSourceId: id }, optional: [{ disableLocalEcho: false }] }, video: video ? { mandatory: { chromeMediaSource: 'tab', chromeMediaSourceId: id, ...video } } : false })
// Yakalanan sekmenin sesi hoparlöre gitmez, buradan geri verilir.
function duyur(akis) { const c = new AudioContext(), k = c.createMediaStreamSource(new MediaStream(akis.getAudioTracks())); k.connect(c.destination); return c }

async function kayit({ id, en, boy, alan }) {
  const akis = await sekme(id, { maxWidth: en, maxHeight: boy, minWidth: en, minHeight: boy, maxFrameRate: 30 }), ses = duyur(akis), v = akis.getVideoTracks()[0]
  let iz = v
  if (alan) {
    const cift = (x) => Math.max(0, Math.floor(x / 2) * 2), g = new MediaStreamTrackGenerator({ kind: 'video' })
    new MediaStreamTrackProcessor({ track: v }).readable.pipeThrough(new TransformStream({
      transform(k, c) {
        const W = k.displayWidth, H = k.displayHeight, r = k.visibleRect, x = cift(alan.x * W), y = cift(alan.y * H), w = Math.max(16, Math.min(cift(alan.w * W), W - x)), h = Math.max(16, Math.min(cift(alan.h * H), H - y))
        try { c.enqueue(new VideoFrame(k, { visibleRect: { x: r.x + x, y: r.y + y, width: cift(w), height: cift(h) }, displayWidth: cift(w), displayHeight: cift(h) })) } finally { k.close() }
      }
    })).pipeTo(g.writable).catch(() => {})
    iz = g
  }
  const tur = ['video/mp4;codecs=avc1.640033,mp4a.40.2', 'video/mp4;codecs=avc1.640033,opus', 'video/webm;codecs=vp9,opus', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t))
  const r = new MediaRecorder(new MediaStream([iz, ...akis.getAudioTracks()]), { mimeType: tur, videoBitsPerSecond: Math.min(12e6, Math.max(2.5e6, en * boy * (alan ? alan.w * alan.h : 1) * 5)), audioBitsPerSecond: 160000 })
  let sira = Promise.resolve()
  r.ondataavailable = (e) => { sira = sira.then(async () => { if (e.data.size) son('parca', { veri: new Uint8Array(await e.data.arrayBuffer()) }) }) }
  r.onerror = (e) => { son('hata', { neden: String(e.error?.message || 'kayıt') }) }
  r.onstop = () => sira.then(() => { akis.getTracks().forEach((t) => t.stop()); ses.close(); son('bitti') })
  dur = () => { if (r.state !== 'inactive') r.stop() }
  v.onended = dur
  r.start(1000)
  son('basladi', { tur: tur.startsWith('video/mp4') ? 'mp4' : 'webm' })
}

// 16 kHz tek kanal WAV
function wav(p) {
  const b = new DataView(new ArrayBuffer(44 + p.length * 2)), y = (i, s) => [...s].forEach((h, j) => b.setUint8(i + j, h.charCodeAt(0)))
  y(0, 'RIFF'); b.setUint32(4, 36 + p.length * 2, true); y(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 16000, true); b.setUint32(28, 32000, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); y(36, 'data'); b.setUint32(40, p.length * 2, true)
  // Sesi kısık videolar da anlaşılsın diye parça kendi en yüksek sesine göre büyütülür.
  let en = 0; for (const x of p) en = Math.max(en, Math.abs(x))
  const k = Math.min(400, 0.9 / (en || 1))
  for (let i = 0; i < p.length; i++) b.setInt16(44 + i * 2, Math.max(-1, Math.min(1, p[i] * k)) * 32767, true)
  return new Uint8Array(b.buffer)
}
// Sesi sessiz aralardan böler. Ortam gürültüsü sürekli ölçülür, eşik ona göre değişir.
async function dinle(akis, { enAz, enCok, ara, tek }) {
  const c = new AudioContext({ sampleRate: 16000 }), k = c.createMediaStreamSource(akis), p = c.createScriptProcessor(1024, 1, 1), sus = c.createGain()
  sus.gain.value = 0; k.connect(p); p.connect(sus); sus.connect(c.destination)
  let l = [], konusma = 0, sessiz = 0, gurultu = tek ? 0.004 : 0.0003, bitti = false, gecen = 0, duyuldu = false
  const kes = () => {
    if (konusma >= 0.2) { const n = l.reduce((t, x) => t + x.length, 0), a = new Float32Array(n); let i = 0; for (const x of l) { a.set(x, i); i += x.length } son('ses', { veri: wav(a), sn: n / 16000 }) }
    l = []; konusma = sessiz = 0
  }
  dur = () => { if (bitti) return; bitti = true; kes(); p.disconnect(); akis.getTracks().forEach((t) => t.stop()); c.close(); son('bitti', { duyuldu }) }
  p.onaudioprocess = (e) => {
    if (bitti) return
    const x = e.inputBuffer.getChannelData(0).slice(), sn = x.length / 16000
    let t = 0; for (const v of x) t += v * v
    const g = Math.sqrt(t / x.length), konusuyor = g > Math.max(tek ? 0.006 : 0.0006, gurultu * 2.6)
    gurultu += (Math.min(g, 0.05) - gurultu) * (g < gurultu ? 0.25 : 0.004)
    gecen += sn; l.push(x)
    if (tek) son('duzey', { v: Math.min(1, g * 9) })
    if (konusuyor) { konusma += sn; sessiz = 0; duyuldu = true } else sessiz += sn
    const boy = l.length * sn
    // Konuşma başlamadan önceki sessizliğin yalnızca sonu tutulur.
    if (!konusma && boy > 0.45) { l = l.slice(-6) }
    if (tek) { if ((konusma && sessiz > ara) || boy > enCok || (!duyuldu && gecen > 8)) dur() } else if (konusma && ((boy > enAz && sessiz > ara) || boy > enCok)) kes()
  }
}
const IS = {
  kayit,
  altyazi: async ({ id }) => { const a = await sekme(id, false); duyur(a); a.getAudioTracks()[0].onended = () => dur(); await dinle(a, { enAz: 2.2, enCok: 7, ara: 0.3 }); son('basladi') },
  mikrofon: async () => { const a = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); await dinle(a, { enCok: 28, ara: 1.3, tek: true }); son('basladi') }
}
isci.dinle((v) => { if (v.is === 'dur') return dur(); IS[v.is]?.(v).catch((e) => son('hata', { neden: e.name + ' ' + e.message })) })
