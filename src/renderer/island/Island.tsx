import React, { useEffect, useState, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Music, Globe, Bell, BellOff, Folder, Clipboard, LayoutGrid,
  SlidersHorizontal, Headphones, Settings, Palette,
  SkipBack, SkipForward, Play, Pause,
  Wifi, Bluetooth, Moon, Volume2, VolumeX, Sun, Battery, BatteryCharging,
  Mic, MicOff, Camera, ChevronDown, Minus, Plus, CloudSun,
  ArrowDown, ArrowUp, Trash2, Copy, ExternalLink, FileText, FolderOpen, Upload, X, Check, Image as ImageIcon, List
} from 'lucide-react'
import './island.css'

interface MediaInfo {
  title: string; artist: string; album: string
  albumArt: string | null; isPlaying: boolean; duration: number; position: number
}
interface BatteryInfo { percentage: number; isCharging: boolean; timeRemaining?: number }
interface WifiInfo    { connected: boolean; ssid: string; signalStrength: number; enabled?: boolean }

type Tab =
  | 'music' | 'web' | 'notifications' | 'files' | 'clipboard'
  | 'dashboard' | 'controls' | 'calls'

const PILL_W = 220; const PILL_H = 36
const EXP_W  = 500; const EXP_H  = 220

const ACCENTS = ['#d8b4fe', '#f472b6', '#60a5fa', '#34d399']

export const Island: React.FC = () => {
  const [expanded,   setExpanded]   = useState(false)
  const [tab,        setTab]        = useState<Tab>('music')
  const [accentIdx]                 = useState(0)
  const [ambientBg,  setAmbientBg]  = useState(() => localStorage.getItem('ln_ambient_bg') === '1')
  const [media,      setMedia]      = useState<MediaInfo | null>(null)
  const [artColor,   setArtColor]   = useState('#d8b4fe')

  // Controls state
  const [volume,     setVolumeVal]  = useState(75)
  const [brightness, setBrightVal]  = useState(85)
  const [battery,    setBattery]    = useState<BatteryInfo>({ percentage: 91, isCharging: false })
  const [wifi,       setWifi]       = useState<WifiInfo>({ connected: true, ssid: 'Wi-Fi', signalStrength: 80, enabled: true })
  const [btOn,       setBtOn]       = useState(false)
  const [nightLight, setNightLight] = useState(false)
  const [focusOn,    setFocusOn]    = useState(true)
  const [muted,      setMuted]      = useState(false)

  // Calls / Audio tab state
  const [micMuted,          setMicMuted]          = useState(false)
  const [speakerTest,       setSpeakerTest]       = useState(false)
  const [micTest,           setMicTest]           = useState(false)
  const [micLevel,          setMicLevel]          = useState(0)
  const [camActive,         setCamActive]         = useState(false)
  const [camLabel,          setCamLabel]          = useState('Camera')
  const [speakers,          setSpeakers]          = useState<{ id: string; name: string; isDefault: boolean; peak: number; isPlaying: boolean }[]>([])
  const [mics,              setMics]              = useState<{ id: string; name: string; isDefault: boolean; peak: number; isPlaying: boolean }[]>([])
  const [selectedSpeakerId, setSelectedSpeakerId] = useState('')
  const [selectedMicId,     setSelectedMicId]     = useState('')
  const [openAudioMenu,     setOpenAudioMenu]     = useState<'speaker' | 'mic' | null>(null)
  const [audioMenuRect,     setAudioMenuRect]     = useState<{ left: number; top: number; width: number } | null>(null)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const camStreamRef = useRef<MediaStream | null>(null)
  const micTestCleanupRef = useRef<(() => void) | null>(null)

  // Dashboard state (Focus timer + System stats + Weather)
  const [focusMins,    setFocusMins]    = useState(25)
  const [timerSec,     setTimerSec]     = useState(25 * 60)
  const [timerRunning, setTimerRunning] = useState(false)
  const [cpuHist,      setCpuHist]      = useState<number[]>([4, 6, 3, 5, 4, 2, 3, 2])
  const [gpuHist,      setGpuHist]      = useState<number[]>([1, 2, 1, 3, 2, 1, 0, 1])
  const [ramHist,      setRamHist]      = useState<number[]>([72, 74, 75, 76, 78, 79, 80, 80])
  const [weatherText,  setWeatherText]  = useState('No connection right no...')

  // Clipboard, Notifications & Quick Links
  type ClipItem = { key: string; type: 'text' | 'image'; text?: string; dataUrl?: string; width?: number; height?: number; time: string; ts: number }
  const [clipItems, setClipItems] = useState<ClipItem[]>([])
  const [copiedClipKey, setCopiedClipKey] = useState<string | null>(null)
  const [clipFilter, setClipFilter] = useState<'all' | 'images' | 'snippets'>('all')
  const [clipView, setClipView] = useState<'grid' | 'list'>('grid')
  const [notifs,    setNotifs]    = useState<{ app?: string; title: string; body: string; time: string }[]>([])
  const [liveNotif, setLiveNotif] = useState<{ app?: string; title: string; body: string } | null>(null)
  const [unreadNotif, setUnreadNotif] = useState(false)
  const liveNotifTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [quickLinks, setQuickLinks] = useState<{ name: string; url: string }[]>(() => {
    try {
      const saved = localStorage.getItem('ln_quick_links')
      if (saved) return JSON.parse(saved)
    } catch { /* ignore */ }
    return [
      { name: 'YouTube', url: 'https://youtube.com' },
      { name: 'GitHub',  url: 'https://github.com' },
      { name: 'Gmail',   url: 'https://mail.google.com' },
      { name: 'Google',  url: 'https://google.com' },
    ]
  })
  const [addingLink, setAddingLink] = useState(false)
  const [newLinkName, setNewLinkName] = useState('')
  const [newLinkUrl,  setNewLinkUrl]  = useState('')
  const [shelfFiles, setShelfFiles] = useState<{ name: string; path: string }[]>(() => {
    try {
      const saved = localStorage.getItem('ln_file_shelf')
      if (saved) return JSON.parse(saved)
    } catch { /* ignore */ }
    return []
  })
  const [dragOverShelf, setDragOverShelf] = useState(false)
  const [copiedFile, setCopiedFile] = useState<string | null>(null)
  const [filePreviews, setFilePreviews] = useState<Record<string, string>>({})

  const api         = (window as any).electronAPI
  const accent      = media?.albumArt ? artColor : ACCENTS[accentIdx]
  const expandedRef        = useRef(false)
  const leaveTimer         = useRef<ReturnType<typeof setTimeout> | null>(null)
  const controlCooldownRef = useRef(0)

  // ── Extract dominant vibrant color from album art ──────────────────────
  useEffect(() => {
    if (!media?.albumArt) { setArtColor('#d8b4fe'); return }
    let cancelled = false
    extractArtColor(media.albumArt).then(col => {
      if (!cancelled && col) setArtColor(col)
    })
    return () => { cancelled = true }
  }, [media?.albumArt])

  // ── Hover expand / collapse (single container, no remount loop) ────────
  const doExpand = useCallback(() => {
    if (leaveTimer.current) { clearTimeout(leaveTimer.current); leaveTimer.current = null }
    if (expandedRef.current) return
    expandedRef.current = true
    setExpanded(true)
  }, [])

  const doCollapse = useCallback(() => {
    if (leaveTimer.current) { clearTimeout(leaveTimer.current); leaveTimer.current = null }
    if (!expandedRef.current) return
    expandedRef.current = false
    setExpanded(false)
  }, [])

  const handleMouseEnter = useCallback(() => {
    if (leaveTimer.current) { clearTimeout(leaveTimer.current); leaveTimer.current = null }
    doExpand()
  }, [doExpand])

  const handleMouseLeave = useCallback(() => {
    if (camActive || openAudioMenu) return
    leaveTimer.current = setTimeout(() => { doCollapse() }, 320)
  }, [doCollapse, camActive, openAudioMenu])

  const addPathsToShelf = useCallback((paths: string[]) => {
    const clean = paths.filter(Boolean)
    if (clean.length === 0) return
    setShelfFiles(prev => {
      const existing = new Set(prev.map(f => f.path))
      const added = clean
        .filter(p => !existing.has(p))
        .map(p => ({ name: p.split(/[\\/]/).pop() || p, path: p }))
      const next = [...added, ...prev].slice(0, 20)
      localStorage.setItem('ln_file_shelf', JSON.stringify(next))
      return next
    })
  }, [])

  // ── Resize BrowserWindow ───────────────────────────────────────────────
  useEffect(() => {
    const h = expanded ? (openAudioMenu === 'mic' ? EXP_H + 105 : EXP_H) : PILL_H
    api?.resizeIsland?.(expanded ? EXP_W : PILL_W, h)
  }, [expanded, openAudioMenu, api])

  // ── Load controls data ─────────────────────────────────────────────────
  const loadControls = useCallback(async () => {
    if (!api) return
    const [vol, bri, bat, wif, bt, nl] = await Promise.all([
      api.getVolume?.(), api.getBrightness?.(), api.getBattery?.(),
      api.getWifiStatus?.(), api.getBluetoothStatus?.(), api.getNightLight?.()
    ])
    if (vol != null) { setVolumeVal(vol); setMuted(vol === 0) }
    if (bri != null) setBrightVal(bri)
    if (bat != null) setBattery(bat)
    if (wif != null) setWifi(wif)
    if (bt  != null) setBtOn(!!bt.enabled)
    if (nl  != null) setNightLight(!!nl)
  }, [api])

  useEffect(() => {
    if (expanded && tab === 'controls') loadControls()
  }, [expanded, tab, loadControls])

  // ── Media & Notification IPC listeners (never auto-open) ───────────────
  useEffect(() => {
    if (!api) return
    const offMedia = api.onMediaPush?.((info: MediaInfo | null) => {
      if (!info || !info.title) { setMedia(null); return }
      setMedia(prev => {
        const sameTrack = prev && prev.title === info.title
        if (!sameTrack) return info
        const inCooldown = Date.now() < controlCooldownRef.current
        const syncedPos =
          info.position > 0 && (Math.abs(info.position - prev.position) > 3 || !prev.isPlaying)
            ? info.position
            : prev.position
        return {
          ...info,
          isPlaying: inCooldown ? prev.isPlaying : info.isPlaying,
          position:  syncedPos,
        }
      })
    })
    const offVol = api.onVolumeChanged?.((v: number) => setVolumeVal(v))
    const offNotif = api.onNotification?.((n: any) => {
      if (!n) return
      const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      const item = { id: n.id, app: n.app || '', title: n.title || 'Notification', body: n.body || '', time: now }
      setNotifs(prev => {
        if (prev.some(p => (item.id && (p as any).id === item.id) || (p.title === item.title && p.body === item.body && p.time === item.time))) {
          return prev
        }
        return [item, ...prev].slice(0, 15)
      })
      setUnreadNotif(true)
      setLiveNotif({ app: item.app, title: item.title, body: item.body })
      if (liveNotifTimer.current) clearTimeout(liveNotifTimer.current)
      liveNotifTimer.current = setTimeout(() => setLiveNotif(null), 4500)
    })
    const offClip = api.onClipboardChanged?.((c: any) => {
      if (!c) return
      const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      const key = c.type === 'image' ? `img:${c.dataUrl?.slice(0, 80)}:${c.dataUrl?.length}` : `txt:${c.text}`
      setClipItems(prev => [{ key, type: c.type, text: c.text, dataUrl: c.dataUrl, width: c.width, height: c.height, time: now, ts: Date.now() }, ...prev.filter(x => x.key !== key)].slice(0, 16))
    })
    const offFocus = api.onFocusSync?.((s: { mins: number; secLeft: number; running: boolean }) => {
      if (s?.mins) setFocusMins(s.mins)
      if (typeof s?.secLeft === 'number') setTimerSec(s.secLeft)
      setTimerRunning(!!s?.running)
    })
    api.getCurrentMedia?.().then((info: MediaInfo | null) => {
      if (info && info.title) setMedia(info)
    })
    return () => {
      offMedia?.()
      offVol?.()
      offNotif?.()
      offClip?.()
      offFocus?.()
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ── Focus timer countdown ──────────────────────────────────────────────
  useEffect(() => {
    if (!timerRunning) return
    const id = setInterval(() => {
      setTimerSec(s => {
        if (s <= 1) { setTimerRunning(false); return focusMins * 60 }
        return s - 1
      })
    }, 1000)
    return () => clearInterval(id)
  }, [timerRunning, focusMins])

  // ── System stats polling when Dashboard tab is open ────────────────────
  useEffect(() => {
    if (!expanded || tab !== 'dashboard') return
    let alive = true
    const poll = async () => {
      const st = await api?.getSystemStats?.()
      if (!alive || !st) return
      setCpuHist(p => [...p.slice(1), st.cpu])
      setRamHist(p => [...p.slice(1), st.ram])
      setGpuHist(p => [...p.slice(1), Math.max(0, Math.round(st.cpu * 0.4))])
    }
    poll()
    const id = setInterval(poll, 1500)
    return () => { alive = false; clearInterval(id) }
  }, [expanded, tab, api])

  // ── Weather fetch when Dashboard opens ─────────────────────────────────
  useEffect(() => {
    if (!expanded || tab !== 'dashboard') return
    api?.getWeather?.().then((txt: string | null) => {
      if (txt) setWeatherText(txt)
      else setWeatherText('Weather unavailable')
    }).catch(() => setWeatherText('Weather unavailable'))
  }, [expanded, tab, api])

  // ── Clipboard refresh when Clipboard tab opens ─────────────────────────
  useEffect(() => {
    if (!expanded || tab !== 'clipboard') return
    api?.readClipboard?.().then((c: any) => {
      if (!c) return
      const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      const key = c.type === 'image' ? `img:${c.dataUrl?.slice(0, 80)}:${c.dataUrl?.length}` : `txt:${c.text}`
      setClipItems(prev => {
        const existing = prev.find(x => x.key === key)
        if (existing) return prev
        return [{ key, type: c.type, text: c.text, dataUrl: c.dataUrl, width: c.width, height: c.height, time: now, ts: Date.now() }, ...prev].slice(0, 16)
      })
    })
  }, [expanded, tab, api])

  // ── Load file thumbnails/icons for File Shelf ──────────────────────────
  useEffect(() => {
    if (!api?.getFilePreview || shelfFiles.length === 0) return
    shelfFiles.forEach(f => {
      if (filePreviews[f.path]) return
      api.getFilePreview(f.path).then((url: string) => {
        if (url) setFilePreviews(prev => ({ ...prev, [f.path]: url }))
      }).catch(() => {})
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shelfFiles, tab])

  // ── Cleanup camera stream on tab leave / collapse ──────────────────────
  useEffect(() => {
    if ((!expanded || tab !== 'calls') && camStreamRef.current) {
      camStreamRef.current.getTracks().forEach(t => t.stop())
      camStreamRef.current = null
      setCamActive(false)
    }
  }, [expanded, tab])

  // ── Live 1-second progress tick while playing ──────────────────────────
  useEffect(() => {
    if (!media?.isPlaying) return
    const id = setInterval(() => {
      setMedia(prev => {
        if (!prev || !prev.isPlaying) return prev
        const nextPos = prev.duration > 0 ? Math.min(prev.duration, prev.position + 1) : prev.position + 1
        return { ...prev, position: nextPos }
      })
    }, 1000)
    return () => clearInterval(id)
  }, [media?.isPlaying])

  // ── Handlers ───────────────────────────────────────────────────────────
  const handleControl = useCallback((a: string) => {
    if (a === 'play' || a === 'pause') {
      controlCooldownRef.current = Date.now() + 1800
      setMedia(prev => prev ? { ...prev, isPlaying: a === 'play' } : prev)
    }
    api?.controlMedia?.(a)
  }, [api])
  const volTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const volPendingRef = useRef<number | null>(null)
  const briTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const briPendingRef = useRef<number | null>(null)

  const handleVolume = useCallback((v: number) => {
    const clamped = Math.min(100, Math.max(0, Math.round(v)))
    setVolumeVal(clamped)
    setMuted(clamped === 0)
    volPendingRef.current = clamped
    if (!volTimerRef.current) {
      api?.setVolume?.(clamped)
      volPendingRef.current = null
      volTimerRef.current = setTimeout(() => {
        volTimerRef.current = null
        if (volPendingRef.current !== null) {
          const next = volPendingRef.current
          volPendingRef.current = null
          api?.setVolume?.(next)
        }
      }, 28)
    }
  }, [api])

  const handleBrightness = useCallback((v: number) => {
    const clamped = Math.min(100, Math.max(0, Math.round(v)))
    setBrightVal(clamped)
    briPendingRef.current = clamped
    if (!briTimerRef.current) {
      api?.setBrightness?.(clamped)
      briPendingRef.current = null
      briTimerRef.current = setTimeout(() => {
        briTimerRef.current = null
        if (briPendingRef.current !== null) {
          const next = briPendingRef.current
          briPendingRef.current = null
          api?.setBrightness?.(next)
        }
      }, 28)
    }
  }, [api])

  const handleToggleWifi = useCallback(() => {
    const curEnabled = wifi.enabled ?? wifi.connected
    const next = !curEnabled
    setWifi(w => ({ ...w, enabled: next, connected: next ? w.connected : false, ssid: next ? w.ssid : '' }))
    api?.setWifiEnabled?.(next)
    setTimeout(() => { void loadControls() }, 1800)
  }, [wifi.enabled, wifi.connected, api, loadControls])

  const handleToggleBt = useCallback(() => {
    const next = !btOn
    setBtOn(next)
    api?.setBluetoothEnabled?.(next)
  }, [btOn, api])

  const handleToggleNightLight = useCallback(() => {
    const next = !nightLight
    setNightLight(next)
    api?.setNightLight?.(next)
  }, [nightLight, api])

  const handleToggleMute = useCallback(() => {
    const next = !muted
    setMuted(next)
    api?.setVolume?.(next ? 0 : (volume || 50))
  }, [muted, volume, api])

  const refreshAudioDevices = useCallback(async () => {
    try {
      const res = await api?.getAudioDevices?.()
      if (res && (Array.isArray(res.speakers) || Array.isArray(res.mics))) {
        const outs = res.speakers ?? []
        const ins  = res.mics ?? []
        setSpeakers(outs)
        setMics(ins)
        setSelectedSpeakerId(prev => (prev && outs.some((d: any) => d.id === prev)) ? prev : (outs[0]?.id ?? ''))
        setSelectedMicId(prev => (prev && ins.some((d: any) => d.id === prev)) ? prev : (ins[0]?.id ?? ''))
        return
      }
    } catch { /* fallback below */ }
    try {
      const list = await navigator.mediaDevices.enumerateDevices()
      const toInfo = (d: MediaDeviceInfo, idx: number, fallback: string) => ({
        id: d.deviceId,
        name: (d.label || `${fallback} ${idx + 1}`).replace(/^(Default|Communications)\s*-\s*/i, '').trim(),
        isDefault: d.deviceId === 'default',
        peak: 0,
        isPlaying: false
      })
      const outs = list.filter(d => d.kind === 'audiooutput').map((d, i) => toInfo(d, i, 'Speaker'))
      const ins  = list.filter(d => d.kind === 'audioinput').map((d, i) => toInfo(d, i, 'Microphone'))
      setSpeakers(outs)
      setMics(ins)
      setSelectedSpeakerId(outs[0]?.id ?? '')
      setSelectedMicId(ins[0]?.id ?? '')
    } catch { /* ignore */ }
  }, [api])

  useEffect(() => {
    if (expanded && tab === 'calls') {
      void refreshAudioDevices()
      void api?.getMicMuted?.().then((m: boolean) => setMicMuted(!!m)).catch(() => {})
    }
  }, [expanded, tab, refreshAudioDevices, api])

  useEffect(() => {
    const md = navigator.mediaDevices
    if (!md?.addEventListener) return
    const onChange = () => { void refreshAudioDevices() }
    md.addEventListener('devicechange', onChange)
    return () => md.removeEventListener('devicechange', onChange)
  }, [refreshAudioDevices])

  const toggleAudioMenu = useCallback((kind: 'speaker' | 'mic', e: React.MouseEvent<HTMLButtonElement>) => {
    if (openAudioMenu === kind) {
      setOpenAudioMenu(null)
      return
    }
    const row = e.currentTarget.closest('.audio-row') as HTMLElement | null
    if (row) {
      const r = row.getBoundingClientRect()
      setAudioMenuRect({ left: r.left, top: r.bottom + 4, width: r.width })
    }
    setOpenAudioMenu(kind)
  }, [openAudioMenu])

  const handleSelectSpeaker = useCallback((id: string) => {
    setSelectedSpeakerId(id)
    setOpenAudioMenu(null)
    api?.setDefaultAudioDevice?.(id)
    setTimeout(() => { void refreshAudioDevices() }, 250)
  }, [api, refreshAudioDevices])

  const handleSelectMic = useCallback((id: string) => {
    setSelectedMicId(id)
    setOpenAudioMenu(null)
    api?.setDefaultAudioDevice?.(id)
    setTimeout(() => {
      void refreshAudioDevices()
      void api?.getMicMuted?.().then((m: boolean) => setMicMuted(!!m)).catch(() => {})
    }, 250)
  }, [api, refreshAudioDevices])

  const handleToggleMicMute = useCallback(() => {
    const next = !micMuted
    setMicMuted(next)
    api?.setMicMuted?.(next)
  }, [micMuted, api])

  const testSpeaker = useCallback(async () => {
    setSpeakerTest(true)
    try {
      const ctx = new AudioContext()
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(523.25, ctx.currentTime)
      osc.frequency.exponentialRampToValueAtTime(659.25, ctx.currentTime + 0.25)
      gain.gain.setValueAtTime(0.18, ctx.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6)
      osc.connect(gain); gain.connect(ctx.destination)
      osc.start(); osc.stop(ctx.currentTime + 0.6)
      setTimeout(() => { ctx.close().catch(() => {}); setSpeakerTest(false) }, 900)
    } catch {
      setTimeout(() => setSpeakerTest(false), 900)
    }
  }, [])

  const testMic = useCallback(async () => {
    if (micTestCleanupRef.current) {
      micTestCleanupRef.current()
      micTestCleanupRef.current = null
      return
    }
    setMicTest(true)
    setMicLevel(0)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      void refreshAudioDevices()
      const ctx = new AudioContext()
      const src = ctx.createMediaStreamSource(stream)
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 256
      src.connect(analyser)
      const buf = new Uint8Array(analyser.frequencyBinCount)
      let rafId = 0
      let stopped = false

      const tick = () => {
        if (stopped) return
        analyser.getByteFrequencyData(buf)
        let sum = 0
        for (let i = 0; i < buf.length; i++) sum += buf[i]
        const avg = sum / buf.length
        setMicLevel(Math.min(100, Math.round((avg / 90) * 100)))
        rafId = requestAnimationFrame(tick)
      }
      rafId = requestAnimationFrame(tick)

      const stop = () => {
        if (stopped) return
        stopped = true
        cancelAnimationFrame(rafId)
        stream.getTracks().forEach(t => t.stop())
        ctx.close().catch(() => {})
        setMicTest(false)
        setMicLevel(0)
        micTestCleanupRef.current = null
      }
      micTestCleanupRef.current = stop
      setTimeout(stop, 3000)
    } catch {
      setMicTest(false)
      setMicLevel(0)
    }
  }, [selectedMicId, refreshAudioDevices])

  const toggleCamera = useCallback(async () => {
    if (camActive) {
      camStreamRef.current?.getTracks().forEach(t => t.stop())
      camStreamRef.current = null
      setCamActive(false)
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true })
      camStreamRef.current = stream
      const trackLabel = stream.getVideoTracks()[0]?.label
      if (trackLabel) setCamLabel(trackLabel)
      setCamActive(true)
      setTimeout(() => {
        if (videoRef.current) videoRef.current.srcObject = stream
      }, 50)
    } catch {
      setCamActive(false)
    }
  }, [camActive])

  const TAB_ITEMS: { id: Tab; Icon: React.FC<any>; title: string }[] = [
    { id: 'music',         Icon: Music,             title: 'Music'         },
    { id: 'web',           Icon: Globe,             title: 'Quick Links'   },
    { id: 'notifications', Icon: Bell,              title: 'Notifications' },
    { id: 'files',         Icon: Folder,            title: 'Files'         },
    { id: 'clipboard',     Icon: Clipboard,         title: 'Clipboard'     },
    { id: 'dashboard',     Icon: LayoutGrid,        title: 'Dashboard'     },
    { id: 'controls',      Icon: SlidersHorizontal, title: 'Controls'      },
    { id: 'calls',         Icon: Headphones,        title: 'Calls & Audio' },
  ]

  return (
    <div className="island-root">
      <motion.div
        className={expanded ? 'island-panel' : 'island-pill'}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onDragOver={e => {
          if (e.dataTransfer?.types?.includes('Files')) {
            e.preventDefault()
            setDragOverShelf(true)
            if (!expandedRef.current) doExpand()
            if (tab !== 'files') setTab('files')
          }
        }}
        onDragLeave={() => setDragOverShelf(false)}
        onDrop={e => {
          e.preventDefault()
          setDragOverShelf(false)
          const files = Array.from(e.dataTransfer?.files ?? [])
          const paths = files.map(f => api?.getPathForFile?.(f) || (f as any).path || '').filter(Boolean)
          if (paths.length > 0) {
            addPathsToShelf(paths)
            setTab('files')
          }
        }}
        animate={{
          width:        expanded ? EXP_W : PILL_W,
          height:       expanded ? EXP_H : PILL_H,
          borderRadius: expanded ? 28    : 999,
        }}
        transition={{ type: 'spring', stiffness: 420, damping: 30, mass: 0.75 }}
        style={{ originX: '50%', originY: 0 }}
      >
        {/* ── Dynamic Album-Art Ambient Background (small notch + music tab only) ── */}
        <AnimatePresence>
          {ambientBg && media?.albumArt && (!expanded || tab === 'music') && (
            <motion.div
              key={`amb-${media.title}`}
              className="ambient-bg"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.55, ease: 'easeOut' }}
            >
              <div
                className="ambient-layer ambient-layer-1"
                style={{ backgroundImage: `url(data:image/jpeg;base64,${media.albumArt})` }}
              />
              <div
                className="ambient-layer ambient-layer-2"
                style={{ backgroundImage: `url(data:image/jpeg;base64,${media.albumArt})` }}
              />
              <div className="ambient-scrim" />
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Collapsed pill content ── */}
        <AnimatePresence>
          {!expanded && (
            <motion.div
              key="pill-inner"
              className="pill-content"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: { delay: 0.08, duration: 0.15 } }}
              exit={{ opacity: 0, transition: { duration: 0.08 } }}
            >
              {liveNotif ? (
                <div className="pill-media" onClick={() => { setTab('notifications'); setUnreadNotif(false); doExpand() }}>
                  <div className="pill-art-placeholder" style={{ background: 'rgba(244, 114, 182, 0.2)', color: '#f472b6' }}>
                    <Bell size={12} strokeWidth={2.2} />
                  </div>
                  <div className="pill-track-wrap">
                    <span className="pill-track">{liveNotif.title}</span>
                    {liveNotif.body && <span className="pill-artist">{liveNotif.body}</span>}
                  </div>
                </div>
              ) : media ? (
                <div className="pill-media">
                  {media.albumArt
                    ? <img className="pill-art" src={`data:image/jpeg;base64,${media.albumArt}`} alt="art" />
                    : <div className="pill-art-placeholder"><Music size={12} strokeWidth={2} /></div>
                  }
                  <div className="pill-track-wrap">
                    <span className="pill-track">{media.title}</span>
                    {media.artist && <span className="pill-artist">{media.artist}</span>}
                  </div>
                  <div className="pill-eq">
                    {[1,2,3,4,5,6].map(i => (
                      <div key={i}
                        className={`pill-bar${media.isPlaying ? ' playing' : ''}`}
                        style={{
                          animationDelay: `${i * 0.08}s`,
                          animationDuration: `${0.45 + (i % 3) * 0.14}s`,
                          ...(media.isPlaying ? { background: accent } : {})
                        }}
                      />
                    ))}
                  </div>
                </div>
              ) : (
                <div className="pill-idle">
                  <div className="pill-dot" />
                  <span className="pill-label">LiquidNotch</span>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Expanded panel content ── */}
        <AnimatePresence>
          {expanded && (
            <motion.div
              key="panel-inner"
              className="panel-inner"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: { delay: 0.08, duration: 0.16 } }}
              exit={{ opacity: 0, transition: { duration: 0.08 } }}
            >
              {/* Centered top icon tab bar */}
              <div className="panel-tabbar">
                <div className="tabbar-spacer" />
                <div className="tabbar-center">
                  {TAB_ITEMS.map(({ id, Icon, title }) => {
                    const active = tab === id
                    return (
                      <button key={id}
                        className={`tabbar-btn${active ? ' tabbar-active' : ''}`}
                        onClick={() => { setTab(id); if (id === 'notifications') setUnreadNotif(false) }}
                        title={title}
                      >
                        <Icon size={15} strokeWidth={active ? 2.2 : 1.75} />
                        {id === 'notifications' && unreadNotif && !active && (
                          <span className="tabbar-dot" style={{ background: '#f472b6', top: 3, right: 4, bottom: 'auto' }} />
                        )}
                        {active && <span className="tabbar-dot" style={{ background: accent }} />}
                      </button>
                    )
                  })}
                  <div className="tabbar-sep" />
                  <button className="tabbar-btn" title="Settings" onClick={() => api?.openSettings?.()}>
                    <Settings size={15} strokeWidth={1.75} />
                  </button>
                </div>
                <div className="tabbar-right">
                  {tab === 'music' && (
                    <button
                      className={`palette-btn${ambientBg ? ' active' : ''}`}
                      style={ambientBg ? {
                        background: `color-mix(in srgb, ${accent} 22%, transparent)`,
                        borderColor: `color-mix(in srgb, ${accent} 55%, transparent)`,
                        color: accent
                      } : undefined}
                      title="Album art ambient background"
                      onClick={() => {
                        setAmbientBg(prev => {
                          const next = !prev
                          localStorage.setItem('ln_ambient_bg', next ? '1' : '0')
                          return next
                        })
                      }}
                    >
                      <Palette size={14} strokeWidth={1.75} />
                    </button>
                  )}
                </div>
              </div>

              {/* Panel body */}
              <div className="panel-body">
                <AnimatePresence mode="wait">

                  {/* ── 1. MUSIC TAB ── */}
                  {tab === 'music' && (
                    <motion.div key="music" className="music-tab"
                      initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.12 }}
                    >
                      {media ? (
                        <>
                          <div className="music-row">
                            <div className="album-art-wrap">
                              {media.albumArt
                                ? <img src={`data:image/jpeg;base64,${media.albumArt}`} alt="art" className="album-art-img" />
                                : <div className="album-placeholder"><Music size={28} strokeWidth={1.5} /></div>
                              }
                              <div className="album-note-badge" style={{ background: accent }}>
                                <Music size={12} strokeWidth={2.2} color="#121216" />
                              </div>
                            </div>
                            <div className="music-info">
                              <div className="track-title">{media.title}</div>
                              <div className="track-artist">{media.artist || 'Unknown Artist'}</div>
                            </div>
                            <div className="music-ctrl-col">
                              <button className="ctrl-icon-btn" onClick={() => handleControl('prev')} title="Previous">
                                <SkipBack size={18} strokeWidth={2} fill="currentColor" />
                              </button>
                              <button className="ctrl-icon-btn ctrl-play-icon"
                                onClick={() => handleControl(media.isPlaying ? 'pause' : 'play')} title={media.isPlaying ? 'Pause' : 'Play'}>
                                {media.isPlaying
                                  ? <Pause size={24} strokeWidth={2} fill="currentColor" />
                                  : <Play  size={24} strokeWidth={2} fill="currentColor" />}
                              </button>
                              <button className="ctrl-icon-btn" onClick={() => handleControl('next')} title="Next">
                                <SkipForward size={18} strokeWidth={2} fill="currentColor" />
                              </button>
                            </div>
                          </div>

                          {/* Wavy progress bar */}
                          <WavyProgress
                            progress={media.duration > 0 ? Math.min(1, media.position / media.duration) : Math.min(0.95, media.position / 210)}
                            playing={media.isPlaying}
                            accent={accent}
                            leftText={media.position > 0 ? fmtTime(media.position) : '0:00'}
                            rightText={media.duration > 0 ? `-${fmtTime(Math.max(0, media.duration - media.position))}` : '-0:00'}
                          />
                        </>
                      ) : (
                        <div className="no-media">
                          <div className="no-media-icon"><Music size={24} strokeWidth={1.5} /></div>
                          <span>No media playing</span>
                          <span className="no-media-sub">Start playing music to see it here</span>
                        </div>
                      )}
                    </motion.div>
                  )}

                  {/* ── 2. DASHBOARD TAB (Image 4) ── */}
                  {tab === 'dashboard' && (
                    <motion.div key="dashboard" className="dash-tab"
                      initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.12 }}
                    >
                      <CalendarCard />
                      <FocusTimerCard
                        mins={focusMins}
                        secLeft={timerSec}
                        running={timerRunning}
                        onToggle={() => {
                          doCollapse()
                          api?.openFocus?.(focusMins, timerSec > 0 ? timerSec : focusMins * 60)
                        }}
                        onDelta={(d) => {
                          const next = Math.max(5, Math.min(90, focusMins + d))
                          setFocusMins(next)
                          if (!timerRunning) setTimerSec(next * 60)
                        }}
                      />
                      <div className="dash-card weather-card">
                        <CloudSun size={24} strokeWidth={1.6} className="weather-icon" />
                        <div className="weather-text">
                          <span className="weather-title">Weather</span>
                          <span className="weather-sub">{weatherText}</span>
                        </div>
                      </div>
                      <SystemMonitorCard cpu={cpuHist} gpu={gpuHist} ram={ramHist} />

                      {/* Center floating Bell button */}
                      <button className="dash-center-bell" onClick={() => setTab('notifications')} title="Notifications">
                        <Bell size={16} strokeWidth={1.8} />
                      </button>
                    </motion.div>
                  )}

                  {/* ── 3. CONTROLS TAB (Image 3) ── */}
                  {tab === 'controls' && (
                    <motion.div key="controls" className="controls-tab"
                      initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.12 }}
                    >
                      <div className="controls-top">
                        <div className="sliders-col">
                          <VertSlider icon={<Sun size={18} strokeWidth={2} />} value={brightness} onChange={handleBrightness} />
                          <VertSlider icon={muted ? <VolumeX size={18} strokeWidth={2} /> : <Volume2 size={18} strokeWidth={2} />}
                            value={muted ? 0 : volume} onChange={handleVolume} />
                        </div>

                        <div className="tiles-grid">
                          <ControlTile
                            icon={<Wifi size={14} strokeWidth={2.2} />}
                            label="Wi-Fi"
                            sub={wifi.connected ? (wifi.ssid || 'Connected') : ((wifi.enabled ?? wifi.connected) ? 'On' : 'Off')}
                            active={wifi.enabled ?? wifi.connected}
                            circleColor="#2563eb" tileBg="rgba(37, 99, 235, 0.22)"
                            onToggle={handleToggleWifi}
                          />
                          <ControlTile
                            icon={<Bluetooth size={15} strokeWidth={2} />}
                            label="Bluetooth" sub={btOn ? 'On' : 'Off'}
                            active={btOn} circleColor="#3b82f6" tileBg="rgba(59, 130, 246, 0.2)"
                            onToggle={handleToggleBt}
                          />
                          <ControlTile
                            icon={<Moon size={15} strokeWidth={2} />}
                            label="Night light" sub={nightLight ? 'On' : 'Off'}
                            active={nightLight} circleColor="#f59e0b" tileBg="rgba(245, 158, 11, 0.18)"
                            onToggle={handleToggleNightLight}
                          />
                          <ControlTile
                            icon={<BellOff size={14} strokeWidth={2.2} />}
                            label="Focus" sub={focusOn ? 'On' : 'Off'}
                            active={focusOn} circleColor="#a855f7" tileBg="rgba(147, 51, 234, 0.24)"
                            onToggle={() => setFocusOn(f => !f)}
                          />
                          <ControlTile
                            icon={muted ? <VolumeX size={15} strokeWidth={2} /> : <Volume2 size={15} strokeWidth={2} />}
                            label="Mute" sub={muted ? 'Muted' : 'Sound on'}
                            active={muted} circleColor="#a78bfa" tileBg="rgba(167, 139, 250, 0.2)"
                            onToggle={handleToggleMute}
                          />
                          <ControlTile
                            icon={battery.isCharging ? <BatteryCharging size={15} strokeWidth={2} /> : <Battery size={15} strokeWidth={2} />}
                            label={`${battery.percentage}%`}
                            sub={battery.isCharging ? 'Charging' : 'On battery'}
                            active={false} iconColor="#22c55e"
                          />
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {/* ── 4. CALLS & AUDIO TAB (Image 2) ── */}
                  {tab === 'calls' && (
                    <motion.div key="calls" className="calls-tab"
                      initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.12 }}
                    >
                      <div className="calls-left">
                        <button className={`mic-big-btn${micMuted ? ' muted' : ''}`} onClick={handleToggleMicMute}>
                          {micMuted ? <MicOff size={26} strokeWidth={1.8} /> : <Mic size={26} strokeWidth={1.8} />}
                        </button>
                        <span className="mic-status">{micMuted ? 'Mic muted' : 'Mic on'}</span>
                        <span className="mic-hint">Click to {micMuted ? 'unmute' : 'mute'}</span>
                      </div>

                      <div className="calls-right">
                        <div className="calls-header">
                          <span className="calls-title">Ready for calls</span>
                          <span className="calls-sub">Test your mic and speaker before you join.</span>
                        </div>

                        <div className="audio-picker">
                          {(() => {
                            const activeSpk = speakers.find(d => d.id === selectedSpeakerId) || speakers[0]
                            const spkLive = speakerTest || !!media?.isPlaying || !!activeSpk?.isPlaying
                            return (
                              <div className={`audio-row${spkLive ? ' testing' : ''}`}>
                                {spkLive && <div className={`speaker-level-fill${speakerTest ? '' : ' beating'}`} />}
                                <button
                                  type="button"
                                  className="audio-select-btn"
                                  onClick={(e) => toggleAudioMenu('speaker', e)}
                                >
                                  <Headphones size={15} strokeWidth={1.8} className="audio-ico" />
                                  <span className="audio-name">
                                    {activeSpk?.name || 'Default Speaker'}
                                  </span>
                                  {spkLive && (
                                    <span className="beat-bars" aria-hidden="true">
                                      <i /><i /><i /><i />
                                    </span>
                                  )}
                                  <ChevronDown size={13} strokeWidth={2} className={`audio-chev${openAudioMenu === 'speaker' ? ' open' : ''}`} />
                                </button>
                                <button className="audio-test-btn" onClick={testSpeaker}>
                                  {speakerTest ? 'Playing' : 'Test'}
                                </button>
                              </div>
                            )
                          })()}
                        </div>

                        <div className="audio-picker">
                          <div className={`audio-row${micTest ? ' testing' : ''}`}>
                            {micTest && <div className="mic-level-fill" style={{ width: `${micLevel}%` }} />}
                            <button
                              type="button"
                              className="audio-select-btn"
                              onClick={(e) => toggleAudioMenu('mic', e)}
                            >
                              <Mic size={15} strokeWidth={1.8} className="audio-ico" />
                              <span className="audio-name">
                                {mics.find(d => d.id === selectedMicId)?.name || mics[0]?.name || 'Default Microphone'}
                              </span>
                              <ChevronDown size={13} strokeWidth={2} className={`audio-chev${openAudioMenu === 'mic' ? ' open' : ''}`} />
                            </button>
                            <button className="audio-test-btn" onClick={testMic}>
                              {micTest ? 'Stop' : 'Test'}
                            </button>
                          </div>
                        </div>

                        <div className="cam-row">
                          <button className="cam-check-btn" onClick={toggleCamera}>
                            <Camera size={15} strokeWidth={1.8} />
                            <span>Check camera</span>
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {/* ── 5. NOTIFICATIONS TAB ── */}
                  {tab === 'notifications' && (
                    <motion.div key="notifications" className="simple-tab"
                      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    >
                      <div className="simple-header">
                        <span>Notifications</span>
                        {notifs.length > 0 && (
                          <button className="simple-clear" onClick={() => setNotifs([])}><Trash2 size={13} /> Clear</button>
                        )}
                      </div>
                      {notifs.length === 0 ? (
                        <div className="simple-empty"><Bell size={20} /><span>No new notifications</span></div>
                      ) : (
                        <div className="simple-list">
                          {notifs.map((n, i) => (
                            <div key={i} className="notif-item">
                              <div className="notif-top">
                                <span className="notif-title">{n.title}</span>
                                <span className="notif-time">{n.app ? `${n.app} · ` : ''}{n.time}</span>
                              </div>
                              {n.body && <span className="notif-body">{n.body}</span>}
                            </div>
                          ))}
                        </div>
                      )}
                    </motion.div>
                  )}

                  {/* ── 6. CLIPBOARD TAB ── */}
                  {tab === 'clipboard' && (() => {
                    const filteredClips = clipItems.filter(c =>
                      clipFilter === 'all' ? true : clipFilter === 'images' ? c.type === 'image' : c.type === 'text'
                    )
                    const fmtClipAge = (ts: number) => {
                      const sec = Math.max(0, Math.floor((Date.now() - ts) / 1000))
                      if (sec < 60) return '• Now'
                      const mins = Math.floor(sec / 60)
                      if (mins < 60) return `${mins}m`
                      return `${Math.floor(mins / 60)}h`
                    }
                    return (
                      <motion.div key="clipboard" className="clip-tab"
                        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                      >
                        <div className="clip-topbar">
                          <div className="clip-filters">
                            {([
                              { id: 'all', label: 'All' },
                              { id: 'images', label: 'Images' },
                              { id: 'snippets', label: 'Snippets' },
                            ] as const).map(f => (
                              <button
                                key={f.id}
                                type="button"
                                className={`clip-filter-pill${clipFilter === f.id ? ' active' : ''}`}
                                onClick={() => setClipFilter(f.id)}
                              >
                                {f.label}
                              </button>
                            ))}
                          </div>
                          <div className="clip-top-actions">
                            {clipItems.length > 0 && (
                              <button
                                type="button"
                                className="clip-icon-btn"
                                onClick={() => setClipItems([])}
                                title="Clear clipboard history"
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                            <button
                              type="button"
                              className="clip-icon-btn"
                              onClick={() => setClipView(v => v === 'grid' ? 'list' : 'grid')}
                              title={clipView === 'grid' ? 'Switch to list view' : 'Switch to card view'}
                            >
                              {clipView === 'grid' ? <LayoutGrid size={14} /> : <List size={14} />}
                            </button>
                          </div>
                        </div>

                        {filteredClips.length === 0 ? (
                          <div className="simple-empty">
                            <Clipboard size={20} />
                            <span>{clipItems.length === 0 ? 'Clipboard is empty' : `No ${clipFilter} in clipboard`}</span>
                          </div>
                        ) : clipView === 'grid' ? (
                          <div
                            className="clip-cards-row"
                            onWheel={(e) => {
                              if (e.deltaY !== 0) {
                                e.currentTarget.scrollLeft += e.deltaY
                              }
                            }}
                          >
                            {filteredClips.map((c, idx) => {
                              const isHighlighted = copiedClipKey === c.key || (copiedClipKey === null && idx === 0)
                              const age = fmtClipAge(c.ts)
                              return (
                                <button
                                  key={c.key}
                                  type="button"
                                  className={`clip-card${isHighlighted ? ' active' : ''}`}
                                  onClick={() => {
                                    api?.writeClipboard?.(c.type === 'image' ? { type: 'image', dataUrl: c.dataUrl } : c.text)
                                    setCopiedClipKey(c.key)
                                    setTimeout(() => setCopiedClipKey(p => p === c.key ? null : p), 1400)
                                  }}
                                  title="Click to copy to clipboard"
                                >
                                  <div className={`clip-card-head ${c.type === 'image' ? 'img' : 'txt'}`}>
                                    <span className="clip-card-type">
                                      {c.type === 'image' ? <ImageIcon size={12} strokeWidth={2.2} /> : <FileText size={12} strokeWidth={2.2} />}
                                      <span>{c.type === 'image' ? 'Image' : 'Snippet'}</span>
                                    </span>
                                    <span className={`clip-card-age${age === '• Now' ? ' now' : ''}`}>
                                      {copiedClipKey === c.key ? 'Copied' : age}
                                    </span>
                                  </div>

                                  {c.type === 'image' && c.dataUrl ? (
                                    <div className="clip-card-img-wrap">
                                      <img src={c.dataUrl} alt="" className="clip-card-img" draggable={false} />
                                    </div>
                                  ) : (
                                    <div className="clip-card-txt-wrap">
                                      <span className="clip-card-txt">{c.text}</span>
                                    </div>
                                  )}

                                  <div className="clip-card-foot">
                                    <span>
                                      {c.type === 'image'
                                        ? (c.width && c.height ? `${c.width} × ${c.height}` : 'Screenshot')
                                        : `${c.text?.length ?? 0} chars`}
                                    </span>
                                  </div>
                                </button>
                              )
                            })}
                          </div>
                        ) : (
                          <div className="simple-list">
                            {filteredClips.map((c) => (
                              <div key={c.key}
                                className={`simple-item clickable${c.type === 'image' ? ' clip-img-row' : ''}`}
                                onClick={() => {
                                  api?.writeClipboard?.(c.type === 'image' ? { type: 'image', dataUrl: c.dataUrl } : c.text)
                                  setCopiedClipKey(c.key)
                                  setTimeout(() => setCopiedClipKey(p => p === c.key ? null : p), 1200)
                                }}
                                title="Click to copy to clipboard"
                              >
                                {c.type === 'image' && c.dataUrl ? (
                                  <>
                                    <img src={c.dataUrl} alt="" className="clip-thumb" />
                                    <div className="clip-img-meta">
                                      <span className="si-title">Screenshot / Image</span>
                                      <span className="si-sub">{c.width && c.height ? `${c.width}×${c.height} · ` : ''}{c.time}</span>
                                    </div>
                                  </>
                                ) : (
                                  <span className="si-title">{c.text}</span>
                                )}
                                <Copy size={13} style={copiedClipKey === c.key ? { color: '#34d399' } : undefined} />
                              </div>
                            ))}
                          </div>
                        )}
                      </motion.div>
                    )
                  })()}

                  {/* ── 7. OTHER UTILITY TABS (Web, Files) ── */}
                  {(tab === 'web' || tab === 'files') && (
                    <motion.div key={tab} className="simple-tab"
                      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    >
                      {tab === 'web' && (
                        addingLink ? (
                          <form className="quick-form" onSubmit={e => {
                            e.preventDefault()
                            const name = newLinkName.trim()
                            let url = newLinkUrl.trim()
                            if (!name || !url) return
                            if (!/^https?:\/\//i.test(url)) url = `https://${url}`
                            const next = [...quickLinks, { name, url }]
                            setQuickLinks(next)
                            localStorage.setItem('ln_quick_links', JSON.stringify(next))
                            setNewLinkName(''); setNewLinkUrl(''); setAddingLink(false)
                          }}>
                            <div className="quick-form-head">
                              <span>Add Quick Link</span>
                              <button type="button" className="quick-cancel-btn" onClick={() => setAddingLink(false)}>Cancel</button>
                            </div>
                            <input className="quick-input" placeholder="Name (e.g. Reddit)"
                              value={newLinkName} onChange={e => setNewLinkName(e.target.value)} autoFocus />
                            <input className="quick-input" placeholder="URL (e.g. reddit.com)"
                              value={newLinkUrl} onChange={e => setNewLinkUrl(e.target.value)} />
                            <button type="submit" className="quick-save-btn">Save link</button>
                          </form>
                        ) : (
                          <div className="quick-pill-grid">
                            <button className="quick-pill-add" onClick={() => setAddingLink(true)} title="Add link">
                              <Plus size={20} strokeWidth={1.8} />
                              <span>Add link</span>
                            </button>

                            {quickLinks.map((l, idx) => {
                              let host = ''
                              try { host = new URL(l.url).hostname.replace(/^www\./, '') } catch { host = l.url }
                              const fav = host ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64` : ''
                              return (
                                <div key={`${l.name}-${idx}`} className="quick-pill-card"
                                  onClick={() => api?.openExternal?.(l.url)}>
                                  <div className="quick-pill-fav">
                                    {fav
                                      ? <img src={fav} alt="" className="quick-fav-img" onError={e => { (e.currentTarget as HTMLImageElement).style.display = 'none' }} />
                                      : <Globe size={15} />}
                                  </div>
                                  <div className="quick-pill-txt">
                                    <span className="quick-pill-name">{l.name}</span>
                                    <span className="quick-pill-host">{host}</span>
                                  </div>
                                  <button className="quick-pill-del" title="Remove" onClick={e => {
                                    e.stopPropagation()
                                    const next = quickLinks.filter((_, i) => i !== idx)
                                    setQuickLinks(next)
                                    localStorage.setItem('ln_quick_links', JSON.stringify(next))
                                  }}>
                                    <Trash2 size={12} />
                                  </button>
                                  <span className="quick-pill-dot" />
                                </div>
                              )
                            })}
                          </div>
                        )
                      )}
                      {tab === 'files' && (
                        <div className={`shelf-wrap${dragOverShelf ? ' drag-over' : ''}`}>
                          <div className="simple-header">
                            <span>File Shelf</span>
                            <div className="shelf-actions">
                              {shelfFiles.length > 0 && (
                                <button className="simple-clear" onClick={() => {
                                  setShelfFiles([])
                                  localStorage.removeItem('ln_file_shelf')
                                }}>
                                  <Trash2 size={12} /> Clear
                                </button>
                              )}
                              <button className="quick-add-btn" onClick={async () => {
                                const picked: string[] = (await api?.pickFiles?.()) ?? []
                                addPathsToShelf(picked)
                              }}>
                                <Plus size={12} /> Add file
                              </button>
                            </div>
                          </div>

                          {shelfFiles.length === 0 ? (
                            <div className="shelf-dropzone" onClick={async () => {
                              const picked: string[] = (await api?.pickFiles?.()) ?? []
                              addPathsToShelf(picked)
                            }}>
                              <Upload size={20} strokeWidth={1.7} />
                              <span>Drop files here for quick shelf</span>
                              <span className="shelf-hint">or click to browse</span>
                            </div>
                          ) : (
                            <div
                              className="shelf-cards-row"
                              onWheel={e => {
                                if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                                  e.currentTarget.scrollLeft += e.deltaY
                                }
                              }}
                            >
                              {shelfFiles.map((f, idx) => {
                                const preview = filePreviews[f.path]
                                const isImg = /\.(png|jpe?g|webp|gif|bmp|ico|jfif)$/i.test(f.name)
                                const ext = f.name.includes('.') ? f.name.split('.').pop()?.toUpperCase() : ''
                                return (
                                  <div key={f.path} className="shelf-card"
                                    draggable
                                    onDragStart={e => {
                                      e.preventDefault()
                                      api?.startFileDrag?.(f.path)
                                    }}
                                    onClick={() => api?.openFile?.(f.path)}
                                    title={`${f.name}\nClick to open · Drag out to send`}
                                  >
                                    <div className="shelf-card-actions">
                                      <button
                                        className={`shelf-act${copiedFile === f.path ? ' copied' : ''}`}
                                        title="Copy file"
                                        onClick={e => {
                                          e.stopPropagation()
                                          api?.copyFile?.(f.path)
                                          setCopiedFile(f.path)
                                          setTimeout(() => setCopiedFile(p => p === f.path ? null : p), 1400)
                                        }}
                                      >
                                        <Copy size={11} />
                                      </button>
                                      <button className="shelf-act" title="Show in Explorer" onClick={e => {
                                        e.stopPropagation()
                                        api?.revealFile?.(f.path)
                                      }}>
                                        <FolderOpen size={11} />
                                      </button>
                                      <button className="shelf-act del" title="Remove" onClick={e => {
                                        e.stopPropagation()
                                        const next = shelfFiles.filter((_, i) => i !== idx)
                                        setShelfFiles(next)
                                        localStorage.setItem('ln_file_shelf', JSON.stringify(next))
                                      }}>
                                        <Trash2 size={11} />
                                      </button>
                                    </div>

                                    <div className="shelf-card-preview">
                                      {preview ? (
                                        <img src={preview} alt="" className={isImg ? 'shelf-thumb-img' : 'shelf-thumb-ico'} />
                                      ) : (
                                        <FileText size={26} className="shelf-ico" />
                                      )}
                                      {!isImg && ext && <span className="shelf-ext">{ext}</span>}
                                    </div>
                                    <span className="shelf-card-name">{f.name}</span>
                                  </div>
                                )
                              })}
                            </div>
                          )}
                        </div>
                      )}
                    </motion.div>
                  )}

                </AnimatePresence>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <AnimatePresence>
          {expanded && camActive && (
            <motion.div
              className="cam-card"
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              transition={{ duration: 0.16 }}
            >
              <video ref={videoRef} autoPlay muted playsInline className="cam-card-video" />
              <div className="cam-card-bar">
                <div className="cam-card-pill">
                  <span className="cam-live-dot" />
                  <span className="cam-card-title">{camLabel}</span>
                </div>
                <button className="cam-card-close" onClick={toggleCamera} title="Stop camera">
                  <X size={14} strokeWidth={2.2} />
                  <span>Close</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
      {expanded && openAudioMenu && audioMenuRect && (
        <div
          className="audio-menu audio-menu-float"
          style={{ left: audioMenuRect.left, top: audioMenuRect.top, width: audioMenuRect.width }}
        >
          {openAudioMenu === 'speaker'
            ? (speakers.length ? speakers : [{ id: '', name: 'Default Speaker', isDefault: true, peak: 0, isPlaying: false }]).map((d, idx) => {
                const active = d.id === selectedSpeakerId
                return (
                  <button
                    key={d.id || idx}
                    type="button"
                    className={`audio-menu-item${active ? ' active' : ''}`}
                    onClick={() => handleSelectSpeaker(d.id)}
                  >
                    <span className="audio-menu-lbl">{d.name}</span>
                    {d.isPlaying && <span className="audio-menu-playing">Playing</span>}
                    {active && <Check size={12} strokeWidth={2.5} />}
                  </button>
                )
              })
            : (mics.length ? mics : [{ id: '', name: 'Default Microphone', isDefault: true, peak: 0, isPlaying: false }]).map((d, idx) => {
                const active = d.id === selectedMicId
                return (
                  <button
                    key={d.id || idx}
                    type="button"
                    className={`audio-menu-item${active ? ' active' : ''}`}
                    onClick={() => handleSelectMic(d.id)}
                  >
                    <span className="audio-menu-lbl">{d.name}</span>
                    {active && <Check size={12} strokeWidth={2.5} />}
                  </button>
                )
              })}
        </div>
      )}
    </div>
  )
}

// ── Sub-components ──────────────────────────────────────────────────────────

function fmtTime(s: number): string {
  const m = Math.floor(s / 60)
  return `${m}:${Math.floor(s % 60).toString().padStart(2, '0')}`
}

function extractArtColor(base64: string): Promise<string | null> {
  return new Promise(resolve => {
    const img = new Image()
    img.onload = () => {
      try {
        const c = document.createElement('canvas')
        c.width = 16; c.height = 16
        const ctx = c.getContext('2d')
        if (!ctx) { resolve(null); return }
        ctx.drawImage(img, 0, 0, 16, 16)
        const data = ctx.getImageData(0, 0, 16, 16).data
        let bestScore = -1
        let bestR = 216, bestG = 180, bestB = 254
        let sumR = 0, sumG = 0, sumB = 0, count = 0

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i], g = data[i + 1], b = data[i + 2]
          const max = Math.max(r, g, b), min = Math.min(r, g, b)
          const l = (max + min) / 510
          if (l < 0.12 || l > 0.92) continue
          sumR += r; sumG += g; sumB += b; count++
          const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1)) / 255
          const score = sat * 2.2 + (1 - Math.abs(l - 0.58))
          if (score > bestScore) {
            bestScore = score
            bestR = r; bestG = g; bestB = b
          }
        }
        if (bestScore < 0 && count > 0) {
          bestR = Math.round(sumR / count)
          bestG = Math.round(sumG / count)
          bestB = Math.round(sumB / count)
        }
        // Ensure bright enough for dark notch + legible dark note icon on badge
        const lum = (0.299 * bestR + 0.587 * bestG + 0.114 * bestB) / 255
        if (lum < 0.45) {
          const boost = 0.52 / Math.max(0.12, lum)
          bestR = Math.min(245, Math.round(bestR * boost))
          bestG = Math.min(245, Math.round(bestG * boost))
          bestB = Math.min(245, Math.round(bestB * boost))
        }
        resolve(`rgb(${bestR}, ${bestG}, ${bestB})`)
      } catch { resolve(null) }
    }
    img.onerror = () => resolve(null)
    img.src = `data:image/jpeg;base64,${base64}`
  })
}

const WavyProgress: React.FC<{ progress: number; playing: boolean; accent: string; leftText: string; rightText: string }> = ({
  progress, playing, accent, leftText, rightText
}) => {
  const pct = Math.max(0, Math.min(99, progress * 100))
  // Exact 20px period across 520px (26 cycles) so CSS translateX(-20px) loops seamlessly
  const period = 20
  const waveW = 520
  const pts: string[] = []
  for (let x = 0; x <= waveW; x += 2) {
    const y = 6 + Math.sin((x / period) * Math.PI * 2) * 2.4
    pts.push(`${x === 0 ? 'M' : 'L'}${x},${y.toFixed(1)}`)
  }
  const wavePath = pts.join(' ')
  return (
    <div className="wavy-wrap">
      <div className="wavy-bar">
        <div className="wavy-played" style={{ width: `${pct}%` }}>
          <svg viewBox={`0 0 ${waveW} 12`} preserveAspectRatio="none" className={`wavy-svg${playing ? ' playing' : ''}`}>
            <path d={wavePath} fill="none" stroke={accent} strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>
        <div className="wavy-thumb" />
        <div className="wavy-rest" />
      </div>
      <div className="wavy-times">
        <span>{leftText}</span>
        <span>{rightText}</span>
      </div>
    </div>
  )
}

const CalendarCard: React.FC = () => {
  const now = new Date()
  const dayNum = now.getDate()
  const dayNames = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']
  const monthNames = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
  const startOfYear = new Date(now.getFullYear(), 0, 1)
  const weekNum = Math.ceil(((now.getTime() - startOfYear.getTime()) / 86400000 + startOfYear.getDay() + 1) / 7)

  const dow = now.getDay()
  const weekStart = new Date(now)
  weekStart.setDate(now.getDate() - dow)
  const letters = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
  const days = letters.map((l, i) => {
    const d = new Date(weekStart)
    d.setDate(weekStart.getDate() + i)
    return { letter: l, num: d.getDate(), today: i === dow }
  })

  return (
    <div className="dash-card cal-card">
      <div className="cal-top">
        <div className="cal-date-left">
          <span className="cal-big-day">{dayNum}</span>
          <div className="cal-meta">
            <span className="cal-dow">{dayNames[dow]}</span>
            <span className="cal-mon">{monthNames[now.getMonth()]}</span>
          </div>
        </div>
        <span className="cal-week">Week {weekNum}</span>
      </div>
      <div className="cal-strip">
        {days.map((d, i) => (
          <div key={i} className={`cal-col${d.today ? ' today' : ''}`}>
            <span className="cal-l">{d.letter}</span>
            <span className="cal-n">{d.num}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

const FocusTimerCard: React.FC<{
  mins: number; secLeft: number; running: boolean; onToggle: () => void; onDelta: (d: number) => void
}> = ({ mins, secLeft, running, onToggle, onDelta }) => {
  const total = mins * 60
  const frac = total > 0 ? secLeft / total : 1
  const r = 24; const c = 2 * Math.PI * r
  return (
    <div className="dash-card focus-card">
      <div className="focus-ring-wrap">
        <svg width="58" height="58" viewBox="0 0 58 58">
          <circle cx="29" cy="29" r={r} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="4" />
          <circle cx="29" cy="29" r={r} fill="none" stroke="#f472b6" strokeWidth="4"
            strokeDasharray={c} strokeDashoffset={c * (1 - frac)}
            strokeLinecap="round" transform="rotate(-90 29 29)" />
        </svg>
        <span className="focus-time">{fmtTime(secLeft)}</span>
      </div>
      <div className="focus-right">
        <span className="focus-title">Focus timer</span>
        <span className="focus-sub">{mins} + 5 min</span>
        <div className="focus-btns">
          <button className="focus-play" onClick={onToggle}>
            {running ? <Pause size={13} fill="currentColor" /> : <Play size={13} fill="currentColor" />}
          </button>
          <button className="focus-step" onClick={() => onDelta(-5)}><Minus size={12} /></button>
          <button className="focus-step" onClick={() => onDelta(5)}><Plus size={12} /></button>
        </div>
      </div>
    </div>
  )
}

const SparkLine: React.FC<{ data: number[]; color: string }> = ({ data, color }) => {
  const w = 78; const h = 14
  const pts = data.map((v, i) => {
    const x = (i / Math.max(1, data.length - 1)) * (w - 4) + 2
    const y = h - 2 - (Math.min(100, Math.max(0, v)) / 100) * (h - 4)
    return `${x.toFixed(1)},${y.toFixed(1)}`
  })
  const last = pts[pts.length - 1].split(',')
  return (
    <svg width={w} height={h} className="spark-svg">
      <polyline points={pts.join(' ')} fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={last[0]} cy={last[1]} r="2.2" fill={color} />
    </svg>
  )
}

const SystemMonitorCard: React.FC<{ cpu: number[]; gpu: number[]; ram: number[] }> = ({ cpu, gpu, ram }) => (
  <div className="dash-card sys-card">
    <div className="sys-row">
      <span className="sys-lbl">CPU</span>
      <SparkLine data={cpu} color="#f472b6" />
      <span className="sys-val">{cpu[cpu.length - 1]}%</span>
    </div>
    <div className="sys-row">
      <span className="sys-lbl">GPU</span>
      <SparkLine data={gpu} color="#a855f7" />
      <span className="sys-val">{gpu[gpu.length - 1]}%</span>
    </div>
    <div className="sys-row">
      <span className="sys-lbl">RAM</span>
      <SparkLine data={ram} color="#f59e0b" />
      <span className="sys-val">{ram[ram.length - 1]}%</span>
    </div>
    <div className="sys-net">
      <span><ArrowDown size={11} /> 2 KB/s</span>
      <span><ArrowUp size={11} /> 225 B/s</span>
    </div>
  </div>
)

const ControlTile: React.FC<{
  icon: React.ReactNode; label: string; sub: string
  active: boolean; circleColor?: string; tileBg?: string; iconColor?: string; onToggle?: () => void
}> = ({ icon, label, sub, active, circleColor = '#3b82f6', tileBg, iconColor, onToggle }) => (
  <button className={`ctrl-tile${active ? ' active' : ''}`} onClick={onToggle}
    style={active && tileBg ? { background: tileBg, borderColor: 'rgba(255,255,255,0.08)' } : {}}>
    <div className="ctrl-tile-ico"
      style={active ? { background: circleColor, color: '#fff' } : (iconColor ? { color: iconColor } : {})}>
      {icon}
    </div>
    <div className="ctrl-tile-txt">
      <span className="ctrl-tile-lbl">{label}</span>
      <span className="ctrl-tile-sub">{sub}</span>
    </div>
  </button>
)

const VertSlider: React.FC<{ icon: React.ReactNode; value: number; onChange: (v: number) => void }> = ({
  icon, value, onChange
}) => {
  const trackRef = useRef<HTMLDivElement | null>(null)
  const draggingRef = useRef(false)

  const updateFromClientY = (clientY: number) => {
    const el = trackRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    if (rect.height <= 0) return
    const ratio = 1 - (clientY - rect.top) / rect.height
    const pct = Math.min(100, Math.max(0, Math.round(ratio * 100)))
    onChange(pct)
  }

  return (
    <div
      ref={trackRef}
      className="vslider"
      onPointerDown={e => {
        draggingRef.current = true
        e.currentTarget.setPointerCapture(e.pointerId)
        updateFromClientY(e.clientY)
      }}
      onPointerMove={e => {
        if (!draggingRef.current) return
        updateFromClientY(e.clientY)
      }}
      onPointerUp={e => {
        if (!draggingRef.current) return
        draggingRef.current = false
        try { e.currentTarget.releasePointerCapture(e.pointerId) } catch { }
      }}
      onPointerCancel={() => { draggingRef.current = false }}
    >
      <div className="vslider-fill" style={{ height: `${value}%` }} />
      <span className="vslider-pct" style={{ color: value > 85 ? '#111' : 'rgba(255,255,255,0.75)' }}>
        {Math.round(value)}%
      </span>
      <div className="vslider-ico" style={{ color: value > 22 ? '#111' : 'rgba(255,255,255,0.75)' }}>
        {icon}
      </div>
    </div>
  )
}
