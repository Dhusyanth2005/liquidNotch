import { BrowserWindow, screen } from 'electron'
import { join } from 'path'
import { is } from '@electron-toolkit/utils'
import type { ConfigManager } from './configManager'

export interface WindowRefs {
  taskbar: BrowserWindow | null
  island: BrowserWindow | null
  controls: BrowserWindow | null
  settings: BrowserWindow | null
}

export class WindowManager {
  private windows: WindowRefs = {
    taskbar: null,
    island: null,
    controls: null,
    settings: null
  }

  private _taskbarAutoHideTimer: ReturnType<typeof setInterval> | null = null
  private _taskbarHideTimeout: ReturnType<typeof setTimeout> | null = null
  private _taskbarVisible = false
  private _taskbarHeight = 64

  constructor(private config: ConfigManager) {}

  async createAllWindows(): Promise<void> {
    await Promise.all([
      this.createTaskbarWindow(),
      this.createIslandWindow(),
    ])
  }

  async createTaskbarWindow(): Promise<BrowserWindow> {
    const { width: screenWidth, height: screenHeight } = screen.getPrimaryDisplay().bounds
    const cfg = this.config.get('taskbar')

    const taskbarHeight = cfg.height ?? 64
    const taskbarWidth  = cfg.width  ?? Math.round(screenWidth * 0.6)
    this._taskbarHeight = taskbarHeight

    // Start hidden below the true bottom edge of the screen
    const x = Math.round((screenWidth - taskbarWidth) / 2)
    const yHidden = screenHeight + 10
    const yShown  = screenHeight - taskbarHeight - 12

    const win = new BrowserWindow({
      x,
      y: yShown,
      width:  taskbarWidth,
      height: taskbarHeight,
      transparent: true,
      frame: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      resizable: false,
      hasShadow: false,
      show: false,
      webPreferences: {
        preload: join(__dirname, '../preload/taskbar.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false
      }
    })

    win.setIgnoreMouseEvents(false)
    win.setVisibleOnAllWorkspaces(true)
    win.setAlwaysOnTop(true, 'screen-saver')

    if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
      win.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/taskbar/index.html`)
    } else {
      win.loadFile(join(__dirname, '../renderer/taskbar/index.html'))
    }

    this.windows.taskbar = win
    this._startAutoHide(win, screenWidth, screenHeight, taskbarWidth, taskbarHeight, x, yShown, yHidden)
    return win
  }

  private _startAutoHide(
    win: BrowserWindow,
    _screenW: number,
    screenH: number,
    barW: number,
    _barH: number,
    xPos: number,
    yShown: number,
    _yHidden: number
  ): void {
    if (this._taskbarAutoHideTimer) clearInterval(this._taskbarAutoHideTimer)

    this._taskbarAutoHideTimer = setInterval(() => {
      if (win.isDestroyed()) {
        clearInterval(this._taskbarAutoHideTimer!)
        return
      }

      const { x: cx, y: cy } = screen.getCursorScreenPoint()

      // Only trigger open when cursor reaches the very bottom edge (last 3px)
      const atBottomEdge = cy >= screenH - 3
      // Keep open while cursor stays over the shown bar (only when already visible)
      const overShownBar = this._taskbarVisible && cy >= yShown - 4 && cx >= xPos && cx <= xPos + barW

      if (atBottomEdge || overShownBar) {
        if (!this._taskbarVisible) {
          this._taskbarVisible = true
          if (this._taskbarHideTimeout) {
            clearTimeout(this._taskbarHideTimeout)
            this._taskbarHideTimeout = null
          }
          win.setIgnoreMouseEvents(false)
          win.setPosition(xPos, yShown, false)
          win.showInactive()
          win.webContents.send('taskbar:visibility', true)
        }
      } else {
        if (this._taskbarVisible) {
          this._taskbarVisible = false
          win.setIgnoreMouseEvents(true)
          win.webContents.send('taskbar:visibility', false)
          this._taskbarHideTimeout = setTimeout(() => {
            if (!this._taskbarVisible && !win.isDestroyed()) {
              win.hide()
            }
          }, 220)
        }
      }
    }, 20) // 20ms poll — instant response
  }

  async createIslandWindow(): Promise<BrowserWindow> {
    const { width: screenWidth } = screen.getPrimaryDisplay().bounds
    const cfg = this.config.get('island')

    const islandWidth  = cfg.width  ?? 300
    const islandHeight = cfg.height ?? 36
    const x = Math.round((screenWidth - islandWidth) / 2)

    const win = new BrowserWindow({
      x,
      y: 8,
      width:  islandWidth,
      height: islandHeight,
      transparent: true,
      frame: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      resizable: false,
      hasShadow: false,
      webPreferences: {
        preload: join(__dirname, '../preload/island.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false
      }
    })

    win.setIgnoreMouseEvents(false)
    win.setVisibleOnAllWorkspaces(true)

    if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
      win.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/island/index.html`)
    } else {
      win.loadFile(join(__dirname, '../renderer/island/index.html'))
    }

    this.windows.island = win
    return win
  }

  async createControlsWindow(): Promise<BrowserWindow> {
    const { width: screenWidth } = screen.getPrimaryDisplay().workAreaSize
    const panelWidth  = 360
    const panelHeight = 480

    const win = new BrowserWindow({
      x: Math.round((screenWidth - panelWidth) / 2),
      y: 50,
      width:  panelWidth,
      height: panelHeight,
      transparent: true,
      frame: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      resizable: false,
      show: false,
      webPreferences: {
        preload: join(__dirname, '../preload/controls.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false
      }
    })

    if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
      win.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/controls/index.html`)
    } else {
      win.loadFile(join(__dirname, '../renderer/controls/index.html'))
    }

    win.on('blur', () => win.hide())

    this.windows.controls = win
    return win
  }

  async createSettingsWindow(): Promise<BrowserWindow> {
    if (this.windows.settings && !this.windows.settings.isDestroyed()) {
      this.windows.settings.focus()
      return this.windows.settings
    }

    const win = new BrowserWindow({
      width: 800,
      height: 600,
      title: 'LiquidNotch Settings',
      frame: true,
      alwaysOnTop: false,
      resizable: true,
      webPreferences: {
        preload: join(__dirname, '../preload/settings.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false
      }
    })

    if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
      win.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/settings/index.html`)
    } else {
      win.loadFile(join(__dirname, '../renderer/settings/index.html'))
    }

    win.on('closed', () => { this.windows.settings = null })
    this.windows.settings = win
    return win
  }

  toggleControls(): void {
    if (!this.windows.controls || this.windows.controls.isDestroyed()) {
      this.createControlsWindow().then(win => win.show())
    } else if (this.windows.controls.isVisible()) {
      this.windows.controls.hide()
    } else {
      this.windows.controls.show()
    }
  }

  resizeIsland(width: number, height: number): void {
    if (!this.windows.island || this.windows.island.isDestroyed()) return
    const { width: screenWidth } = screen.getPrimaryDisplay().bounds
    const x = Math.round((screenWidth - width) / 2)
    this.windows.island.setBounds({ x, y: 8, width, height }, true)
  }

  get(name: keyof WindowRefs): BrowserWindow | null {
    return this.windows[name]
  }
}
