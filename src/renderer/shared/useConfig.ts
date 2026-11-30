import { useState, useEffect, useCallback } from 'react'

type ConfigValue = string | number | boolean | object

export function useConfig<T extends ConfigValue>(key: string): [T | null, (value: T) => void] {
  const [value, setValue] = useState<T | null>(null)
  const api = (window as any).electronAPI

  useEffect(() => {
    if (!api?.getConfig) return
    api.getConfig(key).then((v: T) => setValue(v))
  }, [key])

  const update = useCallback((newValue: T) => {
    setValue(newValue)
    api?.setConfig?.(key, newValue)
  }, [key, api])

  return [value, update]
}
