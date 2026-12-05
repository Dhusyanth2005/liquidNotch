import React, { useEffect, useState, useCallback, useRef, useMemo } from 'react'
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import { motion, AnimatePresence, type MotionStyle } from 'framer-motion'
import { Wifi, WifiOff, Volume2, VolumeX, Battery, BatteryCharging, Bell } from 'lucide-react'
import { AppIcon } from './AppIcon'
import { useAppConfig } from '../shared/useConfig'
import { FONT_OPTIONS, SURFACE_OPTIONS } from '../../shared/configSchema'
import { useGlassSurface, GlassSurfaceSvg } from '../shared/GlassSurface'

export interface AppInfo {
  pid: number
  hwnd: number
  title: string
  exe: string
  icon: string        // base64 PNG from Win32
  appId?: string      // Launchpad AppID for launching when not running
  isPinned?: boolean  // merged in renderer
}

interface PinnedMeta {
  name: string
  appId: string
  icon: string
}

export const Taskbar: React.FC = () => {
  const { config } = useAppConfig()
  const activeFont = FONT_OPTIONS.find(f => f.id === config.appearance.fontId) ?? FONT_OPTIONS[0]
  const activeSurface = SURFACE_OPTIONS.find(s => s.id === config.appearance.surface) ?? SURFACE_OPTIONS[0]
  const isLight = config.appearance.surface === 'white'
  const isGlass = config.appearance.surface === 'glass'
  const taskbarRadius = Math.max(10, config.appearance.cornerRadius + 4)
  const liquidGlass = useGlassSurface({ enabled: isGlass, borderRadius: taskbarRadius })
  const [runningApps, setRunningApps] = useState<AppInfo[]>([])
  const [pinnedExes, setPinnedExes] = useState<string[]>([])
  const [pinnedMeta, setPinnedMeta] = useState<Record<string, PinnedMeta>>({})
  const [binIcon, setBinIcon] = useState('')
  const [visible, setVisible] = useState(false)
  const [time, setTime] = useState('')
  const [dateStr, setDateStr] = useState('')
  const [wifiConnected, setWifiConnected] = useState(true)
  const [volLevel, setVolLevel] = useState(75)
  const [batInfo, setBatInfo] = useState<{ percentage: number; isCharging: boolean }>({ percentage: 100, isCharging: false })
  const api = (window as any).electronAPI

  // ── Clock & Date ──────────────────────────────────────────────────────
  useEffect(() => {
    const update = () => {
      const now = new Date()
      setTime(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }))
      const dd = String(now.getDate()).padStart(2, '0')
      const mm = String(now.getMonth() + 1).padStart(2, '0')
      const yyyy = now.getFullYear()
      setDateStr(`${dd}-${mm}-${yyyy}`)
    }
    update()
    const id = setInterval(update, 1000)
    return () => clearInterval(id)
  }, [])

  // ── Refresh tray status icons on mount & when taskbar becomes visible ─
  useEffect(() => {
    if (!api) return
    const refreshStatus = () => {
      Promise.all([
        api.getWifiStatus?.(),
        api.getVolume?.(),
        api.getBattery?.()
      ]).then(([w, v, b]) => {
        if (w != null) setWifiConnected(!!w.connected)
        if (v != null) setVolLevel(Number(v))
        if (b != null) setBatInfo({ percentage: Number(b.percentage ?? 100), isCharging: !!b.isCharging })
      }).catch(() => {})
    }
    refreshStatus()
    if (!visible) return
    const id = setInterval(refreshStatus, 5000)
    return () => clearInterval(id)
  }, [visible, api])

  // ── Load pinned list, metadata & Recycle Bin icon once ─────────────────
  useEffect(() => {
    api?.getPinned?.().then((p: string[]) => setPinnedExes(p ?? []))
    api?.getPinnedMeta?.().then((m: Record<string, PinnedMeta>) => setPinnedMeta(m ?? {}))
    api?.getRecycleBinIcon?.().then((b64: string) => { if (b64) setBinIcon(b64) })
  }, [api])

  // ── Merge helper (stable ref-based) ──────────────────────────────────
  const mergeApps = useCallback((raw: AppInfo[], pinned: string[], meta: Record<string, PinnedMeta>) => {
    const seen = new Map<string, AppInfo>()
    const matchedPinned = new Set<string>()

    for (const app of raw) {
      let key = exeBase(app.exe) || `hwnd_${app.hwnd}`
      // Match against pinned keys directly or via UWP app name
      if (!pinned.includes(key)) {
        const tLow = (app.title || '').toLowerCase()
        const found = pinned.find(pk => {
          const m = meta[pk]
          return m?.name && tLow.includes(m.name.toLowerCase())
        })
        if (found) key = found
      }
      if (pinned.includes(key)) matchedPinned.add(key)
      if (!seen.has(key)) {
        seen.set(key, {
          ...app,
          icon: app.icon || meta[key]?.icon || '',
          appId: meta[key]?.appId,
          isPinned: pinned.includes(key)
        })
      }
    }
    for (const exeKey of pinned) {
      if (!seen.has(exeKey) && !matchedPinned.has(exeKey)) {
        const m = meta[exeKey]
        seen.set(exeKey, {
          pid: 0,
          hwnd: 0,
          title: m?.name || exeKey,
          exe: exeKey,
          icon: m?.icon || '',
          appId: m?.appId,
          isPinned: true
        })
      }
    }
    return [...seen.values()].sort((a, b) => {
      if (a.isPinned && !b.isPinned) return -1
      if (!a.isPinned && b.isPinned) return 1
      return a.title.localeCompare(b.title)
    })
  }, [])

  // Keep refs so push handler always sees current pinnedExes & pinnedMeta
  const pinnedExesRef = useRef<string[]>(pinnedExes)
  const pinnedMetaRef = useRef<Record<string, PinnedMeta>>(pinnedMeta)
  useEffect(() => { pinnedExesRef.current = pinnedExes }, [pinnedExes])
  useEffect(() => { pinnedMetaRef.current = pinnedMeta }, [pinnedMeta])

  // Initial fetch
  useEffect(() => {
    if (!api?.getApps) return
    api.getApps().then((apps: AppInfo[]) => {
      setRunningApps(apps)
    })
  }, [api])

  // Register push handlers ONCE — refs keep them current
  useEffect(() => {
    if (!api) return
    api.onAppsUpdate?.((apps: AppInfo[]) => {
      setRunningApps(apps)
    })
    api.onPinnedUpdate?.((data: { keys: string[]; meta: Record<string, PinnedMeta> }) => {
      if (Array.isArray(data?.keys)) setPinnedExes(data.keys)
      if (data?.meta) setPinnedMeta(data.meta)
    })
    api.onVisibilityChange?.((v: boolean) => {
      setVisible(v)
    })
  }, [api])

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
  const handleLaunch = useCallback((app: AppInfo) => {
    if (app.hwnd > 0) api?.launchApp?.(app.hwnd)
    else if (app.appId) api?.launchInstalledApp?.(app.appId)
  }, [api])

  // Merge running + pinned for display
  const displayApps = useMemo(
    () => mergeApps(runningApps, pinnedExes, pinnedMeta),
    [runningApps, pinnedExes, pinnedMeta, mergeApps]
  )
  const isRunning = (app: AppInfo) => app.pid > 0

  return (
    <div className="taskbar-wrapper">
      <motion.div
        ref={liquidGlass.ref}
        className={`taskbar-pill${isLight ? ' theme-light' : ''}`}
        initial={{ opacity: 0, y: 20, scale: 0.97 }}
        animate={visible ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 20, scale: 0.97 }}
        transition={{ duration: 0.13, ease: [0.22, 1, 0.36, 1] }}
        style={{
          background: isGlass ? liquidGlass.backgroundColor : activeSurface.bg,
          border: isGlass ? '1px solid rgba(255, 255, 255, 0.24)' : activeSurface.border,
          color: activeSurface.text,
          borderRadius: taskbarRadius,
          fontFamily: activeFont.family,
          ...(isGlass ? {
            backdropFilter: liquidGlass.backdropFilter,
            WebkitBackdropFilter: liquidGlass.backdropFilter,
            clipPath: `inset(0 round ${taskbarRadius}px)`,
            boxShadow: liquidGlass.boxShadow,
          } : {}),
          ...({
            '--glass-bg': isGlass ? 'rgb(0 0 0 / 0.26)' : activeSurface.bg,
            '--glass-border': isLight ? 'rgba(0,0,0,0.12)' : isGlass ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.1)',
            '--indicator': isLight ? 'rgba(0,0,0,0.75)' : 'rgba(255,255,255,0.9)',
          } as React.CSSProperties),
        } as MotionStyle}
      >
        <GlassSurfaceSvg data={liquidGlass.svgData} />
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
              onClick={() => handleLaunch(app)}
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
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={isLight ? 'rgba(17,17,21,0.75)' : 'rgba(255,255,255,0.75)'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
              <path d="M10 11v6" />
              <path d="M14 11v6" />
              <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
            </svg>
          )}
        </motion.button>

        {/* Wi-Fi + Speaker + Battery → Windows Quick Settings (Win + A) */}
        <button
          className="tray-status-btn"
          onClick={() => api?.openQuickSettings?.()}
          title="Quick Settings (Win + A)"
        >
          {wifiConnected
            ? <Wifi size={14} strokeWidth={2} />
            : <WifiOff size={14} strokeWidth={2} className="tray-icon-warn" />}
          {volLevel <= 0 ? <VolumeX size={14} strokeWidth={2} /> : <Volume2 size={14} strokeWidth={2} />}
          <span className="tray-bat-wrap">
            {batInfo.isCharging
              ? <BatteryCharging size={15} strokeWidth={2} className="tray-icon-charging" />
              : <Battery size={15} strokeWidth={2} />}
            <span className="tray-bat-pct">{Math.round(batInfo.percentage)}%</span>
          </span>
        </button>

        {/* Date, Time & Notification Bell → Windows Notification Center (Win + N) */}
        <button
          className="tray-datetime-btn"
          onClick={() => api?.openNotificationCenter?.()}
          title="Notifications & Calendar (Win + N)"
        >
          <div className="tray-dt-stack">
            <span className="tray-time">{time}</span>
            <span className="tray-date">{dateStr}</span>
          </div>
          <Bell size={14} strokeWidth={2} className="tray-bell" />
        </button>
      </motion.div>
    </div>
  )
}

function exeBase(exe: string): string {
  return (exe.split(/[\\\/]/).pop() ?? exe).replace(/\.exe$/i, '').toLowerCase()
}
