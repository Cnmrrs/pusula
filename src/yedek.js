// Her gün yer imleri, notlar, ayarlar ve şifreler ayrı bir klasöre kopyalanır. Şifre dosyası zaten Windows hesabınla şifrelidir.
// Gezinti geçmişi, açık sekmeler ve indirme listesi bilerek alınmaz: silinen geçmiş yedekte kalmasın.
const fs = require('node:fs')
const path = require('node:path')

const KAC = 10, SAAT = 3600 * 1000
const ALINMAZ = new Set(['gecmis', 'ikonlar', 'engel', 'video', 'sekmeler', 'pencereler', 'kapananPen', 'indirmeler', 'vpnYolu', 'esitNo'])
const AD = /^\d{4}-\d\d-\d\d_\d\d-\d\d-\d\d$/

module.exports = function yedek({ veri, klasor, kasa }) {
  const iki = (n) => String(n).padStart(2, '0')
  const adYap = (t) => `${t.getFullYear()}-${iki(t.getMonth() + 1)}-${iki(t.getDate())}_${iki(t.getHours())}-${iki(t.getMinutes())}-${iki(t.getSeconds())}`
  const adlar = () => { try { return fs.readdirSync(klasor).filter((a) => AD.test(a) && fs.existsSync(path.join(klasor, a, 'veri.json'))).sort().reverse() } catch { return [] } }
  function al() {
    const ad = adYap(new Date()), yer = path.join(klasor, ad), gecici = yer + '.yarim'
    if (fs.existsSync(yer)) return ad
    fs.rmSync(gecici, { recursive: true, force: true })
    fs.mkdirSync(gecici, { recursive: true })
    fs.writeFileSync(path.join(gecici, 'veri.json'), JSON.stringify(Object.fromEntries(Object.entries(veri).filter(([k]) => !ALINMAZ.has(k)))))
    if (fs.existsSync(kasa)) fs.copyFileSync(kasa, path.join(gecici, 'kasa.bin'))
    fs.renameSync(gecici, yer)
    for (const a of adlar().slice(KAC)) fs.rmSync(path.join(klasor, a), { recursive: true, force: true })
    return ad
  }
  const oku = (ad) => JSON.parse(fs.readFileSync(path.join(klasor, ad, 'veri.json'), 'utf8'))
  function liste() {
    return adlar().map((ad) => {
      try { const v = oku(ad), [g, s] = ad.split('_'); return { ad, zaman: new Date(`${g}T${s.replaceAll('-', ':')}`).getTime(), yerImi: v.yerImleri?.length || 0, not: v.notlar?.length || 0, sifre: fs.existsSync(path.join(klasor, ad, 'kasa.bin')) } } catch { return null }
    }).filter(Boolean)
  }
  // Bugünkü yedek yoksa alır.
  function bak() { if (veri.ayarlar.yedek && !adlar()[0]?.startsWith(adYap(new Date()).slice(0, 10))) { try { al() } catch (e) { console.error('Yedek', e.message) } } }
  return {
    al, liste, klasor,
    baslat: () => { setTimeout(bak, 60000); setInterval(bak, 3 * SAAT) },
    // Geri almadan önce şimdiki halin de yedeği alınır. Çağıran, ardından Pusula'yı yeniden başlatır.
    geriYukle(ad) {
      if (!AD.test(ad) || !adlar().includes(ad)) throw new Error('Yedek bulunamadı')
      const v = oku(ad), k = path.join(klasor, ad, 'kasa.bin'), kasaVar = fs.existsSync(k) && fs.readFileSync(k)
      al()
      for (const [a, d] of Object.entries(v)) if (!ALINMAZ.has(a) && Object.hasOwn(veri, a)) veri[a] = a === 'ayarlar' ? { ...veri.ayarlar, ...d } : d
      if (kasaVar) { fs.writeFileSync(kasa + '.tmp', kasaVar); fs.renameSync(kasa + '.tmp', kasa) }
    }
  }
}
