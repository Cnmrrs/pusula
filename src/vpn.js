// Tarayıcı trafiğini Tor ağından geçirir.
// Vekil, Tor hazır olmadan ÖNCE ayarlanır: bağlantı yoksa ya da koparsa sayfa açılmaz, gerçek IP sızmaz.
const fs = require('node:fs')
const net = require('node:net')
const path = require('node:path')
const { spawn } = require('node:child_process')
const { app } = require('electron')

const KOK = path.join(__dirname, '..', 'tor-paketi')
const YOLLAR = ['dogrudan', 'obfs4', 'snowflake']
const TAKILMA = 45000

let durum = { ad: 'kapali', yuzde: 0, yol: '' } // kapali | baglaniyor | bagli | hata
let surec = null
let port = 0
let bekci = null
let nesil = 0
let bildir = () => {}

const koy = (y) => { durum = { ...durum, ...y }; bildir(durum) }

const bosPort = () => new Promise((tamam, hata) => {
  const s = net.createServer()
  s.once('error', hata)
  s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => tamam(p)) })
})

function torrc(yol) {
  const s = [
    `SocksPort 127.0.0.1:${port}`,
    `DataDirectory "${path.join(app.getPath('userData'), 'tor').replace(/\\/g, '/')}"`,
    `GeoIPFile "${path.join(KOK, 'data', 'geoip').replace(/\\/g, '/')}"`,
    `GeoIPv6File "${path.join(KOK, 'data', 'geoip6').replace(/\\/g, '/')}"`,
    'Log notice stdout', 'ClientOnly 1', 'AvoidDiskWrites 1', 'DormantCanceledByStartup 1',
    `__OwningControllerProcess ${process.pid}`
  ]
  if (yol !== 'dogrudan') {
    const ayar = JSON.parse(fs.readFileSync(path.join(KOK, 'tor', 'pluggable_transports', 'pt_config.json'), 'utf8'))
    s.push('UseBridges 1', `ClientTransportPlugin ${yol} exec pluggable_transports\\lyrebird.exe`, ...ayar.bridges[yol].map((b) => 'Bridge ' + b))
  }
  return s.join('\n') + '\n'
}

function oldur() {
  clearTimeout(bekci)
  const p = surec
  surec = null
  if (p && p.exitCode === null) return new Promise((r) => { p.once('exit', r); p.kill() })
}

async function dene(sira, n) {
  await oldur()
  if (n !== nesil) return
  if (!sira.length) return koy({ ad: 'hata', yuzde: 0, yol: '' })
  const [yol, ...kalan] = sira
  koy({ ad: 'baglaniyor', yuzde: 0, yol })
  const veriYolu = path.join(app.getPath('userData'), 'tor')
  fs.mkdirSync(veriYolu, { recursive: true })
  const rc = path.join(veriYolu, 'torrc')
  fs.writeFileSync(rc, torrc(yol))
  const p = spawn(path.join(KOK, 'tor', 'tor.exe'), ['-f', rc], { cwd: path.join(KOK, 'tor'), windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] })
  surec = p
  let bitti = false
  const sonraki = () => { if (!bitti && n === nesil && surec === p) { bitti = true; dene(kalan, n) } }
  const kur = () => { clearTimeout(bekci); bekci = setTimeout(sonraki, TAKILMA) }
  kur()
  let artan = ''
  p.stdout.on('data', (d) => {
    if (n !== nesil || surec !== p) return
    const satirlar = (artan + d).split('\n')
    artan = satirlar.pop()
    for (const s of satirlar) {
      const m = /Bootstrapped (\d+)%/.exec(s)
      if (!m) continue
      const yuzde = Number(m[1])
      if (yuzde >= 100) { clearTimeout(bekci); koy({ ad: 'bagli', yuzde: 100 }) }
      else if (durum.ad !== 'bagli') { kur(); koy({ yuzde }) }
    }
  })
  p.on('error', (e) => { console.error('Tor', e.message); sonraki() })
  p.on('exit', () => {
    if (n !== nesil || surec !== p) return
    if (durum.ad === 'bagli') dene([yol, ...YOLLAR.filter((y) => y !== yol)], n)
    else sonraki()
  })
}

// Vekil adresi Tor çalışmadan da bellidir: o sırada açılan sayfa açılmaz, ama doğrudan da gitmez.
let secim = null // aynı anda soranlar aynı bağlantı noktasını alsın
async function adres() { port = await (secim ??= bosPort()); return `socks5://127.0.0.1:${port}` }
async function ac(sonYol) {
  const n = ++nesil
  koy({ ad: 'baglaniyor', yuzde: 0 })
  await adres()
  const ilk = YOLLAR.includes(sonYol) ? sonYol : 'dogrudan'
  dene([ilk, ...YOLLAR.filter((y) => y !== ilk)], n).catch((e) => { console.error('Tor', e); koy({ ad: 'hata' }) })
}
async function kapat() { nesil++; await oldur(); koy({ ad: 'kapali', yuzde: 0, yol: '' }) }

module.exports = { ac, adres, kapat, durum: () => durum, dinle: (f) => { bildir = f } }
