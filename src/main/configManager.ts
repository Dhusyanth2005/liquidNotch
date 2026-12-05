import Store from 'electron-store'
import {
  DEFAULT_APP_CONFIG,
  deepMerge,
  type AppConfig,
  type DeepPartial,
  type PinnedAppMeta,
} from '../shared/configSchema'

export type { AppConfig, PinnedAppMeta }

export class ConfigManager {
  private store: Store<AppConfig>

  constructor() {
    this.store = new Store<AppConfig>({
      name: 'liquidnotch-config',
      defaults: DEFAULT_APP_CONFIG,
    })
  }

  get<K extends keyof AppConfig>(key: K): AppConfig[K] {
    return this.getAll()[key]
  }

  set<K extends keyof AppConfig>(key: K, value: AppConfig[K]): void {
    this.store.set(key, value)
  }

  patch(partial: DeepPartial<AppConfig>): AppConfig {
    const next = deepMerge(this.getAll(), partial)
    this.store.store = next
    return next
  }

  getAll(): AppConfig {
    return deepMerge(DEFAULT_APP_CONFIG, this.store.store as DeepPartial<AppConfig>)
  }
}
