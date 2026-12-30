const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('isci', { yolla: (v) => ipcRenderer.send('isci', v), dinle: (f) => ipcRenderer.on('is', (_e, v) => f(v)) })
