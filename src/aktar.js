// Başka tarayıcılardan yer imi ve geçmiş aktarır. O tarayıcıların dosyaları yalnızca okunur.
// Şifreler ve çerezler bilerek okunmaz: tarayıcılar onları başka programlara karşı korur.
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const YEREL = process.env.LOCALAPPDATA || '', GEZGIN = process.env.APPDATA || ''
const KAYNAK = [
  ['Google Chrome', path.join(YEREL, 'Google/Chrome/User Data')], ['Microsoft Edge', path.join(YEREL, 'Microsoft/Edge/User Data')], ['Brave', path.join(YEREL, 'BraveSoftware/Brave-Browser/User Data')],
  ['Vivaldi', path.join(YEREL, 'Vivaldi/User Data')], ['Yandex', path.join(YEREL, 'Yandex/YandexBrowser/User Data')], ['Opera', path.join(GEZGIN, 'Opera Software/Opera Stable')], ['Opera GX', path.join(GEZGIN, 'Opera Software/Opera GX Stable')], ['Opera Air', path.join(GEZGIN, 'Opera Software/Opera Air Stable')]
]
const FIREFOX = path.join(GEZGIN, 'Mozilla/Firefox/Profiles')
const oku = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) } catch { return null } }
const var_ = (f) => { try { return fs.statSync(f).size > 0 } catch { return false } }
const webMi = (u) => /^https?:\/\//i.test(u || '')
// "immutable": veritabanı açık tarayıcıda kilitliyken de okunur, yanına dosya yazılmaz.
function vt(f, fn) {
  const { DatabaseSync } = require('node:sqlite')
  const u = pathToFileURL(f); u.search = '?immutable=1'
  const d = new DatabaseSync(u, { readOnly: true })
  try { return fn(d) } finally { d.close() }
}

function bul(kaynaklar = KAYNAK, firefox = FIREFOX) {
  const l = []
  for (const [ad, kok] of kaynaklar) {
    const adlar = oku(path.join(kok, 'Local State'))?.profile?.info_cache || {}
    let dizinler = []
    try { dizinler = fs.readdirSync(kok, { withFileTypes: true }).filter((d) => d.isDirectory() && /^(Default|Profile \d+)$/.test(d.name)).map((d) => d.name) } catch {}
    for (const d of ['', ...dizinler]) {
      const yol = path.join(kok, d)
      if (!var_(path.join(yol, 'Bookmarks')) && !var_(path.join(yol, 'History'))) continue
      l.push({ id: ad + '|' + d, ad, profil: adlar[d]?.name || (d && d !== 'Default' ? d : 'Ana profil'), tur: 'chromium', yol })
    }
  }
  try {
    for (const d of fs.readdirSync(firefox)) if (var_(path.join(firefox, d, 'places.sqlite'))) l.push({ id: 'Firefox|' + d, ad: 'Firefox', profil: d.replace(/^[^.]+\./, ''), tur: 'firefox', yol: path.join(firefox, d) })
  } catch {}
  return l
}

function yerImleri(t) {
  const c = []
  if (t.tur === 'chromium') {
    const k = oku(path.join(t.yol, 'Bookmarks'))?.roots || {}
    const gez = (n, klasor) => { for (const x of n?.children || []) { if (x.type === 'folder') gez(x, klasor ? klasor + ' / ' + x.name : x.name); else if (webMi(x.url)) c.push({ url: x.url, baslik: x.name || x.url, klasor }) } }
    gez(k.bookmark_bar, '')
    for (const [ad, n] of Object.entries(k)) if (ad !== 'bookmark_bar' && n && typeof n === 'object') gez(n, ad === 'synced' ? 'Mobil' : 'Diğer yer imleri')
    return c
  }
  return vt(path.join(t.yol, 'places.sqlite'), (d) => {
    const s = new Map(d.prepare('SELECT b.id, b.type, b.parent, b.title, b.guid, p.url FROM moz_bookmarks b LEFT JOIN moz_places p ON p.id = b.fk ORDER BY b.parent, b.position').all().map((x) => [x.id, x]))
    const KOK = { toolbar_____: '', menu________: 'Yer imleri menüsü', unfiled_____: 'Diğer yer imleri', mobile______: 'Mobil' }
    const klasor = (id, n = 0) => { const x = s.get(id); if (!x || x.guid === 'root________' || x.guid === 'tags________' || n > 30) return null; if (x.guid in KOK) return KOK[x.guid]; const u = klasor(x.parent, n + 1); return u === null ? null : u ? u + ' / ' + x.title : x.title }
    for (const x of s.values()) if (x.type === 1 && webMi(x.url)) { const k = klasor(x.parent); if (k !== null) c.push({ url: x.url, baslik: x.title || x.url, klasor: k }) }
    return c
  })
}
function gecmis(t, sinir = 5000) {
  const [f, s] = t.tur === 'chromium'
    ? ['History', 'SELECT url, title AS baslik, CAST(last_visit_time / 1000 - 11644473600000 AS INTEGER) AS zaman, visit_count AS sayi FROM urls WHERE hidden = 0 AND last_visit_time > 0 ORDER BY last_visit_time DESC LIMIT ?']
    : ['places.sqlite', 'SELECT url, title AS baslik, CAST(last_visit_date / 1000 AS INTEGER) AS zaman, visit_count AS sayi FROM moz_places WHERE hidden = 0 AND last_visit_date IS NOT NULL ORDER BY last_visit_date DESC LIMIT ?']
  if (!var_(path.join(t.yol, f))) return []
  return vt(path.join(t.yol, f), (d) => d.prepare(s).all(sinir)).filter((x) => webMi(x.url)).map((x) => ({ url: x.url, baslik: x.baslik || '', zaman: Number(x.zaman), sayi: Number(x.sayi) }))
}
function sikGirilen(liste, adet = 8) {
  const h = new Map()
  for (const x of liste) { const u = new URL(x.url), k = u.hostname.replace(/^www\./, ''); const v = h.get(k) || { ad: k.split('.').length > 2 ? k : k.split('.')[0], url: u.origin + '/', sayi: 0 }; v.sayi += x.sayi || 1; h.set(k, v) }
  return [...h.values()].sort((a, b) => b.sayi - a.sayi).slice(0, adet).map(({ ad, url }) => ({ ad: ad[0].toLocaleUpperCase('tr') + ad.slice(1), url }))
}

// Bütün tarayıcıların ortak dışa aktarma biçimi (Netscape HTML).
const COZ = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" }
const htmlCoz = (m) => m.replace(/&(amp|lt|gt|quot|#39);/g, (_x, k) => COZ[k])
const htmlYap = (m) => String(m).replace(/[&<>"]/g, (h) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[h]))
function htmlAl(m) {
  const c = [], yol = []
  let bekleyen = null
  for (const p of m.matchAll(/<h3([^>]*)>([\s\S]*?)<\/h3>|<a\s[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>|<(\/?)dl/gi)) {
    if (p[2] !== undefined) bekleyen = /personal_toolbar_folder/i.test(p[1]) ? '' : htmlCoz(p[2]).trim()
    else if (p[3] !== undefined) { const url = htmlCoz(p[3]); if (webMi(url)) c.push({ url, baslik: htmlCoz(p[4].replace(/<[^>]+>/g, '')).trim() || url, klasor: yol.filter(Boolean).join(' / ') }) }
    else if (p[5]) yol.pop()
    else { yol.push(bekleyen || ''); bekleyen = null }
  }
  return c
}
function htmlVer(l) {
  const g = new Map()
  for (const y of l) { const k = y.klasor || ''; if (!g.has(k)) g.set(k, []); g.get(k).push(y) }
  const a = (y) => `    <DT><A HREF="${htmlYap(y.url)}">${htmlYap(y.baslik)}</A>\n`
  let s = '<!DOCTYPE NETSCAPE-Bookmark-file-1>\n<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">\n<TITLE>Bookmarks</TITLE>\n<H1>Bookmarks</H1>\n<DL><p>\n'
  for (const [k, y] of g) s += k ? `  <DT><H3>${htmlYap(k)}</H3>\n  <DL><p>\n${y.map(a).join('')}  </DL><p>\n` : y.map(a).join('')
  return s + '</DL><p>\n'
}
module.exports = { bul, yerImleri, gecmis, sikGirilen, htmlAl, htmlVer }
