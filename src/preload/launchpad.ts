import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('electronAPI', {
  getInstalledApps: () => ipcRenderer.invoke('launchpad:apps'),
  launchApp: (appId: string) => ipcRenderer.invoke('launchpad:launch', appId),
  close: () => ipcRenderer.invoke('window:closeLaunchpad'),
  onOpened: (cb: () => void) => {
    ipcRenderer.on('launchpad:opened', () => cb())
  }
})
