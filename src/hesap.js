// İsteğe bağlı hesap: yer imleri, notlar, okuma listesi, başlangıç siteleri ve ayarlar bilgisayarlar arasında eşitlenir.
// Her şey bu bilgisayarda şifrelenir. Sunucu parolayı, kullanıcı adını ve içeriği hiç görmez, yalnızca karışık veri saklar.
const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const zlib = require('node:zlib')
const { promisify } = require('node:util')
const { app, safeStorage } = require('electron')
const { al, birlestir, uygula, esit, yazi } = require('./birlestir')

const scrypt = promisify(crypto.scrypt)
const ozet = (m) => crypto.createHash('sha256').update(m).digest('hex')
const MESAJ = { yok: 'Kullanıcı adı ya da parola yanlış.', cok: 'Çok fazla yanlış deneme oldu. 15 dakika sonra yeniden dene.', var: 'Bu kullanıcı adı alınmış. Başka bir ad seç.', dolu: 'Sunucuda yeni hesaba yer yok.', buyuk: 'Verilerin sunucunun sınırını aştı.' }
class Hata extends Error { constructor(kod) { super(MESAJ[kod] || 'Sunucu isteği kabul etmedi.'); this.kod = kod } }

function kapat(anahtar, veri, ek) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', anahtar, iv).setAAD(Buffer.from(ek))
  return Buffer.concat([iv, c.update(veri), c.final(), c.getAuthTag()]).toString('base64')
}
function ac(anahtar, m, ek) {
  const b = Buffer.from(m, 'base64'), d = crypto.createDecipheriv('aes-256-gcm', anahtar, b.subarray(0, 12)).setAAD(Buffer.from(ek))
  d.setAuthTag(b.subarray(-16))
  return Buffer.concat([d.update(b.subarray(12, -16)), d.final()])
}
const adDuzelt = (a) => String(a || '').normalize('NFC').trim().toLocaleLowerCase('tr')
async function anahtarlar(ad, parola) {
  const b = await scrypt(String(parola).normalize('NFC'), 'pusula-hesap:' + ad, 64, { N: 2 ** 17, r: 8, p: 1, maxmem: 200 * 1024 * 1024 })
  return { zarf: b.subarray(0, 32), kanit: b.subarray(32).toString('hex'), id: ozet('pusula:' + ad) }
}

module.exports = function hesap({ veri, kaydet, getir, sunucu, ayarla, bildir, hesapVar }) {
  const dosya = path.join(app.getPath('userData'), 'hesap.bin'), tabanDosya = path.join(app.getPath('userData'), 'esit.json')
  let h = null // { ad, id, kanit, anahtar }
  let son = 0, hata = '', suren = null, sonYazi = ''
  try { h = JSON.parse(safeStorage.decryptString(fs.readFileSync(dosya))) } catch {}
  const tabanOku = () => { try { const t = JSON.parse(fs.readFileSync(tabanDosya, 'utf8')); return t.id === h.id && t.surum === veri.esitNo ? t : null } catch { return null } }
  const yazDosya = (f, m) => { fs.writeFileSync(f + '.tmp', m); fs.renameSync(f + '.tmp', f) }
  async function cagir(ad, govde) {
    const s = sunucu()
    if (!s) throw new Error('Hesap sunucusu henüz kurulmadı.')
    let y
    try { y = await getir(`${s.url}/rest/v1/rpc/pusula_${ad}`, { method: 'POST', credentials: 'omit', headers: { apikey: s.anahtar, 'content-type': 'application/json' }, body: JSON.stringify(govde), signal: AbortSignal.timeout(20000) }) } catch { throw new Error('Sunucuya ulaşılamadı. İnternetini kontrol et.') }
    if (!y.ok) throw new Error('Sunucu şu an yanıt vermiyor.')
    const j = await y.json()
    if (j?.hata) throw new Hata(j.hata)
    return j
  }
  const paketle = (a, id, v) => kapat(a, zlib.gzipSync(yazi(v)), id + ':veri')
  const coz = (a, id, m) => JSON.parse(zlib.gunzipSync(ac(a, m, id + ':veri'), { maxOutputLength: 50e6 }))
  function sakla(surum, v) {
    veri.esitNo = surum; yazDosya(tabanDosya, JSON.stringify({ id: h.id, surum, v })); kaydet()
    son = Date.now(); hata = ''; sonYazi = yazi(al(veri))
  }
  function gir(yeni) {
    if (!safeStorage.isEncryptionAvailable()) throw new Error('Windows şifreleme hizmeti şu an kullanılamıyor.')
    h = yeni; yazDosya(dosya, safeStorage.encryptString(JSON.stringify(h))); hesapVar(true)
  }
  function unut() {
    h = null; son = 0; hata = ''; sonYazi = ''; delete veri.esitNo
    fs.rmSync(dosya, { force: true }); fs.rmSync(tabanDosya, { force: true })
    hesapVar(false); kaydet()
  }
  async function birTur() {
    for (let i = 0; i < 4; i++) {
      const benim = h, taban = tabanOku(), u = await cagir('al', { p_id: h.id, p_kanit: h.kanit, p_surum: taban?.surum ?? -1 })
      if (h !== benim) return
      const a = Buffer.from(h.anahtar, 'base64'), uzak = u.veri == null ? taban.v : coz(a, h.id, u.veri)
      const c = birlestir(taban?.v, al(veri), uzak)
      let surum = u.surum
      if (!esit(c, uzak)) {
        try { surum = (await cagir('yaz', { p_id: h.id, p_kanit: h.kanit, p_surum: u.surum, p_veri: paketle(a, h.id, c) })).surum } catch (e) { if (e.kod === 'eski') continue; throw e }
        if (h !== benim) return
      }
      // Beklerken yapılan yerel değişiklik ezilmesin.
      uygula(veri, birlestir(taban?.v, al(veri), c), ayarla)
      return sakla(surum, c)
    }
    throw new Error('Başka bir bilgisayar aynı anda yazıyor. Birazdan yeniden denenecek.')
  }
  function esitle() {
    if (!h) return Promise.resolve()
    return (suren ??= (async () => {
      bildir()
      try { await birTur() } catch (e) { hata = e.kod === 'yok' ? 'Parola değişmiş ya da hesap silinmiş. Çıkış yapıp yeniden gir.' : e.message; if (!e.kod) console.error('Eşitleme', e.message) } finally { suren = null; bildir() }
    })())
  }
  const sarmala = async (f) => { try { await f(); bildir(); return { tamam: true } } catch (e) { bildir(); return { hata: e.message } } }
  return {
    durum: () => ({ hazir: !!sunucu(), ad: h?.ad || '', son, hata, suruyor: !!suren }),
    esitle,
    olustur: ({ ad, parola }) => sarmala(async () => {
      ad = adDuzelt(ad)
      if (h) throw new Error('Bu profilde zaten hesap var.')
      if (!/^[\p{L}\p{N}._-]{3,32}$/u.test(ad)) throw new Error('Kullanıcı adı 3 ile 32 harf arası olsun, boşluk olmasın.')
      if (String(parola).length < 10) throw new Error('Parola en az 10 harf olsun.')
      const k = await anahtarlar(ad, parola), a = crypto.randomBytes(32), v = al(veri)
      const j = await cagir('ac', { p_id: k.id, p_kanit: k.kanit, p_zarf: kapat(k.zarf, a, k.id + ':zarf'), p_veri: paketle(a, k.id, v) })
      gir({ ad, id: k.id, kanit: k.kanit, anahtar: a.toString('base64') }); sakla(j.surum, v)
    }),
    giris: ({ ad, parola }) => sarmala(async () => {
      ad = adDuzelt(ad)
      if (h) throw new Error('Bu profilde zaten hesap var.')
      if (!ad || !parola) throw new Error('Kullanıcı adını ve parolanı yaz.')
      const k = await anahtarlar(ad, parola), j = await cagir('al', { p_id: k.id, p_kanit: k.kanit, p_surum: -1 })
      const a = ac(k.zarf, j.zarf, k.id + ':zarf')
      delete veri.esitNo
      gir({ ad, id: k.id, kanit: k.kanit, anahtar: a.toString('base64') }); await esitle()
    }),
    parola: ({ eski, yeni }) => sarmala(async () => {
      if (!h) return
      if (String(yeni).length < 10) throw new Error('Yeni parola en az 10 harf olsun.')
      const e = await anahtarlar(h.ad, eski)
      if (e.kanit !== h.kanit) throw new Error('Şimdiki parola yanlış.')
      const k = await anahtarlar(h.ad, yeni)
      await cagir('parola', { p_id: h.id, p_kanit: h.kanit, p_yeni: k.kanit, p_zarf: kapat(k.zarf, Buffer.from(h.anahtar, 'base64'), h.id + ':zarf') })
      gir({ ...h, kanit: k.kanit })
    }),
    cik: () => { unut(); bildir() },
    sil: () => sarmala(async () => { if (!h) return; await cagir('sil', { p_id: h.id, p_kanit: h.kanit }); unut() }),
    baslat() {
      if (h) { hesapVar(true); setTimeout(esitle, 4000) }
      // Yereldeki değişiklik yarım dakikada, öteki bilgisayarınki en geç beş dakikada gelir.
      setInterval(() => { if (h && !suren && (Date.now() - Math.max(son, 0) > 5 * 60000 || yazi(al(veri)) !== sonYazi)) esitle() }, 30000).unref()
    }
  }
}
