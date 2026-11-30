import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('electronAPI', {
  // Media
  getCurrentMedia: ()              => ipcRenderer.invoke('media:current'),
  controlMedia:    (a: string)     => ipcRenderer.invoke('media:control', a),

  // Volume
  getVolume:  ()           => ipcRenderer.invoke('volume:get'),
  setVolume:  (v: number)  => ipcRenderer.invoke('volume:set', v),

  // Brightness
  getBrightness: ()           => ipcRenderer.invoke('brightness:get'),
  setBrightness: (v: number)  => ipcRenderer.invoke('brightness:set', v),

  // Power mode
  getPowerMode: ()              => ipcRenderer.invoke('power:get'),
  setPowerMode: (m: string)     => ipcRenderer.invoke('power:set', m),

  // Battery + Wi-Fi + Bluetooth + System
  getBattery:          ()                  => ipcRenderer.invoke('battery:status'),
  getWifiStatus:       ()                  => ipcRenderer.invoke('wifi:status'),
  getBluetoothStatus:  ()                  => ipcRenderer.invoke('bluetooth:status'),
  setBluetoothEnabled: (enabled: boolean)  => ipcRenderer.invoke('bluetooth:set', enabled),
  getSystemStats:      ()                  => ipcRenderer.invoke('system:stats'),
  readClipboard:       ()                  => ipcRenderer.invoke('clipboard:read'),
  writeClipboard:      (t: string)         => ipcRenderer.invoke('clipboard:write', t),

  // Window
  resizeIsland:   (w: number, h: number) => ipcRenderer.invoke('island:resize', w, h),
  toggleControls: ()                     => ipcRenderer.invoke('window:toggleControls'),
  openSettings:   ()                     => ipcRenderer.invoke('window:openSettings'),

  // Push from main
  onMediaPush: (cb: (m: any) => void) => {
    ipcRenderer.on('media:push', (_e, m) => cb(m))
  },
  onMediaChanged: (cb: (m: any) => void) => {
    ipcRenderer.on('media:changed', (_e, m) => cb(m))
  },
  onVolumeChanged: (cb: (v: number) => void) => {
    ipcRenderer.on('volume:changed', (_e, v) => cb(v))
  },
  onNotification: (cb: (n: any) => void) => {
    ipcRenderer.on('notification:new', (_e, n) => cb(n))
  }
})
