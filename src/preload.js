const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('pusula', {
  yap: (komut, veri) => ipcRenderer.send('yap', komut, veri),
  sor: (konu, veri) => ipcRenderer.invoke('sor', konu, veri),
  dinle: (kanal, fn) => {
    if (['durum', 'olay', 'katman', 'cam'].includes(kanal)) ipcRenderer.on(kanal, (_e, ...a) => fn(...a))
  }
})
