const { contextBridge, ipcRenderer } = require('electron')
// Yalnızca düzenleyicinin kendi sayfası bu köprüyü görür.
if (location.protocol === 'pusula-pdf:') {
  contextBridge.exposeInMainWorld('pdfKopru', {
    sor: (ad, veri) => ipcRenderer.invoke('pdf', ad, veri),
    dinle: (f) => ipcRenderer.on('pdf', (_e, ad, v) => f(ad, v))
  })
}
