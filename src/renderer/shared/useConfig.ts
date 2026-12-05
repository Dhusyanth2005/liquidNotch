import { useState, useEffect, useCallback } from 'react'
import {
  DEFAULT_APP_CONFIG,
  deepMerge,
  type AppConfig,
  type DeepPartial,
} from '../../shared/configSchema'

type ConfigValue = string | number | boolean | object

export function useConfig<T extends ConfigValue>(key: string): [T | null, (value: T) => void] {
  const [value, setValue] = useState<T | null>(null)
  const api = (window as any).electronAPI

  useEffect(() => {
    if (!api?.getConfig) return
    api.getConfig(key).then((v: T) => setValue(v))
  }, [key, api])

  const update = useCallback(
    (newValue: T) => {
      setValue(newValue)
      api?.setConfig?.(key, newValue)
    },
    [key, api]
  )

  return [value, update]
}

export function useAppConfig() {
  const [config, setConfig] = useState<AppConfig>(DEFAULT_APP_CONFIG)
  const [loaded, setLoaded] = useState(false)
  const api = (window as any).electronAPI

  useEffect(() => {
    if (!api?.getAllConfig) {
      setLoaded(true)
      return
    }
    api.getAllConfig().then((cfg: AppConfig) => {
      if (cfg) setConfig(deepMerge(DEFAULT_APP_CONFIG, cfg))
      setLoaded(true)
    }).catch(() => setLoaded(true))

    const off = api.onConfigChanged?.((cfg: AppConfig) => {
      if (cfg) setConfig(deepMerge(DEFAULT_APP_CONFIG, cfg))
    })
    return () => { off?.() }
  }, [api])

  const patchConfig = useCallback(
    (partial: DeepPartial<AppConfig>) => {
      setConfig((prev) => deepMerge(prev, partial))
      api?.patchConfig?.(partial)
    },
    [api]
  )

  return { config, patchConfig, loaded }
}
