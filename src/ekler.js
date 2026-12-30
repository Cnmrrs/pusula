// Günlük kullanım komutları: çalışma alanları, notlar, yer imleri, okuma listesi, kaydetme, yazdırma, veri silme.
const crypto = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')
const { app, clipboard, dialog } = require('electron')
const { MOTORLAR, webMi } = require('./adres')
const aktar = require('./aktar')

const RENK = ['alaca', 'derya', 'cam', 'kor', 'buz', 'misket', 'komur']
const IZ = /^(utm_\w+|fbclid|gclid|dclid|gbraid|wbraid|msclkid|yclid|igshid|igsh|mc_eid|mc_cid|_hsenc|_hsmi|vero_id|ref_src|ref_url|si|spm|twclid|ttclid|li_fat_id)$/i
const kimlik = () => crypto.randomUUID().slice(0, 8)

module.exports = function ekler(o) {
  const { veri, not } = o
  const imDegisti = () => o.imDegisti()
  const motorlariKur = () => { for (const k of Object.keys(MOTORLAR)) if (k.startsWith('ozel-')) delete MOTORLAR[k]; for (const m of veri.motorlar) MOTORLAR[m.id] = { ad: m.ad, url: m.url } }
  motorlariKur()
  function imEkle(l) {
    const var_ = new Set(veri.yerImleri.map((y) => y.url))
    let n = 0
    for (const y of l) if (!var_.has(y.url)) { var_.add(y.url); veri.yerImleri.push(y); n++ }
    if (n) imDegisti()
    return n
  }
  const dosyaSor = async (ad, uzanti, tur) => (await dialog.showSaveDialog(o.pencere(), { defaultPath: path.join(app.getPath('downloads'), `${(ad || 'sayfa').replace(/[<>:"/\\|?*\x00-\x1f]/g, ' ').trim().slice(0, 100) || 'sayfa'}.${uzanti}`), filters: [{ name: tur, extensions: [uzanti] }] })).filePath

  const komutlar = {
    alanSec: (id) => o.alanSec(id),
    alanEkle: () => {
      if (veri.alanlar.length >= 12) return not('En çok 12 çalışma alanı olabilir.')
      const renk = RENK.find((r) => !veri.alanlar.some((a) => a.renk === r)) || RENK[veri.alanlar.length % RENK.length]
      const a = { id: kimlik(), ad: 'Yeni alan', renk }
      veri.alanlar.push(a)
      o.alanSec(a.id)
    },
    alanDuzenle: ({ id, ad, renk }) => {
      const a = veri.alanlar.find((x) => x.id === id)
      if (!a) return
      if (typeof ad === 'string' && ad.trim()) a.ad = ad.trim().slice(0, 24)
      if (RENK.includes(renk)) a.renk = renk
    },
    alanSil: async (id) => {
      const a = veri.alanlar.find((x) => x.id === id), adet = o.sekmeler().filter((s) => s.alan === id && s.url).length
      if (!a || veri.alanlar.length < 2) return
      if (adet && !await o.sor(`${a.ad} alanı silinsin mi?`, `İçindeki ${adet} sekme de kapanır.`, 'Sil')) return
      veri.alanlar = veri.alanlar.filter((x) => x.id !== id)
      o.alandanCik(id)
      for (const s of o.sekmeler().filter((x) => x.alan === id)) o.sekmeKapat(s.id)
    },
    // ---------- Yer imleri ve okuma listesi ----------
    yerImiDuzenle: ({ eski, baslik, url, klasor }) => {
      const y = veri.yerImleri.find((x) => x.url === eski)
      if (!y || !webMi(url)) return not('Yer iminin adresi http ya da https ile başlamalı.')
      Object.assign(y, { baslik: String(baslik).trim() || url, url, klasor: String(klasor || '').trim() })
      imDegisti()
    },
    yerImiVer: async () => {
      const f = await dosyaSor('Pusula yer imleri', 'html', 'HTML')
      if (f) { fs.writeFileSync(f, aktar.htmlVer(veri.yerImleri)); not(`${veri.yerImleri.length} yer imi kaydedildi.`) }
    },
    aktarHtml: async () => {
      const { filePaths: [f] } = await dialog.showOpenDialog(o.pencere(), { title: 'Yer imi dosyasını seç', filters: [{ name: 'HTML', extensions: ['html', 'htm'] }], properties: ['openFile'] })
      if (f) not(`${imEkle(aktar.htmlAl(fs.readFileSync(f, 'utf8')))} yeni yer imi eklendi.`)
    },
    hepsiniImle: () => { const l = o.alanSekmeleri().filter((s) => !s.gizli && webMi(s.url)); const n = imEkle(l.map((s) => ({ url: s.url, baslik: s.baslik || s.url, klasor: `${veri.alanlar.find((a) => a.id === o.alan()).ad} sekmeleri` }))); not(`${n} sekme yer imlerine eklendi.`) },
    okumaEkle: () => {
      const s = o.sekme()
      if (!webMi(s?.url)) return
      if (veri.okuma.some((x) => x.url === s.url)) return not('Bu sayfa zaten okuma listende.')
      veri.okuma.unshift({ url: s.url, baslik: s.baslik || s.url, okundu: false }); not('Okuma listesine eklendi.')
    },
    okumaAc: (url) => { const k = veri.okuma.find((x) => x.url === url); if (k) { k.okundu = true; o.yeniSekmede(url) } },
    okumaIsaret: (url) => { const k = veri.okuma.find((x) => x.url === url); if (k) k.okundu = !k.okundu },
    okumaSil: (url) => { veri.okuma = veri.okuma.filter((x) => x.url !== url) },
    // ---------- Notlar ----------
    notEkle: ({ sayfa, metin = '' } = {}) => {
      const s = o.sekme()
      veri.notlar.unshift({ id: kimlik(), metin: String(metin).slice(0, 50000), zaman: Date.now(), ...(sayfa && s?.url && !s.gizli ? { url: s.url, baslik: s.baslik } : {}) })
    },
    notYaz: ({ id, metin }) => { const n = veri.notlar.find((x) => x.id === id); if (n) n.metin = String(metin).slice(0, 50000) },
    notSil: (id) => {
      const i = veri.notlar.findIndex((x) => x.id === id)
      if (i < 0) return
      const silinen = veri.notlar.splice(i, 1)[0]
      if (silinen.metin.trim()) { sonNot = silinen; not('Not silindi. Geri almak için Ctrl+Shift+Z.') }
    },
    notGeri: () => { if (sonNot) { veri.notlar.unshift(sonNot); sonNot = null } },
    // ---------- Sayfa ----------
    kopyala: (m) => clipboard.writeText(String(m)),
    temizBaglanti: () => { const u = new URL(o.sekme().url); for (const k of [...u.searchParams.keys()]) if (IZ.test(k)) u.searchParams.delete(k); clipboard.writeText(u.href); not('Bağlantı kopyalandı.') },
    yazdir: () => o.sayfa()?.print(),
    pdf: async () => {
      const wc = o.sayfa()
      if (!wc) return
      const f = await dosyaSor(wc.getTitle(), 'pdf', 'PDF')
      if (f) { fs.writeFileSync(f, await wc.printToPDF({ printBackground: true })); not('PDF kaydedildi.') }
    },
    sayfaKaydet: async () => { const wc = o.sayfa(); if (!wc) return; const f = await dosyaSor(wc.getTitle(), 'mhtml', 'Tek dosyada web sayfası'); if (f) { await wc.savePage(f, 'MHTML'); not('Sayfa kaydedildi.') } },
    // ---------- Arama motoru ----------
    motorEkle: ({ ad, url }) => {
      const u = String(url).trim()
      if (!webMi(u) || !u.includes('%s') || !URL.canParse(u.replace('%s', 'a'))) return not('Arama adresi http ile başlamalı ve %s içermeli.')
      const m = { id: 'ozel-' + kimlik(), ad: String(ad).trim().slice(0, 30) || new URL(u).hostname, url: u }
      veri.motorlar.push(m); motorlariKur(); veri.ayarlar.motor = m.id
    }
  }
  let sonNot = null

  async function aktarYap({ id, yerImleri, gecmis, sikGirilen }) {
    const t = aktar.bul().find((x) => x.id === id)
    if (!t) return { mesaj: 'Tarayıcı bulunamadı.' }
    const m = [], hata = []
    let g = null
    const dene = (ad, fn) => { try { fn() } catch (e) { console.error('Aktarma', ad, e.message); hata.push(ad) } }
    if (yerImleri) dene('yer imleri', () => { const n = imEkle(aktar.yerImleri(t)); m.push(`${n} yer imi`); if (n) veri.ayarlar.cubuk = true })
    if (gecmis || sikGirilen) dene('geçmiş', () => { g = aktar.gecmis(t) })
    if (gecmis && g) {
      const var_ = new Set(veri.gecmis.map((x) => x.url + x.zaman))
      const yeni = g.filter((x) => !var_.has(x.url + x.zaman)).map(({ url, baslik, zaman }) => ({ url, baslik, zaman }))
      veri.gecmis = [...veri.gecmis, ...yeni].sort((a, b) => b.zaman - a.zaman).slice(0, 20000)
      o.kaydet('gecmis'); m.push(`${yeni.length.toLocaleString('tr')} geçmiş kaydı`)
    }
    if (sikGirilen && g) {
      const h = (u) => new URL(u).hostname.replace(/^www\./, '')
      let n = 0
      for (const s of aktar.sikGirilen(g)) if (veri.hizli.length < 13 && !veri.hizli.some((x) => h(x.url) === h(s.url))) { veri.hizli.push(s); n++ }
      if (n) m.push(`${n} site`)
    }
    o.kaydet()
    return { tamam: !hata.length, mesaj: (m.length ? m.join(', ') + ' alındı.' : 'Alınacak bir şey yoktu.') + (hata.length ? ` Okunamayan: ${hata.join(', ')}.` : '') }
  }
  return { komutlar, aktarYap, tarayicilar: () => aktar.bul().map(({ id, ad, profil }) => ({ id, ad, profil })) }
}
