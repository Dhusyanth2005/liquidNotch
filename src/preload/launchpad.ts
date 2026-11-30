import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('electronAPI', {
  getInstalledApps: () => ipcRenderer.invoke('launchpad:apps'),
  launchApp: (appId: string) => ipcRenderer.invoke('launchpad:launch', appId),
  close: () => ipcRenderer.invoke('window:closeLaunchpad'),
  getPinned: () => ipcRenderer.invoke('pinned:get'),
  pinApp: (item: { key: string; name: string; appId: string; icon: string }) =>
    ipcRenderer.invoke('pinned:addMeta', item),
  unpinApp: (key: string) => ipcRenderer.invoke('pinned:remove', key),
  onPinnedUpdate: (cb: (keys: string[]) => void) => {
    ipcRenderer.on('launchpad:pinned:update', (_e, keys) => cb(keys))
  },
  onOpened: (cb: () => void) => {
    ipcRenderer.on('launchpad:opened', () => cb())
  },
  onClosed: (cb: () => void) => {
    ipcRenderer.on('launchpad:closed', () => cb())
  }
})
