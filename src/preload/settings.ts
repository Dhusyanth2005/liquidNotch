import { contextBridge, ipcRenderer } from 'electron'
import { configBridge } from './configBridge'

contextBridge.exposeInMainWorld('electronAPI', {
  ...configBridge,
  restartApp: () => ipcRenderer.invoke('app:restart'),
  openExternal: (url: string) => ipcRenderer.invoke('system:openExternal', url),
  getUpdateStatus: () => ipcRenderer.invoke('updater:getStatus'),
  checkForUpdates: () => ipcRenderer.invoke('updater:check'),
  downloadUpdate: () => ipcRenderer.invoke('updater:download'),
  installUpdate: () => ipcRenderer.invoke('updater:install'),
  onUpdateStatus: (cb: (status: any) => void) => {
    const fn = (_e: any, s: any) => cb(s)
    ipcRenderer.on('updater:status', fn)
    return () => ipcRenderer.removeListener('updater:status', fn)
  },
})
