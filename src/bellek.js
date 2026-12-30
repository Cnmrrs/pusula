// Toplam RAM'i sınırın altında tutar ama sekmeleri kapatmaz: bakılmayan sekmeler çalışmayı sürdürür,
// yalnızca o an kullanmadıkları bellek RAM'den çekilir (paketler/ram). Sekmeye dönünce gerekeni Windows geri getirir.
// Kapatıp sonra yeniden yüklemek son çaredir ve yalnızca çok uzun süredir bakılmayan sekmelere uygulanır.
const path = require('node:path')
const os = require('node:os')
const { spawn } = require('node:child_process')
const { app } = require('electron')

const DAKIKA = 60 * 1000
const BEKLE = 8000 // sekmeler arasında hızlı gidip gelirken dokunulmaz
const ARA = DAKIKA // aynı sürecin belleği en sık bu arayla çekilir
const KORUNAN = 20 // en son bakılan bu kadar sekme sınır aşılsa da kapanmaz
const COK_ESKI = 180 * DAKIKA
const CEK = 0.25 // sınırın bu kadarı dolunca arkadaki sekmelerden çekmeye başlanır
const ONDEN = 0.35 // bu kadarı dolunca öndeki sayfanın ve Pusula'nın kendi boş belleği de çekilir
const ON_ARA = 2 * DAKIKA

module.exports = function bellek(o) {
  let toplam = 0, dolu = false, zaman = null, son = 0, asan = 0
  let yardimci = null, bozuk = 0
  const bekleyen = [], cekilen = new Map()

  function sor(satir) {
    if (!yardimci) {
      if (bozuk > 2) return Promise.resolve(null)
      const p = yardimci = spawn(path.join(__dirname, '..', 'paketler', 'ram', 'ram.exe'), [], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] })
      let tampon = ''
      const bitti = () => { if (yardimci !== p) return; yardimci = null; bozuk++; for (const b of bekleyen.splice(0)) b(null) }
      p.on('error', bitti); p.on('exit', bitti); p.stdin.on('error', bitti)
      p.stdout.on('data', (d) => { tampon += d; const l = tampon.split(/\r?\n/); tampon = l.pop(); for (const s of l) bekleyen.shift()?.(s.split(' ').slice(1).map(Number)) })
    }
    return new Promise((t) => { bekleyen.push(t); yardimci.stdin.write(satir + '\n') })
  }
  // Tor ayrı bir program olduğu için ölçüme girmez, yeri baştan ayrılır.
  const sinir = () => o.sinir() - (o.vpnAcik() ? 100 : 0)
  const kucuk = new Map() // pid -> MB
  async function olc() {
    const m = app.getAppMetrics(), c = await sor('o ' + m.map((x) => x.pid).join(' '))
    kucuk.clear()
    m.forEach((x, i) => kucuk.set(x.pid, (c?.[i] >= 0 ? c[i] : x.memory.privateBytes || x.memory.workingSetSize) / 1024))
    toplam = Math.round([...kucuk.values()].reduce((a, b) => a + b, 0))
  }
  async function cek() {
    const simdi = Date.now(), dur = new Set(), on = new Set(), l = new Set()
    let ses = false
    for (const s of o.sekmeler()) {
      ses ||= s.sesli
      const yer = s.sesli || s.mesgul ? dur : s.gorunur || simdi - s.sonKullanim < BEKLE ? on : l
      for (const pid of s.surecler()) yer.add(pid)
    }
    const onden = toplam > sinir() * ONDEN
    // Ses ya da video çalarken grafik ve ses süreçlerine de dokunulmaz, takılmasın.
    const p = [...kucuk.keys()].filter((x) => {
      if (dur.has(x)) return false
      const arka = l.has(x) && !on.has(x)
      if (!arka && (!onden || (ses && !on.has(x)))) return false
      return kucuk.get(x) > (arka ? 20 : 45) && simdi - (cekilen.get(x) || 0) > (arka ? ARA : ON_ARA)
    })
    if (!p.length) return false
    for (const x of p) cekilen.set(x, simdi)
    for (const x of cekilen.keys()) if (!kucuk.has(x)) cekilen.delete(x)
    await sor('k ' + p.join(' '))
    return true
  }
  // Kapatılabilecekler, en eskiden başlayarak. Bilgisayarın RAM'i gerçekten bittiyse daha az sekme korunur.
  function adaylar(darda = false) {
    const simdi = Date.now(), l = o.sekmeler().filter((s) => !s.uygulama).sort((a, b) => b.sonKullanim - a.sonKullanim)
    return l.filter((s, i) => !s.gorunur && !s.sesli && !s.kirli && !s.mesgul && (i >= (darda ? 4 : KORUNAN) || simdi - s.sonKullanim > COK_ESKI)).reverse()
  }
  async function tur() {
    let hizli = false
    try {
      await olc()
      if (toplam > sinir() * CEK && await cek()) { await olc(); hizli = true }
      const oran = toplam / sinir(), darda = os.freemem() < os.totalmem() * 0.04
      // Çekme işe yarasın diye birkaç tur beklenir.
      asan = oran > 1 || darda ? asan + 1 : 0
      const l = asan > 2 ? adaylar(darda) : []
      l.slice(0, oran > 1.1 ? 3 : 1).forEach((s) => s.uyut())
      dolu = oran > 1.2 && !l.length
      hizli ||= asan > 0
    } catch (e) { console.error('RAM', e.message) }
    const simdi = Date.now()
    if (simdi - son > 2500) { son = simdi; o.bildir() }
    if (zaman !== false) zaman = setTimeout(tur, hizli ? 1000 : 3000)
  }
  return {
    baslat: () => { zaman = setTimeout(tur, 2000) },
    durdur: () => { clearTimeout(zaman); zaman = false; const p = yardimci; yardimci = null; for (const b of bekleyen.splice(0)) b(null); p?.stdin.end() },
    // Kullanıcı kendisi isterse hepsi kapatılır.
    hepsiniUyut: () => o.sekmeler().filter((s) => !s.uygulama && !s.gorunur && !s.sesli).forEach((s) => s.uyut()),
    adaylar,
    durum: () => ({ toplam, sinir: o.sinir(), dolu })
  }
}
