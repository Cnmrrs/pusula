// Chrome Web Mağazası ve chrome.* eklenti arayüzleri. Eklentiler yalnızca normal sekmelerde çalışır.
const fs = require('node:fs')
const path = require('node:path')
const { app, session } = require('electron')
const { ElectronChromeExtensions } = require('electron-chrome-extensions')
// Kütüphane Node'un fetch'ini kullanır, o da VPN'i atlar. Yüklenmeden önce tarayıcı oturumuna bağlanır.
globalThis.fetch = (url, secenek) => session.fromPartition('persist:pusula').fetch(url, secenek)
const { installChromeWebStore, downloadExtension, uninstallExtension } = require('electron-chrome-web-store')

const MAGAZA = 'https://chromewebstore.google.com/'
const RISKLI = { '<all_urls>': 'Tüm sitelerdeki verilerini okuyup değiştirebilir', tabs: 'Açık sekmelerini görebilir', history: 'Geçmişini okuyabilir', cookies: 'Çerezleri okuyabilir', downloads: 'İndirmelerini yönetebilir', nativeMessaging: 'Bilgisayarındaki programlarla konuşabilir', clipboardRead: 'Panonu okuyabilir', webRequest: 'Ağ isteklerini izleyebilir' }

module.exports = function eklentiler(o) {
  let api = null
  let ses = null
  const klasor = path.join(app.getPath('userData'), 'Eklentiler')

  async function kur(oturum) {
    ses = oturum
    ElectronChromeExtensions.handleCRXProtocol(session.defaultSession)
    session.defaultSession.registerPreloadScript({ type: 'frame', id: 'eklenti-dugmeleri', filePath: path.join(__dirname, 'eklenti-dugmeleri.js') })
    api = new ElectronChromeExtensions({
      session: ses,
      createTab: async (d) => {
        const s = o.sekmeAc(d.url || MAGAZA, d.active !== false)
        return [s.view.webContents, s.pen.win]
      },
      selectTab: (wc) => o.sekmeSec(wc),
      removeTab: (wc) => o.sekmeKapat(wc),
      createWindow: async (d) => { for (const u of [d.url || []].flat()) o.sekmeAc(u, true); return o.pencere() }
    })
    // Eklenti simgesini ya da rozetini değiştirince çubuk da yenilenir.
    api.api.browserAction.observers.add({ isDestroyed: () => false, send: () => { zaman ??= setTimeout(() => { zaman = null; simgeleriAl() }, 300) } })
    for (const olay of ['extension-loaded', 'extension-unloaded']) ses.extensions.on(olay, () => o.bildir())
    await installChromeWebStore({ session: ses, extensionsPath: klasor, beforeInstall: sor })
  }

  async function sor({ localizedName, manifest }) {
    const istenen = [...(manifest.permissions || []), ...(manifest.host_permissions || []), ...(manifest.content_scripts || []).flatMap((c) => c.matches || [])]
      .map((i) => (/^(\*|https?):\/\/\*\/|^<all_urls>$/.test(i) ? '<all_urls>' : i))
    const uyari = [...new Set(istenen)].map((i) => RISKLI[i]).filter(Boolean)
    const { evet } = await o.camSor({ ikon: 'yapboz', baslik: `${localizedName} kurulsun mu?`, alt: uyari.length ? uyari.map((u) => '• ' + u).join('\n') : 'Özel bir izin istemiyor.', evet: 'Kur', hayir: 'Vazgeç' })
    return { action: evet ? 'allow' : 'deny' }
  }

  // Paket önce bekleme klasörüne iner. Onaylanmadan eklenti klasörüne girmez, yani hiç çalışmaz.
  let kuruluyor = ''
  async function yukle(id) {
    if (!/^[a-p]{32}$/.test(id) || kuruluyor || liste().some((e) => e.id === id)) return
    kuruluyor = id
    o.bildir()
    const bekleme = path.join(app.getPath('userData'), 'Eklentiler-bekleyen')
    try {
      const inen = await downloadExtension(id, bekleme)
      const manifest = JSON.parse(fs.readFileSync(path.join(inen, 'manifest.json'), 'utf8').replace(/^\ufeff/, ''))
      if (manifest.manifest_version < 3) return o.not('Bu eklenti eski biçimde (Manifest V2), kurulamıyor.')
      if ((await sor({ localizedName: yerelAd(inen, manifest), manifest })).action !== 'allow') return
      const hedef = path.join(klasor, id)
      fs.mkdirSync(klasor, { recursive: true })
      fs.rmSync(hedef, { recursive: true, force: true })
      fs.renameSync(path.dirname(inen), hedef)
      const e = await ses.extensions.loadExtension(path.join(hedef, path.basename(inen)))
      o.not(`${e.name} kuruldu.`)
    } catch (h) {
      console.error('Eklenti kurulamadı', h)
      o.not('Eklenti kurulamadı. Bağlantını kontrol edip yeniden dene.')
    } finally {
      fs.rmSync(bekleme, { recursive: true, force: true })
      kuruluyor = ''
      o.bildir()
    }
  }
  function yerelAd(klasor, manifest) {
    const k = /^__MSG_(.+)__$/.exec(manifest.name)?.[1]
    if (!k) return manifest.name
    for (const dil of ['tr', manifest.default_locale, 'en']) {
      try {
        const m = JSON.parse(fs.readFileSync(path.join(klasor, '_locales', dil, 'messages.json'), 'utf8').replace(/^\ufeff/, ''))
        const ad = Object.keys(m).find((x) => x.toLowerCase() === k.toLowerCase())
        if (ad) return m[ad].message
      } catch {}
    }
    return 'Bu eklenti'
  }

  const simgeler = new Map()
  let zaman = null
  const sekmeNo = () => { const wc = o.sekmeWc(); return wc && api?.ctx.store.tabs.has(wc) ? wc.id : 0 }
  async function simgeleriAl() {
    for (const e of liste()) {
      const y = await api.api.browserAction.handleCRXRequest({ url: `crx://extension-icon/${e.id}/32/2?tabId=${sekmeNo()}` })
      const v = y.status === 200 ? 'data:image/png;base64,' + Buffer.from(await y.arrayBuffer()).toString('base64') : dosyaSimgesi(e)
      simgeler.set(e.id, v)
    }
    o.bildir()
  }
  function dosyaSimgesi(e) {
    const l = Object.entries(e.manifest.icons || {}).sort((a, b) => a[0] - b[0]), s = (l.find(([b]) => b >= 32) || l.at(-1))?.[1]
    try { return s ? 'data:image/png;base64,' + fs.readFileSync(path.join(e.path, s)).toString('base64') : '' } catch { return '' }
  }
  // Rozet sekmeye özel olabilir (ör. engellenen istek sayısı).
  function rozet(id) {
    const d = api?.api.browserAction.actionMap.get(id), t = d?.tabs[sekmeNo()]
    return String(t?.text ?? d?.text ?? '').slice(0, 4)
  }

  const liste = () => ses ? ses.extensions.getAllExtensions() : []
  return {
    kur,
    yukle,
    kuruluyor: () => kuruluyor,
    MAGAZA,
    sekmeEkle: (wc) => api?.addTab(wc, o.pencere()),
    sekmeTasindi: (wc, win) => { const d = api?.ctx?.store; if (d?.tabs.has(wc)) { d.tabToWindow.set(wc, win); d.addWindow(win) } },
    sekmeSecildi: (wc) => api?.selectTab(wc),
    menu: (wc, p) => api?.getContextMenuItems(wc, p) || [],
    liste: () => liste().map((e) => {
      const m = e.manifest
      const ayar = m.options_ui?.page || m.options_page
      return { id: e.id, ad: e.name, surum: e.version, ayar: ayar ? new URL(ayar, e.url).href : '', simge: simgeler.get(e.id) || '', rozet: rozet(e.id) }
    }),
    // Eklentinin penceresini düğmenin altında açar, penceresi yoksa eklentiye tıklandığını bildirir.
    ac: (id, yer) => {
      const no = sekmeNo()
      if (!no) return o.not('Eklentiler gizli, VPN’li ve boş sekmelerde çalışmaz. Bir site açıp yeniden dene.')
      api.api.browserAction.activateClick({ extensionId: id, tabId: no, anchorRect: yer, alignment: '' })
    },
    kaldir: async (id) => {
      const e = liste().find((x) => x.id === id)
      if (e && await o.sor(`${e.name} kaldırılsın mı?`, 'Eklentinin kendi ayarları da silinir.', 'Kaldır')) await uninstallExtension(id, { session: ses, extensionsPath: klasor })
    }
  }
}
