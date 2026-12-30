// Odak modu: süre bitene kadar seçilen siteler görünmez ve susar. Sayfaları kapanmaz, süre bitince kaldıkları yerden açılırlar.
module.exports = function odak({ veri, kaydet, kok, degisti, bitti }) {
  let z = null
  const acik = () => (veri.odak?.bitis > Date.now() ? veri.odak : null)
  const engelli = (url) => !!acik() && veri.odakSite.includes(kok(String(url || '')))
  function kur() {
    clearTimeout(z)
    if (!veri.odak) return
    const kalan = veri.odak.bitis - Date.now(), dk = veri.odak.dk
    if (kalan <= 0) { veri.odak = null; kaydet(); return }
    z = setTimeout(() => { veri.odak = null; kaydet(); degisti(); bitti(dk) }, Math.min(kalan, 2 ** 31 - 1))
  }
  return {
    acik, engelli, kur,
    komutlar: {
      odakBasla: (dk) => { dk = Math.round(Number(dk)); if (!(dk >= 1 && dk <= 240)) return; veri.odak = { bitis: Date.now() + dk * 60000, dk }; kaydet(); kur(); degisti() },
      odakBitir: () => { if (!veri.odak) return; veri.odak = null; clearTimeout(z); kaydet(); degisti() },
      odakSite: ({ site, ekle }) => {
        const m = String(site || '').trim().toLowerCase(), k = kok(/^https?:\/\//.test(m) ? m : 'https://' + m)
        if (!k || !/^[^\s/]+\.[^\s/]+$/.test(k)) return
        veri.odakSite = ekle ? [...new Set([...veri.odakSite, k])].slice(0, 60) : veri.odakSite.filter((x) => x !== k)
        kaydet(); degisti()
      }
    }
  }
}
