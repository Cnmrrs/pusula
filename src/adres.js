// Adres çubuğuna yazılanı gerçek bir adrese ya da aramaya çevirir.
const { pathToFileURL } = require('node:url')
const MOTORLAR = {
  duckduckgo: { ad: 'DuckDuckGo', url: 'https://duckduckgo.com/?q=' },
  brave: { ad: 'Brave Search', url: 'https://search.brave.com/search?q=' },
  startpage: { ad: 'Startpage', url: 'https://www.startpage.com/do/search?q=' },
  ecosia: { ad: 'Ecosia', url: 'https://www.ecosia.org/search?q=' },
  bing: { ad: 'Bing', url: 'https://www.bing.com/search?q=' },
  yandex: { ad: 'Yandex', url: 'https://yandex.com.tr/search/?text=' },
  google: { ad: 'Google', url: 'https://www.google.com/search?q=' }
}

const YEREL = /^(localhost|127\.0\.0\.1|\[::1\]|\d{1,3}(\.\d{1,3}){3})(:\d+)?([/?#].*)?$/i
const ALAN = /^[^\s/:?#@]+\.[a-z\u00a1-\uffff][a-z0-9\u00a1-\uffff-]+(:\d+)?([/?#].*)?$/i

function ara(metin, motor) {
  const u = (MOTORLAR[motor] || MOTORLAR.duckduckgo).url
  return u.includes('%s') ? u.replace('%s', () => encodeURIComponent(metin)) : u + encodeURIComponent(metin)
}

function coz(girdi, motor) {
  const m = String(girdi || '').trim()
  if (!m) return null
  let aday = null
  if (/^[a-z]:[\\/]/i.test(m)) return pathToFileURL(m).href
  if (/^(https?:\/\/|file:\/\/\/)/i.test(m)) aday = m
  else if (YEREL.test(m)) aday = 'http://' + m
  else if (ALAN.test(m)) aday = 'https://' + m
  if (aday && URL.canParse(aday)) return new URL(aday).href
  return ara(m, motor)
}

const webMi = (url) => /^https?:\/\//i.test(url || '')

module.exports = { MOTORLAR, coz, ara, webMi }
