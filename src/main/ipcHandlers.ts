import { ipcMain } from 'electron'
import { spawn } from 'child_process'
import { native } from './nativeBridge'
import type { WindowManager } from './windowManager'
import type { ConfigManager } from './configManager'

let mediaPollingInterval:  ReturnType<typeof setInterval> | null = null
let appsPollingInterval:   ReturnType<typeof setInterval> | null = null

export function setupIpcHandlers(wm: WindowManager, config: ConfigManager): void {

  // ─── Media ─────────────────────────────────────────────────────────────────
  ipcMain.handle('media:current', () => native.getCurrentMedia())
  ipcMain.handle('media:control', (_e, action: string) => {
    switch (action) {
      case 'play':  native.mediaPlay();  break
      case 'pause': native.mediaPause(); break
      case 'next':  native.mediaNext();  break
      case 'prev':  native.mediaPrev();  break
    }
  })

  // ─── Volume ────────────────────────────────────────────────────────────────
  ipcMain.handle('volume:get', () => native.getVolume())
  ipcMain.handle('volume:set', (_e, level: number) => native.setVolume(level))

  // ─── Brightness ────────────────────────────────────────────────────────────
  ipcMain.handle('brightness:get', () => native.getBrightness())
  ipcMain.handle('brightness:set', (_e, level: number) => native.setBrightness(level))

  // ─── Taskbar apps ──────────────────────────────────────────────────────────
  ipcMain.handle('taskbar:apps',   () => native.getRunningApps())          // async ✓
  ipcMain.handle('taskbar:launch', async (_e, hwnd: number) => {
    const taskbarWin = wm.get('taskbar')
    // Drop alwaysOnTop so the target window can rise above us
    if (taskbarWin && !taskbarWin.isDestroyed()) {
      taskbarWin.setAlwaysOnTop(false)
    }
    // Focus the target window (PS is a child of Electron → has foreground privilege)
    await native.focusWindow(hwnd)
    // Restore alwaysOnTop after target has had time to come to front
    setTimeout(() => {
      if (taskbarWin && !taskbarWin.isDestroyed()) {
        taskbarWin.setAlwaysOnTop(true, 'screen-saver')
      }
    }, 400)
  })

  // ─── Pinned apps ───────────────────────────────────────────────────────────
  ipcMain.handle('pinned:get', () => (config.get('pinnedApps' as any) as string[]) ?? [])
  ipcMain.handle('pinned:add', (_e, exe: string) => {
    const pinned: string[] = (config.get('pinnedApps' as any) as string[]) ?? []
    if (!pinned.includes(exe)) config.set('pinnedApps' as any, [...pinned, exe])
  })
  ipcMain.handle('pinned:remove', (_e, exe: string) => {
    const pinned: string[] = (config.get('pinnedApps' as any) as string[]) ?? []
    config.set('pinnedApps' as any, pinned.filter(p => p !== exe))
  })

  // ─── Wi-Fi ─────────────────────────────────────────────────────────────────
  ipcMain.handle('wifi:status',    () => native.getWifiStatus())
  ipcMain.handle('wifi:set',       (_e, enabled: boolean) => native.setWifiEnabled(enabled))

  // ─── Bluetooth ─────────────────────────────────────────────────────────────
  ipcMain.handle('bluetooth:status', () => native.getBluetoothStatus())
  ipcMain.handle('bluetooth:set',    (_e, enabled: boolean) => native.setBluetoothEnabled(enabled))

  // ─── Battery ───────────────────────────────────────────────────────────────
  ipcMain.handle('battery:status', () => native.getBattery())

  // ─── Config ────────────────────────────────────────────────────────────────
  ipcMain.handle('config:get',    (_e, key: string) => config.get(key as any))
  ipcMain.handle('config:set',    (_e, key: string, value: any) => config.set(key as any, value))
  ipcMain.handle('config:getAll', () => config.getAll())

  // ─── Windows ───────────────────────────────────────────────────────────────
  ipcMain.handle('window:toggleControls', () => wm.toggleControls())
  ipcMain.handle('window:openSettings',   () => wm.createSettingsWindow())          // our own settings
  ipcMain.handle('window:toggleLaunchpad', () => wm.toggleLaunchpad())
  ipcMain.handle('window:closeLaunchpad',  () => wm.closeLaunchpad())
  ipcMain.handle('launchpad:apps',   () => native.getInstalledApps())
  ipcMain.handle('launchpad:launch', (_e, appId: string) => {
    native.launchInstalledApp(appId)
    wm.closeLaunchpad()
  })
  ipcMain.handle('system:recycleBin', () => {
    spawn('explorer.exe', ['shell:RecycleBinFolder'], { detached: true, stdio: 'ignore' }).unref()
  })
  ipcMain.handle('system:recycleBinIcon', () => native.getRecycleBinIcon())
  ipcMain.handle('island:resize', (_e, w: number, h: number) => wm.resizeIsland(w, h))
  ipcMain.handle('taskbar:hide',  () => native.hideWindowsTaskbar())
  ipcMain.handle('taskbar:show',  () => native.showWindowsTaskbar())
  ipcMain.handle('power:get',     () => native.getPowerMode())
  ipcMain.handle('power:set',     (_e, mode: string) => native.setPowerMode(mode))

  // ─── Start background push loops ───────────────────────────────────────────
  startMediaPolling(wm)
  startAppsPolling(wm)
  // Warm up Launchpad installed apps cache in background
  setTimeout(() => { native.getInstalledApps().catch(() => {}) }, 3000)
}

// ─── Media polling (async — PS takes ~1-2 s) ──────────────────────────────────
function startMediaPolling(wm: WindowManager): void {
  let busy       = false
  let lastTitle  = ''
  let lastPlaying = false

  mediaPollingInterval = setInterval(async () => {
    if (busy) return          // skip if previous PS call still running
    busy = true
    try {
      const media  = await native.getCurrentMedia()   // ← awaited ✓
      const island = wm.get('island')
      if (!island || island.isDestroyed()) return

      // Always push so renderer has fresh data
      island.webContents.send('media:push', media)

      // Fire 'media:changed' only when something actually changed
      const title   = media?.title ?? ''
      const playing = media?.isPlaying ?? false
      if (title !== lastTitle || playing !== lastPlaying) {
        lastTitle   = title
        lastPlaying = playing
        island.webContents.send('media:changed', media)
      }
    } catch { /* ignore */ }
    finally { busy = false }
  }, 3_000) // 3 s — PS startup takes ~1-2 s
}

// ─── App list polling (async — PS + Electron icon API) ───────────────────────
function startAppsPolling(wm: WindowManager): void {
  let busy = false

  const poll = async () => {
    if (busy) return
    busy = true
    try {
      const taskbar = wm.get('taskbar')
      if (!taskbar || taskbar.isDestroyed()) return
      const apps = await native.getRunningApps()
      taskbar.webContents.send('taskbar:apps:update', apps)
    } catch { /* ignore */ }
    finally { busy = false }
  }

  // Poll every 4 s — renderer calls getApps() on mount for the first load
  appsPollingInterval = setInterval(poll, 4_000)
  // Also send once after 1.5 s as backup in case renderer was already ready
  setTimeout(poll, 1500)
}
