import { ipcRenderer } from 'electron'

export const configBridge = {
  getConfig: (key: string) => ipcRenderer.invoke('config:get', key),
  setConfig: (key: string, value: any) => ipcRenderer.invoke('config:set', key, value),
  patchConfig: (partial: any) => ipcRenderer.invoke('config:patch', partial),
  getAllConfig: () => ipcRenderer.invoke('config:getAll'),
  onConfigChanged: (cb: (cfg: any) => void) => {
    const fn = (_e: any, cfg: any) => cb(cfg)
    ipcRenderer.on('config:changed', fn)
    return () => ipcRenderer.removeListener('config:changed', fn)
  },
}
