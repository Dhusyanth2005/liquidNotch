import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('focusAPI', {
  getWallpaper: () => ipcRenderer.invoke('system:wallpaper'),
  closeFocus: (state?: { mins: number; secLeft: number; running: boolean }) =>
    ipcRenderer.invoke('focus:close', state),
  onFocusInit: (cb: (data: { mins: number; secLeft: number }) => void) => {
    const fn = (_e: any, d: any) => cb(d)
    ipcRenderer.on('focus:init', fn)
    return () => ipcRenderer.removeListener('focus:init', fn)
  }
})
