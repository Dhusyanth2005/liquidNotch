import Store from 'electron-store'

interface TaskbarConfig {
  position: 'bottom' | 'top' | 'left' | 'right'
  height: number
  width: number
  opacity: number
  blur: number
  autohide: boolean
  iconSize: number
}

interface IslandConfig {
  width: number
  height: number
  expandedWidth: number
  expandedHeight: number
  showMusicWidget: boolean
  showNotifications: boolean
  animationSpeed: 'slow' | 'normal' | 'fast'
}

export interface PinnedAppMeta {
  name: string
  appId: string
  icon: string
}

interface AppConfig {
  taskbar: TaskbarConfig
  island: IslandConfig
  hideWindowsTaskbar: boolean
  launchAtStartup: boolean
  theme: 'dark' | 'light' | 'auto'
  pinnedApps: string[]   // array of lowercase exe basenames e.g. ["chrome", "code"]
  pinnedAppMeta: Record<string, PinnedAppMeta>
}

const defaults: AppConfig = {
  taskbar: {
    position: 'bottom',
    height: 64,
    width: 600,
    opacity: 0.85,
    blur: 32,
    autohide: false,
    iconSize: 36
  },
  island: {
    width: 200,
    height: 36,
    expandedWidth: 420,
    expandedHeight: 160,
    showMusicWidget: true,
    showNotifications: true,
    animationSpeed: 'normal'
  },
  hideWindowsTaskbar: true,
  launchAtStartup: false,
  theme: 'dark',
  pinnedApps: [],
  pinnedAppMeta: {}
}

export class ConfigManager {
  private store: Store<AppConfig>

  constructor() {
    this.store = new Store<AppConfig>({
      name: 'liquidnotch-config',
      defaults
    })
  }

  get<K extends keyof AppConfig>(key: K): AppConfig[K] {
    return this.store.get(key)
  }

  set<K extends keyof AppConfig>(key: K, value: AppConfig[K]): void {
    this.store.set(key, value)
  }

  getAll(): AppConfig {
    return this.store.store
  }
}
