import React, { useEffect, useState, useCallback, useRef, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { AppIcon } from './AppIcon'

export interface AppInfo {
  pid: number
  hwnd: number
  title: string
  exe: string
  icon: string        // base64 PNG from Win32
  isPinned?: boolean  // merged in renderer
}

export const Taskbar: React.FC = () => {
  const [runningApps, setRunningApps] = useState<AppInfo[]>([])
  const [pinnedExes, setPinnedExes] = useState<string[]>([])
  const [visible, setVisible] = useState(false)
  const [time, setTime] = useState('')
  const api = (window as any).electronAPI

  // ── Clock ──────────────────────────────────────────────────────────────
  useEffect(() => {
    const update = () => {
      const now = new Date()
      setTime(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))
    }
    update()
    const id = setInterval(update, 1000)
    return () => clearInterval(id)
  }, [])

  // ── Load pinned list once ──────────────────────────────────────────────
  useEffect(() => {
    api?.getPinned?.().then((p: string[]) => setPinnedExes(p ?? []))
  }, [api])

  // ── Merge helper (stable ref-based) ──────────────────────────────────
  const mergeApps = useCallback((raw: AppInfo[], pinned: string[]) => {
    const seen = new Map<string, AppInfo>()
    for (const app of raw) {
      const key = exeBase(app.exe) || `hwnd_${app.hwnd}`
      if (!seen.has(key)) seen.set(key, { ...app, isPinned: pinned.includes(key) })
    }
    for (const exeKey of pinned) {
      if (!seen.has(exeKey)) {
        seen.set(exeKey, { pid: 0, hwnd: 0, title: exeKey, exe: exeKey, icon: '', isPinned: true })
      }
    }
    return [...seen.values()].sort((a, b) => {
      if (a.isPinned && !b.isPinned) return -1
      if (!a.isPinned && b.isPinned) return 1
      return a.title.localeCompare(b.title)
    })
  }, [])

  // Keep ref so push handler always sees current pinnedExes without re-registering
  const pinnedExesRef = useRef<string[]>(pinnedExes)
  useEffect(() => { pinnedExesRef.current = pinnedExes }, [pinnedExes])

  // Initial fetch
  useEffect(() => {
    if (!api?.getApps) return
    api.getApps().then((apps: AppInfo[]) => {
      setRunningApps(mergeApps(apps, pinnedExesRef.current))
    })
  }, [api, mergeApps])

  // Register push handlers ONCE — ref keeps it current
  useEffect(() => {
    if (!api) return
    api.onAppsUpdate?.((apps: AppInfo[]) => {
      setRunningApps(mergeApps(apps, pinnedExesRef.current))
    })
    api.onVisibilityChange?.((v: boolean) => {
      setVisible(v)
    })
  }, [api, mergeApps])

  // ── Pin / Unpin ────────────────────────────────────────────────────────
  const handlePin = useCallback(async (exe: string) => {
    const key = exeBase(exe)
    await api?.pinApp?.(key)
    setPinnedExes(prev => [...new Set([...prev, key])])
  }, [api])

  const handleUnpin = useCallback(async (exe: string) => {
    const key = exeBase(exe)
    await api?.unpinApp?.(key)
    setPinnedExes(prev => prev.filter(p => p !== key))
  }, [api])

  // ── Launch / focus ─────────────────────────────────────────────────────
  const handleLaunch = useCallback((hwnd: number) => {
    if (hwnd > 0) api?.launchApp?.(hwnd)
  }, [api])

  // Merge running + pinned for display
  const displayApps = mergeApps(runningApps.length > 0 ? runningApps : [], pinnedExes)
  const isRunning = (app: AppInfo) => app.pid > 0

  return (
    <div className="taskbar-wrapper">
      <motion.div
        className="taskbar-pill"
        initial={{ opacity: 0, y: 28, scale: 0.96 }}
        animate={visible ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 28, scale: 0.96 }}
        transition={{ type: 'spring', stiffness: 420, damping: 32, mass: 0.8 }}
      >
        {/* Clock */}
        <span className="taskbar-time">{time}</span>

        {/* Divider */}
        {displayApps.length > 0 && <div className="taskbar-divider" />}

        {/* Apps: pinned + running */}
        <AnimatePresence>
          {displayApps.map((app) => (
            <AppIcon
              key={exeBase(app.exe) || app.hwnd}
              app={app}
              running={isRunning(app)}
              onClick={() => handleLaunch(app.hwnd)}
              onPin={() => handlePin(app.exe)}
              onUnpin={() => handleUnpin(app.exe)}
            />
          ))}
        </AnimatePresence>

        {/* Divider */}
        <div className="taskbar-divider" />

        {/* Settings */}
        <motion.button
          className="settings-btn"
          onClick={() => api?.openSettings?.()}
          whileTap={{ scale: 0.94 }}
          title="Settings"
        >
          ⚙
        </motion.button>
      </motion.div>
    </div>
  )
}

function exeBase(exe: string): string {
  return (exe.split(/[\\\/]/).pop() ?? exe).replace(/\.exe$/i, '').toLowerCase()
}
