import React, { useEffect, useState, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Music, Globe, Bell, BellOff, Folder, Clipboard, LayoutGrid,
  SlidersHorizontal, Grip, Smartphone, Headphones, Settings, Palette,
  SkipBack, SkipForward, Play, Pause,
  Wifi, Bluetooth, Moon, Volume2, VolumeX, Sun, Battery, BatteryCharging,
  Mic, MicOff, Camera, ChevronDown, Minus, Plus, CloudSun,
  ArrowDown, ArrowUp, Trash2, Copy, ExternalLink
} from 'lucide-react'
import './island.css'

interface MediaInfo {
  title: string; artist: string; album: string
  albumArt: string | null; isPlaying: boolean; duration: number; position: number
}
interface BatteryInfo { percentage: number; isCharging: boolean; timeRemaining?: number }
interface WifiInfo    { connected: boolean; ssid: string; signalStrength: number }

type Tab =
  | 'music' | 'web' | 'notifications' | 'files' | 'clipboard'
  | 'dashboard' | 'controls' | 'apps' | 'phone' | 'calls'

type PowerMode = 'best' | 'performance' | 'balanced' | 'saver'

const PILL_W = 220; const PILL_H = 36
const EXP_W  = 500; const EXP_H  = 256

const ACCENTS = ['#d8b4fe', '#f472b6', '#60a5fa', '#34d399']

export const Island: React.FC = () => {
  const [expanded,   setExpanded]   = useState(false)
  const [tab,        setTab]        = useState<Tab>('music')
  const [accentIdx]                 = useState(0)
  const [ambientBg,  setAmbientBg]  = useState(() => localStorage.getItem('ln_ambient_bg') === '1')
  const [media,      setMedia]      = useState<MediaInfo | null>(null)

  // Controls state
  const [volume,     setVolumeVal]  = useState(75)
  const [brightness, setBrightVal]  = useState(85)
  const [battery,    setBattery]    = useState<BatteryInfo>({ percentage: 91, isCharging: false })
  const [wifi,       setWifi]       = useState<WifiInfo>({ connected: true, ssid: 'Wi-Fi', signalStrength: 80 })
  const [powerMode,  setPowerMode]  = useState<PowerMode>('balanced')
  const [btOn,       setBtOn]       = useState(false)
  const [nightLight, setNightLight] = useState(false)
  const [focusOn,    setFocusOn]    = useState(true)
  const [muted,      setMuted]      = useState(false)

  // Calls / Audio tab state
  const [micMuted,     setMicMuted]     = useState(false)
  const [speakerTest,  setSpeakerTest]  = useState(false)
  const [micTest,      setMicTest]      = useState(false)
  const [camActive,    setCamActive]    = useState(false)
  const [audioOutName, setAudioOutName] = useState('Speakers (Realtek(R) A...')
  const [audioInName,  setAudioInName]  = useState('Microphone Array')
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const camStreamRef = useRef<MediaStream | null>(null)

  // Dashboard state (Focus timer + System stats + Weather)
  const [focusMins,    setFocusMins]    = useState(25)
  const [timerSec,     setTimerSec]     = useState(25 * 60)
  const [timerRunning, setTimerRunning] = useState(false)
  const [cpuHist,      setCpuHist]      = useState<number[]>([4, 6, 3, 5, 4, 2, 3, 2])
  const [gpuHist,      setGpuHist]      = useState<number[]>([1, 2, 1, 3, 2, 1, 0, 1])
  const [ramHist,      setRamHist]      = useState<number[]>([72, 74, 75, 76, 78, 79, 80, 80])
  const [weatherText,  setWeatherText]  = useState('No connection right no...')

  // Clipboard & Notifications
  const [clipItems, setClipItems] = useState<string[]>([])
  const [notifs,    setNotifs]    = useState<{ title: string; body: string; time: string }[]>([])

  const api         = (window as any).electronAPI
  const accent      = ACCENTS[accentIdx]
  const expandedRef = useRef(false)
  const leaveTimer  = useRef<ReturnType<typeof setTimeout> | null>(null)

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
    leaveTimer.current = setTimeout(() => { doCollapse() }, 320)
  }, [doCollapse])

  // ── Resize BrowserWindow ───────────────────────────────────────────────
  useEffect(() => {
    api?.resizeIsland?.(expanded ? EXP_W : PILL_W, expanded ? EXP_H : PILL_H)
  }, [expanded, api])

  // ── Load controls data ─────────────────────────────────────────────────
  const loadControls = useCallback(async () => {
    if (!api) return
    const [vol, bri, bat, wif, pwr, bt] = await Promise.all([
      api.getVolume?.(), api.getBrightness?.(), api.getBattery?.(),
      api.getWifiStatus?.(), api.getPowerMode?.(), api.getBluetoothStatus?.()
    ])
    if (vol != null) setVolumeVal(vol)
    if (bri != null) setBrightVal(bri)
    if (bat != null) setBattery(bat)
    if (wif != null) setWifi(wif)
    if (pwr != null) setPowerMode(pwr as PowerMode)
    if (bt  != null) setBtOn(!!bt.enabled)
  }, [api])

  useEffect(() => {
    if (expanded && tab === 'controls') loadControls()
  }, [expanded, tab, loadControls])

  // ── Media & Notification IPC listeners (never auto-open) ───────────────
  useEffect(() => {
    if (!api) return
    api.onMediaPush?.((info: MediaInfo | null) => {
      setMedia(info && info.title ? info : null)
    })
    api.onVolumeChanged?.((v: number) => setVolumeVal(v))
    api.onNotification?.((n: any) => {
      if (!n) return
      const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      setNotifs(prev => [{ title: n.title || 'Notification', body: n.body || '', time: now }, ...prev].slice(0, 12))
    })
    api.getCurrentMedia?.().then((info: MediaInfo | null) => {
      if (info && info.title) setMedia(info)
    })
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
    fetch('https://wttr.in/?format=%C+%t', { signal: AbortSignal.timeout(3000) })
      .then(r => r.ok ? r.text() : Promise.reject())
      .then(t => { if (t.trim()) setWeatherText(t.trim()) })
      .catch(() => setWeatherText('No connection right no...'))
  }, [expanded, tab])

  // ── Audio device names for Calls tab ───────────────────────────────────
  useEffect(() => {
    if (!expanded || tab !== 'calls' || !navigator.mediaDevices?.enumerateDevices) return
    navigator.mediaDevices.enumerateDevices().then(devs => {
      const out = devs.find(d => d.kind === 'audiooutput' && d.label)
      const inp = devs.find(d => d.kind === 'audioinput' && d.label)
      if (out?.label) setAudioOutName(out.label)
      if (inp?.label) setAudioInName(inp.label)
    }).catch(() => {})
  }, [expanded, tab])

  // ── Clipboard refresh when Clipboard tab opens ─────────────────────────
  useEffect(() => {
    if (!expanded || tab !== 'clipboard') return
    api?.readClipboard?.().then((txt: string) => {
      if (txt && txt.trim()) {
        setClipItems(prev => [txt, ...prev.filter(x => x !== txt)].slice(0, 8))
      }
    })
  }, [expanded, tab, api])

  // ── Cleanup camera stream on tab leave / collapse ──────────────────────
  useEffect(() => {
    if ((!expanded || tab !== 'calls') && camStreamRef.current) {
      camStreamRef.current.getTracks().forEach(t => t.stop())
      camStreamRef.current = null
      setCamActive(false)
    }
  }, [expanded, tab])

  // ── Handlers ───────────────────────────────────────────────────────────
  const handleControl    = useCallback((a: string) => api?.controlMedia?.(a), [api])
  const handleVolume     = useCallback((v: number) => { setVolumeVal(v); setMuted(v === 0); api?.setVolume?.(v) }, [api])
  const handleBrightness = useCallback((v: number) => { setBrightVal(v); api?.setBrightness?.(v) }, [api])
  const handlePower      = useCallback((m: PowerMode) => { setPowerMode(m); api?.setPowerMode?.(m) }, [api])

  const handleToggleBt = useCallback(() => {
    const next = !btOn
    setBtOn(next)
    api?.setBluetoothEnabled?.(next)
  }, [btOn, api])

  const handleToggleMute = useCallback(() => {
    const next = !muted
    setMuted(next)
    api?.setVolume?.(next ? 0 : (volume || 50))
  }, [muted, volume, api])

  const testSpeaker = useCallback(() => {
    setSpeakerTest(true)
    try {
      const ctx = new AudioContext()
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(523.25, ctx.currentTime)
      osc.frequency.exponentialRampToValueAtTime(659.25, ctx.currentTime + 0.25)
      gain.gain.setValueAtTime(0.15, ctx.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6)
      osc.connect(gain); gain.connect(ctx.destination)
      osc.start(); osc.stop(ctx.currentTime + 0.6)
      setTimeout(() => { ctx.close().catch(() => {}); setSpeakerTest(false) }, 900)
    } catch {
      setTimeout(() => setSpeakerTest(false), 900)
    }
  }, [])

  const testMic = useCallback(() => {
    setMicTest(true)
    setTimeout(() => setMicTest(false), 1200)
  }, [])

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
    { id: 'apps',          Icon: Grip,              title: 'Quick Apps'    },
    { id: 'phone',         Icon: Smartphone,        title: 'Device'        },
    { id: 'calls',         Icon: Headphones,        title: 'Calls & Audio' },
  ]

  return (
    <div className="island-root">
      <motion.div
        className={expanded ? 'island-panel' : 'island-pill'}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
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
              {media ? (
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
                        style={{ animationDelay: `${i * 0.08}s`, animationDuration: `${0.45 + (i % 3) * 0.14}s` }}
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
                        onClick={() => setTab(id)}
                        title={title}
                      >
                        <Icon size={15} strokeWidth={active ? 2.2 : 1.75} />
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
                            progress={media.duration > 0 ? Math.min(1, media.position / media.duration) : (media.isPlaying ? 0.18 : 0)}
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
                        onToggle={() => setTimerRunning(r => !r)}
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
                            label="Wi-Fi" sub={wifi.connected ? 'On' : 'Off'}
                            active={wifi.connected} circleColor="#2563eb" tileBg="rgba(37, 99, 235, 0.22)"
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
                            onToggle={() => setNightLight(n => !n)}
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
                            sub={battery.isCharging ? 'Charging' : '2 h 35 mi...'}
                            active={false} iconColor="#22c55e"
                          />
                        </div>
                      </div>

                      <div className="power-seg">
                        {(['best', 'balanced', 'performance'] as const).map(m => (
                          <button key={m}
                            className={`power-seg-btn${powerMode === m ? ' active' : ''}`}
                            onClick={() => handlePower(m)}
                          >
                            {m === 'best' ? 'Battery' : m.charAt(0).toUpperCase() + m.slice(1)}
                          </button>
                        ))}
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
                        <button className={`mic-big-btn${micMuted ? ' muted' : ''}`} onClick={() => setMicMuted(m => !m)}>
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

                        <div className={`audio-row${speakerTest ? ' testing' : ''}`}>
                          <Headphones size={15} strokeWidth={1.8} className="audio-ico" />
                          <span className="audio-name">{audioOutName}</span>
                          <ChevronDown size={13} strokeWidth={2} className="audio-chev" />
                          <button className="audio-test-btn" onClick={testSpeaker}>
                            {speakerTest ? 'Playing' : 'Test'}
                          </button>
                        </div>

                        <div className={`audio-row${micTest ? ' testing' : ''}`}>
                          <Mic size={15} strokeWidth={1.8} className="audio-ico" />
                          <span className="audio-name">{audioInName}</span>
                          <ChevronDown size={13} strokeWidth={2} className="audio-chev" />
                          <button className="audio-test-btn" onClick={testMic}>
                            {micTest ? 'Active' : 'Test'}
                          </button>
                        </div>

                        <div className="cam-row">
                          <button className="cam-check-btn" onClick={toggleCamera}>
                            <Camera size={15} strokeWidth={1.8} />
                            <span>{camActive ? 'Stop camera' : 'Check camera'}</span>
                          </button>
                          {camActive && <video ref={videoRef} autoPlay muted className="cam-preview" />}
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
                            <div key={i} className="simple-item">
                              <span className="si-title">{n.title}</span>
                              <span className="si-sub">{n.body || n.time}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </motion.div>
                  )}

                  {/* ── 6. CLIPBOARD TAB ── */}
                  {tab === 'clipboard' && (
                    <motion.div key="clipboard" className="simple-tab"
                      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    >
                      <div className="simple-header"><span>Clipboard</span></div>
                      {clipItems.length === 0 ? (
                        <div className="simple-empty"><Clipboard size={20} /><span>Clipboard is empty</span></div>
                      ) : (
                        <div className="simple-list">
                          {clipItems.map((c, i) => (
                            <button key={i} className="simple-item clickable" onClick={() => api?.writeClipboard?.(c)}>
                              <span className="si-title">{c}</span>
                              <Copy size={13} />
                            </button>
                          ))}
                        </div>
                      )}
                    </motion.div>
                  )}

                  {/* ── 7. OTHER UTILITY TABS (Web, Files, Apps, Phone) ── */}
                  {(tab === 'web' || tab === 'files' || tab === 'apps' || tab === 'phone') && (
                    <motion.div key={tab} className="simple-tab"
                      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    >
                      {tab === 'web' && (
                        <>
                          <div className="simple-header"><span>Quick Links</span></div>
                          <div className="quick-grid">
                            {[
                              { name: 'YouTube', url: 'https://youtube.com' },
                              { name: 'GitHub',  url: 'https://github.com'  },
                              { name: 'Gmail',   url: 'https://mail.google.com' },
                              { name: 'Google',  url: 'https://google.com'  },
                            ].map(l => (
                              <button key={l.name} className="quick-card" onClick={() => window.open(l.url, '_blank')}>
                                <Globe size={15} /><span>{l.name}</span><ExternalLink size={12} />
                              </button>
                            ))}
                          </div>
                        </>
                      )}
                      {tab === 'files' && (
                        <div className="simple-empty"><Folder size={22} /><span>Drop files here for quick shelf</span></div>
                      )}
                      {tab === 'apps' && (
                        <div className="simple-empty"><Grip size={22} /><span>Use Launchpad from taskbar for all apps</span></div>
                      )}
                      {tab === 'phone' && (
                        <div className="simple-empty"><Smartphone size={22} /><span>No phone connected</span></div>
                      )}
                    </motion.div>
                  )}

                </AnimatePresence>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  )
}

// ── Sub-components ──────────────────────────────────────────────────────────

function fmtTime(s: number): string {
  const m = Math.floor(s / 60)
  return `${m}:${Math.floor(s % 60).toString().padStart(2, '0')}`
}

const WavyProgress: React.FC<{ progress: number; accent: string; leftText: string; rightText: string }> = ({
  progress, accent, leftText, rightText
}) => {
  const pct = Math.max(4, Math.min(98, progress * 100))
  // Build SVG sine wave path across 0..500
  const waveW = 500
  const pts: string[] = []
  for (let x = 0; x <= waveW; x += 4) {
    const y = 8 + Math.sin(x * 0.22) * 4.5
    pts.push(`${x === 0 ? 'M' : 'L'}${x},${y.toFixed(1)}`)
  }
  const wavePath = pts.join(' ')
  return (
    <div className="wavy-wrap">
      <div className="wavy-bar">
        <div className="wavy-played" style={{ width: `${pct}%` }}>
          <svg viewBox={`0 0 ${waveW} 16`} preserveAspectRatio="none" className="wavy-svg">
            <path d={wavePath} fill="none" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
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
}) => (
  <div className="vslider">
    <div className="vslider-fill" style={{ height: `${value}%` }} />
    <span className="vslider-pct" style={{ color: value > 85 ? '#111' : 'rgba(255,255,255,0.75)' }}>
      {Math.round(value)}%
    </span>
    <div className="vslider-ico" style={{ color: value > 22 ? '#111' : 'rgba(255,255,255,0.75)' }}>
      {icon}
    </div>
    <input type="range" min={0} max={100} value={value} className="vslider-input"
      onChange={e => onChange(Number(e.target.value))}
      style={{ writingMode: 'vertical-lr', direction: 'rtl' } as any}
    />
  </div>
)
