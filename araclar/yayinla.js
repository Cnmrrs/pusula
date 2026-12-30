// Yeni sürüm yayınlar: dosyaları temiz klasöre alır, sürüm numarasını artırır, GitHub'a yollar.
// Kurulum programını GitHub kendi bilgisayarında yapar ve yayınlar. İndirenlerde güncelleme kendiliğinden gelir.
const fs = require('node:fs'), path = require('node:path'), rl = require('node:readline/promises')
const { execFileSync } = require('node:child_process')
const kok = path.join(__dirname, '..'), Y = 'E:/Pusula-github'
const git = (...a) => execFileSync('git', a, { cwd: Y, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim()
;(async () => {
  if (!fs.existsSync(path.join(Y, '.git'))) throw new Error('Yayın klasörü bulunamadı: ' + Y)
  const s = rl.createInterface({ input: process.stdin, output: process.stdout })
  const p = JSON.parse(fs.readFileSync(path.join(Y, 'package.json'), 'utf8')), v = p.version.split('.').map(Number); v[2]++
  const yeni = v.join('.'), neler = []
  console.log(`Yeni sürüm ${yeni}. Neler eklendi? Her satıra bir şey yaz, bitince boş satırda Enter'a bas.\nBunlar güncellemeden sonra herkese "Neler yeni" kutusunda gösterilir.`)
  for (let x; (x = (await s.question('> ')).trim());) neler.push(x.slice(0, 160))
  if (!neler.length) neler.push('Düzeltmeler ve iyileştirmeler')
  const bilgi = neler.map((x) => '- ' + x).join('\n'), yf = path.join(kok, 'src', 'yenilikler.json'), yEski = fs.readFileSync(yf, 'utf8')
  fs.writeFileSync(yf, JSON.stringify([{ surum: yeni, neler }, ...JSON.parse(yEski)], null, 2) + '\n')
  const vazgec = () => fs.writeFileSync(yf, yEski)
  try { execFileSync(process.execPath, [path.join(kok, 'araclar', 'yayin-hazirla.js'), Y], { stdio: 'inherit' }) } catch (e) { vazgec(); throw new Error('Dosyalar hazırlanamadı.') }
  console.log('\n' + (git('status', '--short', '--', 'src', 'ui', 'araclar', 'liste', 'paketler', 'tor-paketi').split('\n').slice(0, 25).join('\n') || 'Değişen dosya yok.'))
  const c = await s.question(`\nBunlar ${yeni} olarak herkese açık yayınlansın mı? (e/h) `); s.close()
  if (!/^e/i.test(c.trim())) { vazgec(); return console.log('Yayınlanmadı.') }
  p.version = yeni; fs.writeFileSync(path.join(Y, 'package.json'), JSON.stringify(p, null, 2) + '\n')
  const k = path.join(Y, 'package-lock.json'), j = JSON.parse(fs.readFileSync(k, 'utf8')); j.version = j.packages[''].version = yeni; fs.writeFileSync(k, JSON.stringify(j, null, 2) + '\n')
  const kp = path.join(kok, 'package.json'), kj = JSON.parse(fs.readFileSync(kp, 'utf8')); kj.version = yeni; fs.writeFileSync(kp, JSON.stringify(kj, null, 2) + '\n')
  fs.writeFileSync(path.join(Y, 'surum-notu.md'), bilgi + '\n')
  git('add', '-A'); git('commit', '-q', '-m', `Pusula ${yeni}\n\n${bilgi}`); git('tag', 'v' + yeni); git('push', '-q', '--atomic', 'origin', 'main', 'v' + yeni)
  console.log(`\nYollandı. GitHub ${yeni} sürümünü yaklaşık 5-10 dakikada hazırlar, sonra indirenlere kendiliğinden gider.`)
})().catch((e) => { console.error('\nOlmadı: ' + e.message); process.exitCode = 1 })
