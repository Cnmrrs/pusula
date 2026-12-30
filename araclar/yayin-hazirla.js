// Yayın klasörünü (E:\Pusula-github) hazırlar. Yalnızca aşağıda adı geçenler kopyalanır:
// Veriler, Profiller, Yedekler, taslaklar, zeka ve sunucu klasörleri hiçbir zaman alınmaz.
const fs = require('node:fs'), path = require('node:path')
const kok = path.join(__dirname, '..'), hedef = path.resolve(process.argv[2] || 'E:/Pusula-github')
const AL = ['src', 'ui', 'araclar', 'liste', 'paketler', 'tor-paketi'], ALMA = new Set(['src/hesap-sunucu.json', 'yeni-yer.json'])
const YASAK_AD = /(^|\/)(Veriler|Profiller|Yedekler|kasa\.bin|pusula\.json|Cookies|Login Data|Local State|\.env)(\/|$)/i
const YASAK = [/[\w.+-]+@(gmail|hotmail|outlook|yahoo|icloud)\.\w+/i, /[A-Z]:\\+Users\\+\w+/i, /\/Users\/\w+/, /sb_(publishable|secret)_\w+/, /eyJ[\w-]{20,}\.eyJ/, /gh[pousr]_\w{20,}/, /-----BEGIN [A-Z ]*PRIVATE KEY/, /[a-z]{20}\.supabase\.co/]
const l = []
const gez = (d) => { for (const a of fs.readdirSync(path.join(kok, d), { withFileTypes: true })) { const y = d + '/' + a.name; if (ALMA.has(y)) continue; if (a.isSymbolicLink()) throw new Error('Bağ var: ' + y); if (a.isDirectory()) gez(y); else l.push(y) } }
AL.forEach(gez)
const kotu = []
for (const y of l) {
  if (YASAK_AD.test(y)) kotu.push([y, 'yasak ad'])
  if (y === 'araclar/yayin-hazirla.js' || y.startsWith('tor-paketi/docs/')) continue
  const m = fs.readFileSync(path.join(kok, y)).toString('latin1')
  for (const r of YASAK) { const b = r.exec(m); if (b) kotu.push([y, b[0].slice(0, 60)]) }
}
if (kotu.length) { console.error('DURDU, kişisel bilgi olabilir:'); for (const k of kotu) console.error(' ', ...k); process.exit(1) }
for (const d of AL) fs.rmSync(path.join(hedef, d), { recursive: true, force: true })
for (const y of l) { fs.mkdirSync(path.dirname(path.join(hedef, y)), { recursive: true }); fs.copyFileSync(path.join(kok, y), path.join(hedef, y)) }
console.log(l.length + ' dosya kopyalandı, kişisel bilgi bulunmadı.')
