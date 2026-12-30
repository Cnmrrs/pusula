// Birden çok pencere. Her pencerenin sekmesi, camı ve menüsü ayrıdır, geçmiş ve ayarlar ortaktır.
// Pn "şu anki pencere"dir: ic() ile başlayan iş, araya bekleme girse de hep aynı pencerede sürer.
const { AsyncLocalStorage } = require('node:async_hooks')

const baglam = new AsyncLocalStorage()
const penler = []
let son = null // en son odaklanan
let no = 0
const hic = () => {}
const BOS = {
  no: 0, win: null, aktif: null, bolme: null, tamEkran: null, alanlar: [], alanSon: new Map(), giden: {}, geriYuklendi: false, kapaniyor: true, alan: '', gizli: false,
  cam: { gorunur: () => false, kart: () => false, kartKapat: hic, wc: hic, pencere: hic, guncelle: hic, durum: hic, yolla: hic, ac: hic, not: () => false, odakBirak: hic, duraklat: async () => {}, bekleniyor: () => false, komutlar: {} },
  katman: { wc: hic, ac: hic, boy: hic, kapat: hic, durum: hic, bildir: hic, acikTur: () => '' }
}
const su = () => { const p = baglam.getStore(); return p && penler.includes(p) ? p : penler.includes(son) ? son : penler.at(-1) || BOS }
const Pn = new Proxy({}, { get: (_h, k) => su()[k], set: (_h, k, v) => { const p = su(); if (p !== BOS) p[k] = v; return true } })
// Pencere belli değilse iş en son kullanılan pencerede yapılır.
const ic = (p, f, ...a) => (p ? baglam.run(p, f, ...a) : f(...a))

module.exports = {
  penler, su, Pn, ic,
  yeni: (oz) => { const p = { ...BOS, no: ++no, kapaniyor: false, alanlar: [], alanSon: new Map(), giden: { im: 0, ikon: 0 }, ...oz }; penler.push(p); return p },
  sil: (p) => { const i = penler.indexOf(p); if (i >= 0) penler.splice(i, 1) },
  odaklandi: (p) => { son = p },
  // Bir penceredeki cam da o penceredir.
  bul: (w) => (w ? penler.find((p) => p.win === w || p.cam.pencere() === w) : undefined),
  kimin: (wc) => penler.find((p) => p.win && !p.win.isDestroyed() && [p.win.webContents, p.katman.wc(), p.cam.wc()].includes(wc)),
  // Dışarıdan gelen bağlantılar gizli pencerede açılmaz.
  normal: () => (son && penler.includes(son) && !son.gizli ? son : penler.findLast((p) => !p.gizli))
}
