import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('electronAPI', {
  // Apps
  getApps: () => ipcRenderer.invoke('taskbar:apps'),
  launchApp: (hwnd: number) => ipcRenderer.invoke('taskbar:launch', hwnd),
  getAppIcon: (hwnd: number) => ipcRenderer.invoke('taskbar:icon', hwnd),

  // Pinned apps
  getPinned: () => ipcRenderer.invoke('pinned:get'),
  pinApp: (exe: string) => ipcRenderer.invoke('pinned:add', exe),
  unpinApp: (exe: string) => ipcRenderer.invoke('pinned:remove', exe),

  // Config
  getConfig: (key: string) => ipcRenderer.invoke('config:get', key),
  setConfig: (key: string, value: any) => ipcRenderer.invoke('config:set', key, value),

  // Windows
  openSettings: () => ipcRenderer.invoke('window:openSettings'),
  openRecycleBin: () => ipcRenderer.invoke('system:recycleBin'),
  getRecycleBinIcon: () => ipcRenderer.invoke('system:recycleBinIcon'),
  toggleLaunchpad: () => ipcRenderer.invoke('window:toggleLaunchpad'),
  toggleControls: () => ipcRenderer.invoke('window:toggleControls'),

  // Push events from main
  onAppsUpdate: (cb: (apps: any[]) => void) => {
    ipcRenderer.on('taskbar:apps:update', (_e, apps) => cb(apps))
  },
  onVisibilityChange: (cb: (visible: boolean) => void) => {
    ipcRenderer.on('taskbar:visibility', (_e, visible) => cb(visible))
  }
})
