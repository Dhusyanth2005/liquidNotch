import { useState, useEffect, useCallback } from 'react'

type ElectronAPI = Record<string, (...args: any[]) => Promise<any>>

function getAPI(): ElectronAPI | null {
  return (window as any).electronAPI ?? null
}

/**
 * Invoke an IPC handler in the main process and return the result.
 * Returns [data, loading, error, refetch].
 */
export function useIPC<T>(
  channel: string,
  ...args: any[]
): [T | null, boolean, Error | null, () => void] {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  const fetch = useCallback(async () => {
    const api = getAPI()
    if (!api) {
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      // Map channel to camelCase method name: "volume:get" → "getVolume"
      // Or fall through to raw channel invocation
      const method = channelToMethod(channel)
      const fn = api[method]
      if (typeof fn === 'function') {
        const result = await fn(...args)
        setData(result)
        setError(null)
      }
    } catch (err) {
      setError(err instanceof Error ? err : new Error(String(err)))
    } finally {
      setLoading(false)
    }
  }, [channel, ...args])

  useEffect(() => {
    fetch()
  }, [fetch])

  return [data, loading, error, fetch]
}

/**
 * Subscribe to a push event from the main process.
 */
export function useIPCEvent<T>(
  eventName: string,
  callback: (data: T) => void
): void {
  useEffect(() => {
    const api = getAPI()
    if (!api) return
    const method = `on${eventName.charAt(0).toUpperCase()}${eventName.slice(1)}`
    const fn = api[method]
    if (typeof fn === 'function') {
      fn(callback)
    }
  }, [eventName, callback])
}

/**
 * Returns a stable function that invokes an IPC call.
 */
export function useIPCAction(channel: string): (...args: any[]) => Promise<any> {
  return useCallback(async (...args: any[]) => {
    const api = getAPI()
    if (!api) return
    const method = channelToMethod(channel)
    const fn = api[method]
    if (typeof fn === 'function') {
      return fn(...args)
    }
  }, [channel])
}

// channel "volume:get" → method "getVolume"
// channel "media:control" → method "controlMedia"
function channelToMethod(channel: string): string {
  const [ns, action] = channel.split(':')
  if (!action) return channel
  const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

  // Special mappings
  const map: Record<string, string> = {
    'volume:get': 'getVolume',
    'volume:set': 'setVolume',
    'brightness:get': 'getBrightness',
    'brightness:set': 'setBrightness',
    'media:current': 'getCurrentMedia',
    'media:control': 'controlMedia',
    'taskbar:apps': 'getApps',
    'taskbar:launch': 'launchApp',
    'wifi:status': 'getWifi',
    'wifi:set': 'setWifi',
    'bluetooth:status': 'getBluetooth',
    'bluetooth:set': 'setBluetooth',
    'battery:status': 'getBattery',
    'config:get': 'getConfig',
    'config:set': 'setConfig',
    'config:getAll': 'getAllConfig',
    'window:openSettings': 'openSettings',
    'window:toggleControls': 'toggleControls',
    'island:resize': 'resizeIsland',
  }

  return map[channel] ?? `${action}${capitalize(ns)}`
}
