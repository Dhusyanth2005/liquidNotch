import React, { useEffect, useState, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import './island.css'

interface MediaInfo {
  title: string; artist: string; album: string
  albumArt: string | null; isPlaying: boolean; duration: number; position: number
}
interface BatteryInfo { percentage: number; isCharging: boolean }
interface WifiInfo    { connected: boolean; ssid: string; signalStrength: number }

type Tab       = 'music' | 'controls'
type PowerMode = 'best' | 'performance' | 'balanced' | 'saver'

const PILL_W = 300;  const PILL_H = 36
const EXP_W  = 420;  const EXP_H  = 300

// ── SVG icons ──────────────────────────────────────────────────────────────────
const IcPrev  = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h2v12H6zm3.5 6 8.5 6V6z"/></svg>
const IcNext  = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M6 18l8.5-6L6 6v12zm8.5-6v6h2V6h-2v6z"/></svg>
const IcPlay  = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
const IcPause = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>
const IcNote  = () => <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/></svg>
const IcClose = () => <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>

const POWER_MODES: { id: PowerMode; label: string; desc: string }[] = [
  { id: 'best',        label: 'Best',        desc: 'Maximum performance' },
  { id: 'performance', label: 'Performance', desc: 'High performance'    },
  { id: 'balanced',    label: 'Balanced',    desc: 'Recommended'         },
  { id: 'saver',       label: 'Saver',       desc: 'Extend battery'      },
]

export const Island: React.FC = () => {
  const [expanded,   setExpanded]   = useState(false)
  const [tab,        setTab]        = useState<Tab>('music')
  const [media,      setMedia]      = useState<MediaInfo | null>(null)
  const [volume,     setVolumeVal]  = useState(70)
  const [brightness, setBrightVal]  = useState(80)
  const [battery,    setBattery]    = useState<BatteryInfo>({ percentage: 100, isCharging: false })
  const [wifi,       setWifi]       = useState<WifiInfo>({ connected: false, ssid: '', signalStrength: 0 })
  const [powerMode,  setPowerMode]  = useState<PowerMode>('balanced')

  const api          = (window as any).electronAPI
  const mediaRef     = useRef<MediaInfo | null>(null)
  const expandedRef  = useRef(false)
  const userClosedRef = useRef(false)   // true = user manually collapsed; don't re-open unless track changes
  const lastTitleRef  = useRef('')      // detect track change to reset userClosed

  // ── Resize BrowserWindow when expanded state changes ──────────────────────
  useEffect(() => {
    api?.resizeIsland?.(
      expanded ? EXP_W : PILL_W,
      expanded ? EXP_H : PILL_H
    )
  }, [expanded, api])

  // ── Load controls data ────────────────────────────────────────────────────
  const loadControls = useCallback(async () => {
    if (!api) return
    const [vol, bri, bat, wif, pwr] = await Promise.all([
      api.getVolume?.(),
      api.getBrightness?.(),
      api.getBattery?.(),
      api.getWifiStatus?.(),
      api.getPowerMode?.(),
    ])
    if (vol  != null) setVolumeVal(vol)
    if (bri  != null) setBrightVal(bri)
    if (bat  != null) setBattery(bat)
    if (wif  != null) setWifi(wif)
    if (pwr  != null) setPowerMode(pwr as PowerMode)
  }, [api])

  useEffect(() => {
    if (expanded && tab === 'controls') loadControls()
  }, [expanded, tab, loadControls])

  // ── IPC listeners (once) ──────────────────────────────────────────────────
  useEffect(() => {
    if (!api) return
    api.onMediaPush?.((info: MediaInfo | null) => {
      if (info && info.title) {
        // If the track changed, clear the userClosed flag so the new song auto-opens
        if (info.title !== lastTitleRef.current) {
          lastTitleRef.current = info.title
          userClosedRef.current = false
        }
        mediaRef.current = info
        setMedia(info)
        // Only auto-expand if user hasn't manually closed the panel
        if (!expandedRef.current && !userClosedRef.current) {
          expandedRef.current = true
          setExpanded(true)
          setTab('music')
        }
      } else {
        mediaRef.current = null
        lastTitleRef.current = ''
        setMedia(null)
      }
    })
    api.onVolumeChanged?.((v: number) => setVolumeVal(v))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ── Initial fetch ─────────────────────────────────────────────────────────
  useEffect(() => {
    api?.getCurrentMedia?.().then((info: MediaInfo | null) => {
      if (info && info.title) {
        lastTitleRef.current = info.title
        mediaRef.current = info; setMedia(info)
        expandedRef.current = true; setExpanded(true); setTab('music')
      }
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ── Handlers ──────────────────────────────────────────────────────────────
  const toggleExpand = useCallback(() => {
    const next = !expandedRef.current
    expandedRef.current = next
    if (!next) userClosedRef.current = true   // user manually closed → don't re-open
    if (next)  userClosedRef.current = false  // user manually opened → clear flag
    setExpanded(next)
  }, [])

  const handleControl = useCallback((a: string) => api?.controlMedia?.(a), [api])

  const handleVolume = useCallback((v: number) => {
    setVolumeVal(v); api?.setVolume?.(v)
  }, [api])

  const handleBrightness = useCallback((v: number) => {
    setBrightVal(v); api?.setBrightness?.(v)
  }, [api])

  const handlePower = useCallback((m: PowerMode) => {
    setPowerMode(m); api?.setPowerMode?.(m)
  }, [api])

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="island-root">
      <AnimatePresence mode="wait">
        {!expanded ? (
          <motion.div key="pill" className="island-pill" onClick={toggleExpand}
            initial={{ width: EXP_W, height: EXP_H, borderRadius: 24, opacity: 0 }}
            animate={{ width: PILL_W, height: PILL_H, borderRadius: 20, opacity: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 340, damping: 28 }}
          >
            {media ? (
              <div className="pill-media">
                <div className="pill-dot playing" />
                <IcNote />
                <span className="pill-track">{media.title}</span>
                <span className="pill-sep">·</span>
                <span className="pill-artist">{media.artist}</span>
              </div>
            ) : (
              <div className="pill-idle">
                <div className="pill-dot" />
                <span className="pill-label">LiquidNotch</span>
              </div>
            )}
          </motion.div>
        ) : (
          <motion.div key="expanded" className="island-panel"
            initial={{ width: PILL_W, height: PILL_H, borderRadius: 20, opacity: 0 }}
            animate={{ width: EXP_W,  height: EXP_H,  borderRadius: 28, opacity: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 300, damping: 26 }}
          >
            {/* Header */}
            <div className="panel-header">
              <div className="panel-tabs">
                <button className={`tab-btn${tab==='music'    ? ' tab-active':''}`} onClick={()=>setTab('music')}>Music</button>
                <button className={`tab-btn${tab==='controls' ? ' tab-active':''}`} onClick={()=>setTab('controls')}>Controls</button>
                <button className="tab-btn" onClick={()=>api?.openSettings?.()}>Settings</button>
              </div>
              <button className="close-btn" onClick={toggleExpand}><IcClose /></button>
            </div>

            {/* Content */}
            <div className="panel-content">
              <AnimatePresence mode="wait">

                {/* ── Music Tab ── */}
                {tab === 'music' && (
                  <motion.div key="music" className="music-tab"
                    initial={{ opacity:0, x:-8 }} animate={{ opacity:1, x:0 }} exit={{ opacity:0, x:8 }}
                    transition={{ duration: 0.16 }}
                  >
                    {media ? (<>
                      <div className="music-top">
                        <div className="album-art">
                          {media.albumArt
                            ? <img src={`data:image/jpeg;base64,${media.albumArt}`} alt="art" />
                            : <div className="album-placeholder"><IcNote /></div>
                          }
                          {media.isPlaying && <div className="art-pulse" />}
                        </div>
                        <div className="track-info">
                          <div className="track-title">{media.title}</div>
                          <div className="track-artist">{media.artist}</div>
                          {media.album && <div className="track-album">{media.album}</div>}
                          <div className={`play-status${media.isPlaying ? ' playing':''}`}>
                            {media.isPlaying ? 'Playing' : 'Paused'}
                          </div>
                        </div>
                      </div>
                      <div className="progress-bar">
                        <div className="progress-fill" style={{ width: media.duration > 0 ? `${(media.position/media.duration)*100}%` : '30%' }} />
                      </div>
                      <div className="music-controls">
                        <button className="ctrl-btn" onClick={()=>handleControl('prev')}><IcPrev /></button>
                        <button className="ctrl-btn ctrl-play" onClick={()=>handleControl(media.isPlaying ? 'pause':'play')}>
                          {media.isPlaying ? <IcPause /> : <IcPlay />}
                        </button>
                        <button className="ctrl-btn" onClick={()=>handleControl('next')}><IcNext /></button>
                      </div>
                    </>) : (
                      <div className="no-media">
                        <div className="no-media-icon"><IcNote /></div>
                        <span>No media playing</span>
                        <span className="no-media-sub">Start playing music to see it here</span>
                      </div>
                    )}
                  </motion.div>
                )}

                {/* ── Controls Tab ── */}
                {tab === 'controls' && (
                  <motion.div key="controls" className="controls-tab"
                    initial={{ opacity:0, x:8 }} animate={{ opacity:1, x:0 }} exit={{ opacity:0, x:-8 }}
                    transition={{ duration: 0.16 }}
                  >
                    {/* Volume */}
                    <div className="ctrl-row">
                      <span className="ctrl-label">Volume</span>
                      <div className="ctrl-slider-wrap">
                        <input type="range" min={0} max={100} value={volume} className="ctrl-slider"
                          onChange={e => handleVolume(Number(e.target.value))} />
                        <span className="ctrl-value">{Math.round(volume)}%</span>
                      </div>
                    </div>

                    {/* Brightness */}
                    <div className="ctrl-row">
                      <span className="ctrl-label">Brightness</span>
                      <div className="ctrl-slider-wrap">
                        <input type="range" min={0} max={100} value={brightness} className="ctrl-slider"
                          onChange={e => handleBrightness(Number(e.target.value))} />
                        <span className="ctrl-value">{Math.round(brightness)}%</span>
                      </div>
                    </div>

                    {/* Wi-Fi */}
                    <div className="ctrl-row">
                      <span className="ctrl-label">Wi-Fi</span>
                      <div className="ctrl-status">
                        <div className={`status-dot${wifi.connected?' on':''}`} />
                        <span>{wifi.connected ? (wifi.ssid || 'Connected') : 'Disconnected'}</span>
                      </div>
                    </div>

                    {/* Battery */}
                    <div className="ctrl-row">
                      <span className="ctrl-label">Battery</span>
                      <div className="ctrl-battery-wrap">
                        <div className="battery-bar">
                          <div className="battery-fill" style={{
                            width: `${battery.percentage}%`,
                            background: battery.percentage < 20 ? '#ff453a' : battery.percentage < 50 ? '#ff9f0a' : '#30d158'
                          }} />
                        </div>
                        <span className="ctrl-value">{battery.percentage}%{battery.isCharging ? ' ⚡':''}</span>
                      </div>
                    </div>

                    {/* Power mode */}
                    <div className="ctrl-row ctrl-row-col">
                      <span className="ctrl-label">Power</span>
                      <div className="power-modes">
                        {POWER_MODES.map(m => (
                          <button key={m.id}
                            className={`power-btn${powerMode===m.id?' power-active':''}`}
                            onClick={() => handlePower(m.id)}
                            title={m.desc}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </motion.div>
                )}

              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
