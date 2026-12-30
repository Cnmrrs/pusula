// Siteyi masaüstü uygulaması yapar: masaüstüne kısayol koyar, sekmesiz kendi penceresinde açar.
const { disariMi } = require('./disari')
const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const { app, BrowserWindow, nativeImage, shell } = require('electron')
const { webMi } = require('./adres')

// Tek PNG taşıyan .ico (Windows Vista ve sonrası).
function ico(png) {
  const b = Buffer.alloc(22)
  b.writeUInt16LE(1, 2); b.writeUInt16LE(1, 4); b.writeUInt16LE(1, 10); b.writeUInt16LE(32, 12)
  b.writeUInt32LE(png.length, 14); b.writeUInt32LE(22, 18) // genişlik ve yükseklik 0: 256
  return Buffer.concat([b, png])
}
module.exports = function siteUyg(o) {
  const { veri } = o
  const pencereler = new Map()
  const klasor = path.join(app.getPath('userData'), 'SiteSimgeleri')
  const modelId = (u) => 'Pusula.Site.' + u.id
  const kisayolYolu = (u) => path.join(app.getPath('desktop'), u.dosya + '.lnk')
  const args = (id) => (app.isPackaged ? '' : `"${app.getAppPath()}" `) + (o.profil ? `--profil=${o.profil} ` : '') + `--site-uygulamasi=${id}`

  async function simgeYap(wc, u, ikonUrl) {
    // Önce sitenin büyük uygulama simgesi, yoksa sekme simgesi denenir.
    const adaylar = await wc.executeJavaScriptInIsolatedWorld(991, [{ code: `(async () => {
      const l = []
      const m = document.querySelector('link[rel=manifest]')
      if (m) try { const j = await (await fetch(m.href)).json(); for (const i of (j.icons || []).sort((a, b) => parseInt(b.sizes) - parseInt(a.sizes))) if (!/svg/.test(i.type || i.src) && !/maskable/.test(i.purpose || '')) l.push(new URL(i.src, m.href).href) } catch {}
      document.querySelectorAll('link[rel~=apple-touch-icon],link[rel~=apple-touch-icon-precomposed]').forEach((x) => l.push(x.href))
      document.querySelectorAll('link[rel~=icon]').forEach((x) => { if (!/svg/.test(x.type + x.href)) l.push(x.href) })
      return l.slice(0, 8)
    })()` }]).catch(() => [])
    for (const url of [...adaylar, ikonUrl, new URL('/favicon.ico', u.url).href]) {
      if (!/^https?:/.test(url || '')) continue
      try {
        const y = await o.oturum(u.url).fetch(url)
        const b = Buffer.from(await y.arrayBuffer())
        if (!y.ok || b.length > 3e6) continue
        let r = nativeImage.createFromBuffer(b)
        if (r.isEmpty()) { const g = path.join(klasor, u.id + '.gecici.ico'); fs.writeFileSync(g, b); r = nativeImage.createFromPath(g); fs.rmSync(g, { force: true }) }
        if (r.isEmpty() || r.getSize().width < 16) continue
        r = r.resize({ width: 256, height: 256, quality: 'best' })
        const f = path.join(klasor, u.id + '.ico')
        fs.writeFileSync(f, ico(r.toPNG()))
        u.ikon = r.resize({ width: 48, height: 48, quality: 'best' }).toDataURL()
        return f
      } catch {}
    }
    return ''
  }
  function ac(id) {
    const u = veri.siteUyg.find((x) => x.id === id)
    if (!u) return false
    const eski = pencereler.get(id)
    if (eski && !eski.isDestroyed()) { if (eski.isMinimized()) eski.restore(); eski.focus(); return true }
    const simge = path.join(klasor, id + '.ico')
    const w = new BrowserWindow({
      width: u.en || 1100, height: u.boy || 760, minWidth: 360, minHeight: 320, title: u.ad, autoHideMenuBar: true, backgroundColor: '#1c1519', ...(fs.existsSync(simge) ? { icon: simge } : {}),
      webPreferences: { partition: o.bolum(u.url), sandbox: true, contextIsolation: true, nodeIntegration: false, plugins: true }
    })
    pencereler.set(id, w)
    if (process.platform === 'win32') w.setAppDetails({ appId: modelId(u), ...(fs.existsSync(simge) ? { appIconPath: simge } : {}), relaunchCommand: `"${process.execPath}" ${args(id)}`, relaunchDisplayName: u.ad })
    const wc = w.webContents
    const kok = new URL(u.url).origin
    o.hazirla(wc, u)
    w.on('close', () => { const [en, boy] = w.getContentSize(); if (!w.isMaximized()) { u.en = en; u.boy = boy; o.kaydet() } })
    w.on('closed', () => { pencereler.delete(id); o.kapandi() })
    w.on('page-title-updated', (e, t) => { e.preventDefault(); w.setTitle(t ? `${t}` : u.ad) })
    wc.on('will-navigate', (e) => { if (!/^(https?|about|blob|data):/i.test(e.url) && !disariMi(e.url)) e.preventDefault() })
    wc.setWindowOpenHandler(({ url, disposition }) => {
      if (disposition === 'new-window' && (!url || /^(https:|about:blank)/i.test(url))) return { action: 'allow', overrideBrowserWindowOptions: { width: 520, height: 680, parent: w, autoHideMenuBar: true } }
      // Sitenin kendi bağlantıları uygulamada, yabancı bağlantılar tarayıcıda açılır.
      if (disariMi(url)) o.disariAc(wc, url)
      else if (webMi(url)) { if (new URL(url).origin === kok) wc.loadURL(url).catch(() => {}); else o.sekmedeAc(url) }
      return { action: 'deny' }
    })
    wc.loadURL(u.url).catch(() => {})
    return true
  }
  return {
    ac,
    // Pusula'nın yeri değişince masaüstündeki kısayollar yeni yeri gösterir.
    onar: () => {
      for (const u of veri.siteUyg) try {
        const f = kisayolYolu(u), k = shell.readShortcutLink(f), simge = path.join(klasor, u.id + '.ico')
        if (k.args?.includes('--site-uygulamasi=' + u.id) && k.target.toLowerCase() !== process.execPath.toLowerCase()) shell.writeShortcutLink(f, 'update', { target: process.execPath, args: args(u.id), cwd: app.getAppPath(), ...(fs.existsSync(simge) ? { icon: simge, iconIndex: 0 } : {}) })
      } catch {}
    },
    // VPN ayarı değişen sitenin penceresi yeni oturumla baştan açılır.
    yenile: (kok) => { for (const [id, w] of [...pencereler]) { const u = veri.siteUyg.find((x) => x.id === id); if (u && o.kok(u.url) === kok && !w.isDestroyed()) { w.once('closed', () => ac(id)); w.close() } } },
    argdan: (argv) => argv.map((a) => /^--site-uygulamasi=([\w-]+)$/.exec(a)?.[1]).find(Boolean),
    acikVar: () => pencereler.size > 0,
    sayfalar: () => [...pencereler.values()].filter((w) => !w.isDestroyed()).map((w) => w.webContents),
    bul: (wc) => [...pencereler.values()].some((w) => !w.isDestroyed() && w.webContents === wc),
    kapat: () => { for (const w of pencereler.values()) if (!w.isDestroyed()) w.destroy() },
    komutlar: {
      siteUygEkle: async () => {
        const s = o.sekme()
        if (!s || !webMi(s.url) || s.gizli) return o.not(s?.gizli ? 'Gizli sekmedeki site masaüstüne eklenemez.' : 'Önce bir site aç.')
        const kok = new URL(s.url).origin + '/'
        const ad = (s.wc.isDestroyed() ? '' : await s.wc.executeJavaScriptInIsolatedWorld(991, [{ code: `(document.querySelector('meta[name=application-name]') || document.querySelector('meta[property="og:site_name"]'))?.content || ''` }]).catch(() => '')) || new URL(s.url).hostname.replace(/^www\./, '')
        const temiz = String(ad).trim().slice(0, 40) || 'Site'
        if (veri.siteUyg.some((x) => x.url === kok)) return o.not(`${temiz} zaten masaüstünde.`)
        if (!await o.sor(`${temiz} masaüstüne eklensin mi?`, 'Masaüstüne bir kısayol konur. Tıklayınca site kendi penceresinde açılır. Pusula’daki oturumunu kullanır.', 'Ekle')) return
        fs.mkdirSync(klasor, { recursive: true })
        const u = { id: crypto.randomUUID().slice(0, 8), ad: temiz, url: kok, ikon: '', dosya: temiz.replace(/[<>:"/\\|?*\x00-\x1f]/g, ' ').replace(/\s+/g, ' ').replace(/[. ]+$/, '').trim() || 'Site' }
        for (let i = 2; fs.existsSync(kisayolYolu(u)); i++) u.dosya = `${u.dosya.replace(/ \(\d+\)$/, '')} (${i})`
        const simge = await simgeYap(s.wc, u, s.ikon)
        if (!shell.writeShortcutLink(kisayolYolu(u), 'create', { target: process.execPath, args: args(u.id), cwd: app.getAppPath(), description: `${temiz} (Pusula)`, appUserModelId: modelId(u), ...(simge ? { icon: simge, iconIndex: 0 } : {}) })) return o.not('Kısayol oluşturulamadı.')
        veri.siteUyg.push(u)
        o.not(`${temiz} masaüstüne eklendi.`)
      },
      siteUygAc: (id) => { ac(id) },
      siteUygSil: async (id) => {
        const u = veri.siteUyg.find((x) => x.id === id)
        if (!u || !await o.sor(`${u.ad} masaüstünden kaldırılsın mı?`, 'Kısayol silinir. Sitedeki hesabına bir şey olmaz.', 'Kaldır')) return
        // Yalnızca gerçekten bizim koyduğumuz kısayol silinir.
        try { if (shell.readShortcutLink(kisayolYolu(u)).args?.includes('--site-uygulamasi=' + id)) fs.rmSync(kisayolYolu(u)) } catch {}
        fs.rmSync(path.join(klasor, id + '.ico'), { force: true })
        pencereler.get(id)?.close()
        veri.siteUyg = veri.siteUyg.filter((x) => x.id !== id)
      }
    }
  }
}
