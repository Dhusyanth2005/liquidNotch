import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('electronAPI', {
  getVolume: () => ipcRenderer.invoke('volume:get'),
  setVolume: (level: number) => ipcRenderer.invoke('volume:set', level),
  getBrightness: () => ipcRenderer.invoke('brightness:get'),
  setBrightness: (level: number) => ipcRenderer.invoke('brightness:set', level),
  getWifi: () => ipcRenderer.invoke('wifi:status'),
  setWifi: (enabled: boolean) => ipcRenderer.invoke('wifi:set', enabled),
  getBluetooth: () => ipcRenderer.invoke('bluetooth:status'),
  setBluetooth: (enabled: boolean) => ipcRenderer.invoke('bluetooth:set', enabled),
  getBattery: () => ipcRenderer.invoke('battery:status'),
  openSettings: () => ipcRenderer.invoke('window:openSettings')
})
