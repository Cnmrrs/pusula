// Konuşmayı yazıya çevirir (whisper.cpp, bu bilgisayarda). Sesle yazma ve canlı altyazı bunu kullanır. Ses diske yazılmaz, dışarı gitmez.
const fs = require('node:fs'), http = require('node:http'), net = require('node:net'), path = require('node:path')
const { spawn } = require('node:child_process')
const { randomBytes } = require('node:crypto')
const isci = require('./isci')
const DOSYA = [
  { ad: 'motor.zip', boy: 9168428, iz: 'ecca07b277d943e9b9f4712856a144b857271a6b333104e511e1988e80db582b', url: 'https://github.com/ggml-org/whisper.cpp/releases/download/b5907/whisper-bin-x64.zip', ic: 'Release', al: /^(whisper-server\.exe|whisper\.dll|ggml.*\.dll)$/ },
  { ad: 'ggml-small-q5_1.bin', boy: 190085487, iz: 'ae85e4a935d7a567bd102fe55afc16bb595bdb618e11b2fc7591bc08120411bb', url: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/5359861c739e955e79d9a303bcbc70fb988958b1/ggml-small-q5_1.bin' },
  { ad: 'ggml-silero-v6.2.0.bin', boy: 885098, iz: '2aa269b785eeb53a82983a20501ddf7c1d9c48e33ab63a41391ac6c9f7fb6987', url: 'https://huggingface.co/ggml-org/whisper-vad/resolve/9ffd54a1e1ee413ddf265af9913beaf518d1639b/ggml-silero-v6.2.0.bin' }
]
const BOSTA = 60000
// Sessizlikte modelin uydurduğu bilinen kalıplar
const UYDURMA = /^[\s.\-–—♪*()[\]]*$|altyaz[ıi]\s*m\.?\s*k|^\W*(izlediğiniz için teşekkür|abone ol)[^.]*\W*$|amara\.org|^\s*[[(*].*[\])*]\s*$/i

const TAM = function (m) {
  let e = window.__pusulaAlt
  if (m === null || !document.fullscreenElement) { e?.kok.remove(); window.__pusulaAlt = null; return }
  if (!e) {
    const kok = document.createElement('div'), p = document.createElement('p')
    kok.popover = 'manual'; kok.style.cssText = 'all:initial;position:fixed;inset:auto 0 9vh;margin:0 auto;width:fit-content;max-width:72vw;border:0;padding:0;background:none;overflow:visible;pointer-events:none'
    kok.attachShadow({ mode: 'closed' }).append(p); p.style.cssText = 'margin:0;padding:12px 26px;border-radius:24px;background:rgb(14 22 27 / .74);color:#fff;font:550 26px/1.38 "Segoe UI",sans-serif;text-align:center;white-space:pre-line;box-shadow:inset 0 1px 0 #ffffff66,inset 0 0 0 1px #ffffff1f,0 10px 34px #0007'
    document.fullscreenElement.append(kok); e = window.__pusulaAlt = { kok, p }
  }
  e.p.textContent = m; e.p.style.display = m ? '' : 'none'
  try { if (!e.kok.matches(':popover-open')) e.kok.showPopover() } catch {}
}
module.exports = function ses(o) {
  const KOK = path.join(o.klasor, 'ses'), MOTOR = path.join(KOK, 'motor', 'whisper-server.exe'), model = (i) => path.join(KOK, 'model', DOSYA[i].ad)
  const kurulu = () => [MOTOR, model(1), model(2)].every((f) => fs.existsSync(f))
  let motor = null, bostaZ = null, inis = null
  let mik = null // { p, is, asama }
  let alt = null // { p, s, is, sira, l, dil }
  const disari = (p) => ({ kurulu: kurulu(), iniyor: inis ? inis.oran : null, mikrofon: mik?.p === p ? mik.asama : null, altyazi: alt?.p === p ? { sekme: alt.s.id, l: alt.l, hazir: alt.hazir } : null })
  const yay = () => { for (const p of o.pencereler()) o.yolla(p, disari(p)); tamYaz() }
  // Sayfa tam ekrandayken cam gizlidir: altyazı sayfanın en üst katmanına yazılır, sitenin kendi kodu ona erişemez.
  let tamda = null
  function tamYaz() {
    const a = alt && alt.p.tamEkran === alt.s.id && o.canli(alt.s) ? alt : null, wc = a?.s.view.webContents || tamda
    if (!wc || wc.isDestroyed()) { tamda = null; return }
    tamda = a ? wc : null
    wc.executeJavaScriptInIsolatedWorld(993, [{ code: `(${TAM})(${JSON.stringify(a ? a.l.join('\n') : null)})` }]).catch(() => {})
  }

  const kapat = () => { clearTimeout(bostaZ); const m = motor; motor = null; try { m?.p?.kill() } catch {} }
  const bosal = () => { clearTimeout(bostaZ); bostaZ = setTimeout(() => { if (mik || alt) bosal(); else kapat() }, BOSTA) }
  function istek(m, yol, govde, tur) {
    return new Promise((r, h) => {
      const q = http.request({ host: '127.0.0.1', port: m.kapi, path: yol, method: govde ? 'POST' : 'GET', agent: false, timeout: 60000, headers: govde ? { 'content-type': tur, 'content-length': govde.length } : {} }, (y) => { let t = ''; y.setEncoding('utf8'); y.on('data', (d) => { t += d }); y.on('end', () => r({ kod: y.statusCode, metin: t })); y.on('error', h) })
      q.on('timeout', () => q.destroy(new Error('süre'))); q.on('error', h); q.end(govde || undefined)
    })
  }
  async function calistir() {
    clearTimeout(bostaZ)
    if (motor) return motor.hazir
    const m = motor = { p: null, kapi: 0, yol: '/' + randomBytes(16).toString('hex') }
    m.hazir = (async () => {
      m.kapi = await new Promise((r, h) => { const s = net.createServer(); s.once('error', h); s.listen(0, '127.0.0.1', () => { const k = s.address().port; s.close(() => r(k)) }) })
      if (motor !== m) throw new Error('kapatildi')
      m.p = spawn(MOTOR, ['-m', model(1), '--host', '127.0.0.1', '--port', String(m.kapi), '--inference-path', m.yol, '-t', '4', '-ng', '-sns', '--vad', '-vm', model(2)], { windowsHide: true, cwd: path.dirname(MOTOR), stdio: 'ignore' })
      try { require('node:os').setPriority(m.p.pid, 10) } catch {} // video takılmasın
      m.p.once('error', () => { m.oldu = true }); m.p.once('exit', () => { m.oldu = true; if (motor === m) motor = null })
      for (const t = Date.now(); Date.now() - t < 40000;) {
        if (m.oldu) throw new Error('acilmadi')
        if ((await istek(m, '/').catch(() => null))?.kod === 200) return m
        await new Promise((r) => setTimeout(r, 150))
      }
      throw new Error('acilmadi')
    })()
    m.hazir.catch(() => { if (motor === m) kapat() })
    return m.hazir
  }
  async function yazdir(wav, sn, dil) {
    const m = await calistir(), s = '----p' + randomBytes(12).toString('hex')
    const alanlar = { response_format: dil === 'auto' ? 'verbose_json' : 'json', // dil araması ayrı bir hesap ister, dil belliyken yapılmaz
      language: dil, temperature: '0', audio_ctx: String(Math.min(1500, Math.max(512, Math.ceil(sn * 50) + 160))) }
    const g = Buffer.concat([Buffer.from(Object.entries(alanlar).map(([k, v]) => `--${s}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`).join('') + `--${s}\r\nContent-Disposition: form-data; name="file"; filename="a.wav"\r\nContent-Type: audio/wav\r\n\r\n`), Buffer.from(wav), Buffer.from(`\r\n--${s}--\r\n`)])
    const y = await istek(m, m.yol, g, 'multipart/form-data; boundary=' + s)
    bosal()
    if (y.kod !== 200) throw new Error('tanima ' + y.kod)
    const j = JSON.parse(y.metin), metin = String(j.text || '').replace(/\n/g, '').replace(/\s+/g, ' ').trim() // satır sonu kelimenin ortasına düşebilir, yeni söz zaten boşlukla başlar
    return { metin: UYDURMA.test(metin) ? '' : metin, dil: j.detected_language || j.language || '' }
  }

  async function mikrofon() {
    const p = o.su()
    if (mik) { if (mik.asama === 'dinliyor') mik.is?.yolla({ is: 'dur' }); return }
    if (!kurulu()) return indir()
    const k = mik = { p, is: null, asama: 'aciliyor' }
    const son = (m) => { if (mik !== k) return; mik = null; k.is?.kapat(); bosal(); yay(); if (m) o.not(m) }
    yay(); calistir().catch(() => {})
    try {
      let is = Promise.resolve(), sayi = 0
      k.is = await isci.ac((v) => {
        if (mik !== k) return
        if (v.ad === 'basladi') { k.asama = 'dinliyor'; yay() }
        if (v.ad === 'duzey') o.yolla(p, { duzey: Number(v.v) || 0 })
        if (v.ad === 'ses') { sayi++; k.asama = 'yaziyor'; yay(); is = yazdir(v.veri, v.sn, 'tr').then((y) => { if (y.metin) o.yolla(p, { yazi: y.metin }); else o.not('Söylediğin anlaşılamadı. Bir daha dener misin?') }) }
        if (v.ad === 'bitti') is.then(() => son(sayi ? '' : 'Ses duyulmadı. Mikrofonun açık mı?'), (e) => { console.error('Ses', e.message); son('Ses yazıya çevrilemedi.') })
        if (v.ad === 'hata') { console.error('Mikrofon', v.neden); son(/NotFound/.test(v.neden) ? 'Mikrofon bulunamadı.' : 'Mikrofon açılamadı. Windows ayarlarında mikrofon izni kapalı olabilir.') }
      }, () => { if (mik === k && !k.asama.startsWith('yaz')) son() })
      if (mik !== k) return k.is.kapat()
      k.is.yolla({ is: 'mikrofon' })
    } catch (e) { console.error('Mikrofon', e.message); son('Mikrofon açılamadı.') }
  }

  function altyaziKapat() { const a = alt; if (!a) return; alt = null; a.is?.kapat(); clearTimeout(a.sil); bosal(); yay() }
  async function altyazi() {
    if (alt) return altyaziKapat()
    if (!kurulu()) return indir()
    const p = o.su(), s = o.aktif()
    if (!s) return o.not('Önce videonun olduğu sayfayı aç.')
    const a = alt = { p, s, is: null, sira: [], l: [], dil: 'auto', oy: [], hazir: false, sil: null }
    yay()
    let calisiyor = false
    const isle = async () => {
      if (calisiyor) return
      calisiyor = true
      try {
        while (alt === a && a.sira.length) {
          // Bilgisayar yetişemezse en eski parçalar atlanır, altyazı geride kalmaz.
          if (a.sira.length > 2) a.sira.splice(0, a.sira.length - 2)
          const v = a.sira.shift(), y = await yazdir(v.veri, v.sn, a.dil)
          if (alt !== a) return
          // Dil ilk parçalardan anlaşılınca sabitlenir, her seferinde yeniden aranmaz.
          if (a.dil === 'auto' && y.metin && y.dil) { a.oy.push(y.dil); const n = a.oy.filter((x) => x === y.dil).length; if (n >= 2) a.dil = DIL[y.dil] || (y.dil.length === 2 ? y.dil : 'auto') }
          if (y.metin && y.metin !== a.l.at(-1)) { a.l = [...a.l, y.metin].slice(-2); clearTimeout(a.sil); a.sil = setTimeout(() => { a.l = []; yay() }, 9000); yay() }
        }
      } catch (e) { console.error('Altyazı', e.message); if (alt === a) { altyaziKapat(); o.not('Altyazı durdu.') } } finally { calisiyor = false }
    }
    try {
      // Motor açılırken konuşulanlar kaçmasın diye dinleme hemen başlar.
      const motorAcilir = calistir()
      motorAcilir.catch(() => {})
      a.is = await isci.ac((v) => {
        if (alt !== a) return
        if (v.ad === 'basladi') { a.hazir = true; yay() }
        if (v.ad === 'ses') { a.sira.push(v); isle() }
        if (v.ad === 'bitti') altyaziKapat()
        if (v.ad === 'hata') { console.error('Altyazı', v.neden); altyaziKapat(); o.not('Bu sayfanın sesi alınamadı.') }
      }, () => { if (alt === a) altyaziKapat() })
      if (alt !== a || !o.canli(s)) { a.is.kapat(); return altyaziKapat() }
      a.is.yolla({ is: 'altyazi', id: a.is.kaynak(s.view.webContents) })
      await motorAcilir
    } catch (e) { console.error('Altyazı', e.message); if (alt === a) { altyaziKapat(); o.not('Altyazı açılamadı.') } }
  }

  async function indir() {
    const p = o.su()
    if (inis) return o.not(`Konuşma dosyaları iniyor, %${Math.floor(inis.oran * 100)}.`)
    if (kurulu()) return
    if (o.vpnAcik()) return o.not('Önce VPN’i kapat. Bu kadar büyük dosya Tor ağından inmez.')
    if (!(await o.sorCam(p, { ikon: 'mikrofon', baslik: 'Konuşma tanıma indirilsin mi?', alt: 'Bir kez 200 MB iner: github.com ve huggingface.co. Sonra sesin bu bilgisayarda yazıya döner, dışarı gitmez.', evet: 'İndir', hayir: 'Vazgeç' })).evet || inis) return
    const k = inis = { oran: 0, dur: new AbortController() }
    let son = 0
    yay()
    try {
      await require('./zeka-indir').indir({ klasor: KOK, dosyalar: DOSYA, getir: o.getir, signal: k.dur.signal, ilerle: (n) => { k.oran = n; if (Date.now() - son > 500) { son = Date.now(); yay() } } })
      o.not('Konuşma tanıma hazır.')
    } catch (e) { if (!k.dur.signal.aborted) { console.error('Ses indirme', e.message); o.not(e.yer ? 'Diskte yer yok. En az 500 MB boşalt.' : 'İndirme yarıda kaldı. Yeniden basınca kaldığı yerden sürer.') } }
    inis = null; yay()
  }
  return {
    kapat: () => { if (mik) { mik.is?.kapat(); mik = null } if (alt) { alt.is?.kapat(); alt = null } kapat() }, kurulu, disari, yazdir, pid: () => motor?.p?.pid, calisiyorMu: () => !!motor,
    tamEkran: () => tamYaz(), sekmeKapandi: (s) => { if (alt?.s === s) altyaziKapat() },
    komutlar: { sesHazir: () => yay(), sesIndir: indir, sesIndirDur: () => inis?.dur.abort(), mikrofon, altyazi }
  }
}
// whisper dilin İngilizce adını döndürür
const DIL = { turkish: 'tr', english: 'en', german: 'de', spanish: 'es', italian: 'it', russian: 'ru', arabic: 'ar', japanese: 'ja', korean: 'ko', chinese: 'zh', portuguese: 'pt', dutch: 'nl', azerbaijani: 'az', persian: 'fa', polish: 'pl', ukrainian: 'uk', greek: 'el', hindi: 'hi', french: 'fr' }
module.exports.DOSYA = DOSYA
