// Profiller: her birinin verisi ayrı klasörde durur ve kendi sürecinde açılır, bu yüzden çerez, şifre ve geçmiş karışmaz.
const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const { spawn } = require('node:child_process')
const { app, shell } = require('electron')

const ID = /^[a-z0-9]{8}$/
const RENK = /^[a-z]{2,12}$/

module.exports = function profiller({ yerles, sor, not }) {
  const kok = yerles.profilKok, dosya = path.join(kok, 'profiller.json'), simdi = yerles.profil || 'ana'
  let l = null
  const tertemiz = (v) => String(v || '').trim().replace(/\s+/g, ' ').slice(0, 24)
  function oku() {
    let g = []
    try { g = JSON.parse(fs.readFileSync(dosya, 'utf8')).liste } catch {}
    g = Array.isArray(g) ? g.filter((x) => x && (x.id === 'ana' || (ID.test(x.id) && fs.existsSync(path.join(kok, x.id))))) : []
    if (!g.some((x) => x.id === 'ana')) g.unshift({ id: 'ana', ad: 'Ana profil', renk: 'alaca', hesap: false })
    return (l = g)
  }
  // Öteki profiller de aynı dosyayı kullanır: hep son hali okunup değiştirilir.
  function degistir(f) {
    const g = oku()
    f(g)
    fs.mkdirSync(kok, { recursive: true })
    const gecici = `${dosya}.${process.pid}.tmp`
    fs.writeFileSync(gecici, JSON.stringify({ liste: g })); fs.renameSync(gecici, dosya)
  }
  function ac(id) {
    if (id === simdi || !oku().some((x) => x.id === id)) return false
    const s = spawn(process.execPath, [...(app.isPackaged ? [] : [app.getAppPath()]), ...(id === 'ana' ? [] : ['--profil=' + id])], { detached: true, stdio: 'ignore' })
    s.on?.('error', () => not('Profil açılamadı.')); s.unref()
    return true
  }
  oku()
  return {
    simdi, ac, oku,
    durum: () => ({ simdi, liste: l }),
    hesapVar: (v) => { if (l.find((x) => x.id === simdi)?.hesap !== v) degistir((g) => { const p = g.find((x) => x.id === simdi); if (p) p.hesap = v }) },
    ekle({ ad, renk, hesap } = {}) {
      ad = tertemiz(ad)
      if (!ad) return not('Profile bir ad yaz.')
      if (oku().some((x) => x.ad.toLocaleLowerCase('tr') === ad.toLocaleLowerCase('tr'))) return not('Bu adda bir profil zaten var.')
      const id = crypto.randomBytes(8).toString('hex').slice(0, 8), k = path.join(kok, id)
      renk = RENK.test(renk) ? renk : 'derya'
      fs.mkdirSync(k, { recursive: true })
      fs.writeFileSync(path.join(k, 'pusula.json'), JSON.stringify({ hesapIste: !!hesap }))
      // Reklam listesi yeniden inmesin
      try { fs.copyFileSync(path.join(app.getPath('userData'), 'filtreler-tam.bin'), path.join(k, 'filtreler-tam.bin')) } catch {}
      degistir((g) => g.push({ id, ad, renk, hesap: false }))
      ac(id)
    },
    duzenle({ id, ad, renk } = {}) {
      degistir((g) => { const p = g.find((x) => x.id === id); if (!p) return; if (tertemiz(ad)) p.ad = tertemiz(ad); if (RENK.test(renk || '')) p.renk = renk })
    },
    async sil(id) {
      const p = oku().find((x) => x.id === id)
      if (!p || !ID.test(id)) return
      if (id === simdi) return not('Açık olan profil kaldırılamaz. Önce başka bir profile geç.')
      const k = path.join(kok, id)
      if (yerles.kullanimda(k)) return not(`“${p.ad}” şu an açık. Önce onun pencerelerini kapat.`)
      if (!await sor(`“${p.ad}” profili kaldırılsın mı?`, 'Bu profilin yer imleri, şifreleri, geçmişi ve ayarları Geri Dönüşüm Kutusu’na gider. İnternetteki hesabı silinmez.', 'Kaldır')) return
      try { await shell.trashItem(k) } catch (e) { console.error('Profil', e.message); return not('Profil kaldırılamadı. Dosyaları kullanımda olabilir.') }
      degistir((g) => { const i = g.findIndex((x) => x.id === id); if (i >= 0) g.splice(i, 1) })
      not(`“${p.ad}” kaldırıldı.`)
    }
  }
}
