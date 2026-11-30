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
  const [binIcon, setBinIcon] = useState('')
  const [visible, setVisible] = useState(false)
  const [time, setTime] = useState('')
  const api = (window as any).electronAPI

  // ── Clock ─────────────────────────────────────────────────────────────
  useEffect(() => {
    const update = () => setTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))
    update()
    const id = setInterval(update, 1000)
    return () => clearInterval(id)
  }, [])

  // ── Load pinned list & Recycle Bin icon once ───────────────────────────
  useEffect(() => {
    api?.getPinned?.().then((p: string[]) => setPinnedExes(p ?? []))
    api?.getRecycleBinIcon?.().then((b64: string) => { if (b64) setBinIcon(b64) })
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
        {/* App Launcher (2x2 grid icon) */}
        <motion.button
          className="app-icon-btn"
          onClick={() => api?.toggleLaunchpad?.()}
          whileTap={{ scale: 0.94 }}
          title="Applications"
          style={{ cursor: 'pointer' }}
        >
          <svg width="26" height="26" viewBox="0 0 100 100" fill="none">
            {/* Top-left blue */}
            <rect x="6" y="6" width="40" height="40" rx="11" fill="#0B5ED7" />
            <rect x="9" y="6" width="37" height="37" rx="10" fill="#0D8BFF" />
            {/* Top-right blue */}
            <rect x="54" y="6" width="40" height="40" rx="11" fill="#0B5ED7" />
            <rect x="57" y="6" width="37" height="37" rx="10" fill="#0D8BFF" />
            {/* Bottom-left blue */}
            <rect x="6" y="54" width="40" height="40" rx="11" fill="#0B5ED7" />
            <rect x="9" y="54" width="37" height="37" rx="10" fill="#0D8BFF" />
            {/* Bottom-right light gray */}
            <rect x="54" y="54" width="40" height="40" rx="11" fill="#CBD5E1" />
            <rect x="57" y="54" width="37" height="37" rx="10" fill="#E2E8F0" />
          </svg>
        </motion.button>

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

        {/* Recycle Bin */}
        <motion.button
          className="app-icon-btn"
          onClick={() => api?.openRecycleBin?.()}
          whileTap={{ scale: 0.94 }}
          title="Recycle Bin"
          style={{ cursor: 'pointer' }}
        >
          {binIcon ? (
            <img
              src={`data:image/png;base64,${binIcon}`}
              alt="Recycle Bin"
              draggable={false}
            />
          ) : (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
              <path d="M10 11v6" />
              <path d="M14 11v6" />
              <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
            </svg>
          )}
        </motion.button>

        {/* Clock */}
        <span className="taskbar-time">{time}</span>
      </motion.div>
    </div>
  )
}

function exeBase(exe: string): string {
  return (exe.split(/[\\\/]/).pop() ?? exe).replace(/\.exe$/i, '').toLowerCase()
}
