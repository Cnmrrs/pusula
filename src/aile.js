// Tek hesapla çalışan siteler. Çerez izni ve kayıtlı şifre önerisi bir ailenin bütün adresleri için birlikte geçerlidir.
const { getDomain } = require('tldts-experimental')
const AILELER = [
  ['google.com', 'google.com.tr', 'youtube.com'],
  ['live.com', 'microsoft.com', 'microsoftonline.com', 'outlook.com', 'office.com', 'office365.com', 'microsoft365.com', 'cloud.microsoft', 'skype.com', 'xbox.com'],
  ['apple.com', 'icloud.com'],
  ['facebook.com', 'messenger.com'],
  ['x.com', 'twitter.com'],
  ['steampowered.com', 'steamcommunity.com'],
  ['amazon.com', 'amazon.com.tr']
]
const aile = (kok) => AILELER.find((a) => a.includes(kok)) || [kok]
// Kişisel alt alan veren sitelerde (ör. github.io) her alt alan ayrı site sayılır.
const kokAl = (url) => { try { const h = new URL(url).hostname; return getDomain(h, { allowPrivateDomains: true }) || h } catch { return '' } }
const ayniMi = (a, b) => { const x = kokAl(a), y = kokAl(b); return !!x && !!y && aile(x).includes(y) }
// Yalnızca oturum açmaya yarayan adresler. Buraya gelen kişi giriş yapıyordur.
const GIRIS = new Set(['login.live.com', 'account.live.com', 'signup.live.com', 'login.microsoftonline.com', 'accounts.google.com', 'accounts.youtube.com', 'appleid.apple.com', 'idmsa.apple.com'])
const girisMi = (url) => { try { const u = new URL(url); return u.protocol === 'https:' && GIRIS.has(u.hostname) } catch { return false } }
const googleGiris = (url) => { try { const u = new URL(url); return u.protocol === 'https:' && ['accounts.google.com', 'accounts.youtube.com'].includes(u.hostname) } catch { return false } }
module.exports = { aile, ayniMi, girisMi, googleGiris }
