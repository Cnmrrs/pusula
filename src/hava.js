// Hava durumu: Open-Meteo, hesap ve anahtar istemez. Konum sorulmaz, yalnızca kullanıcının yazdığı şehrin yaklaşık yeri gönderilir.
module.exports = function hava({ veri, getir }) {
  let son = null // { anahtar, zaman, v }
  let suren = null
  const al = async (url) => { const y = await getir(url, { credentials: 'omit', signal: AbortSignal.timeout(9000) }); if (!y.ok) throw new Error('Hava ' + y.status); return y.json() }
  async function sehirler(q) {
    if (String(q).trim().length < 2) return []
    const j = await al('https://geocoding-api.open-meteo.com/v1/search?count=5&language=tr&name=' + encodeURIComponent(String(q).trim().slice(0, 60)))
    return (j.results || []).map((x) => ({ ad: x.name, alt: [x.admin1 !== x.name && x.admin1, x.country].filter(Boolean).join(', '), lat: Math.round(x.latitude * 10) / 10, lon: Math.round(x.longitude * 10) / 10 }))
  }
  async function durum() {
    const y = veri.hava
    if (!y) return null
    const anahtar = y.lat + ',' + y.lon
    if (son?.anahtar === anahtar && Date.now() - son.zaman < 30 * 60000) return son.v
    if (suren?.anahtar === anahtar) return suren.p
    const p = (async () => {
      try {
        const j = await al(`https://api.open-meteo.com/v1/forecast?latitude=${y.lat}&longitude=${y.lon}&current=temperature_2m,weather_code,is_day&hourly=temperature_2m,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=2`)
        const i = Math.max(0, j.hourly.time.findIndex((t) => t > j.current.time)), r = Math.round
        const v = { ad: y.ad, derece: r(j.current.temperature_2m), kod: j.current.weather_code, gunduz: !!j.current.is_day, az: r(j.daily.temperature_2m_min[0]), cok: r(j.daily.temperature_2m_max[0]),
          saat: [0, 3, 6].map((k) => ({ s: j.hourly.time[i + k].slice(11, 16), d: r(j.hourly.temperature_2m[i + k]), kod: j.hourly.weather_code[i + k], gunduz: !!j.hourly.is_day[i + k] })) }
        son = { anahtar, zaman: Date.now(), v }
        return v
      } catch (e) { return son?.anahtar === anahtar ? son.v : { ad: y.ad, hata: true } } finally { suren = null }
    })()
    suren = { anahtar, p }
    return p
  }
  return { sehirler, durum, sec: (v) => { veri.hava = v && Number.isFinite(v.lat) && Number.isFinite(v.lon) ? { ad: String(v.ad).slice(0, 60), lat: v.lat, lon: v.lon } : null; son = null } }
}
