import React, { useEffect, useState, useCallback, useRef } from 'react'
import { motion } from 'framer-motion'

interface BatteryInfo { percentage: number; isCharging: boolean; timeRemaining: number }
interface WifiInfo { connected: boolean; ssid: string; signalStrength: number; enabled: boolean }
interface BtInfo { enabled: boolean; devices: { name: string; connected: boolean }[] }

export const ControlsPanel: React.FC = () => {
  const [volume, setVolume] = useState(50)
  const [brightness, setBrightness] = useState(80)
  const [battery, setBattery] = useState<BatteryInfo>({ percentage: 100, isCharging: true, timeRemaining: -1 })
  const [wifi, setWifi] = useState<WifiInfo>({ connected: false, ssid: '', signalStrength: 0, enabled: false })
  const [bluetooth, setBluetooth] = useState<BtInfo>({ enabled: false, devices: [] })
  const [time, setTime] = useState('')
  const api = (window as any).electronAPI

  // Clock
  useEffect(() => {
    const update = () => {
      const now = new Date()
      setTime(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))
    }
    update()
    const id = setInterval(update, 1000)
    return () => clearInterval(id)
  }, [])

  // Load system info
  useEffect(() => {
    if (!api) return
    const load = async () => {
      try {
        const [v, b, batt, w, bt] = await Promise.all([
          api.getVolume(),
          api.getBrightness(),
          api.getBattery(),
          api.getWifi(),
          api.getBluetooth()
        ])
        setVolume(Math.round(v))
        setBrightness(Math.round(b))
        setBattery(batt)
        setWifi(w)
        setBluetooth(bt)
      } catch {}
    }
    load()
    const id = setInterval(load, 5000)
    return () => clearInterval(id)
  }, [api])

  const volTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const volPendingRef = useRef<number | null>(null)
  const briTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const briPendingRef = useRef<number | null>(null)

  const handleVolumeChange = useCallback((val: number) => {
    const clamped = Math.min(100, Math.max(0, Math.round(val)))
    setVolume(clamped)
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

  const handleBrightnessChange = useCallback((val: number) => {
    const clamped = Math.min(100, Math.max(0, Math.round(val)))
    setBrightness(clamped)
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

  const toggleWifi = useCallback(() => {
    const next = !wifi.enabled
    api?.setWifi?.(next)
    setWifi(w => ({ ...w, enabled: next, connected: next ? w.connected : false }))
  }, [api, wifi.enabled])

  const toggleBt = useCallback(() => {
    api?.setBluetooth?.(!bluetooth.enabled)
    setBluetooth(b => ({ ...b, enabled: !b.enabled }))
  }, [api, bluetooth.enabled])

  const batteryColor = battery.percentage > 20
    ? (battery.isCharging ? '#30d158' : 'rgba(255,255,255,0.8)')
    : '#ff453a'

  return (
    <div className="controls-wrapper">
      <motion.div
        className="controls-panel"
        initial={{ opacity: 0, y: -10, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 300, damping: 24 }}
      >
        {/* Header */}
        <div className="controls-header">
          <span className="controls-title">Quick Controls</span>
          <span className="controls-time">{time}</span>
        </div>

        {/* Volume */}
        <div className="slider-row">
          <div className="slider-label-row">
            <span className="slider-label"><span>🔊</span> Volume</span>
            <span className="slider-value">{volume}%</span>
          </div>
          <div className="slider-track">
            <div className="slider-fill" style={{ width: `${volume}%` }} />
            <input
              className="slider-input"
              type="range" min={0} max={100} value={volume}
              onChange={e => handleVolumeChange(Number(e.target.value))}
            />
          </div>
        </div>

        {/* Brightness */}
        <div className="slider-row">
          <div className="slider-label-row">
            <span className="slider-label"><span>☀️</span> Brightness</span>
            <span className="slider-value">{brightness}%</span>
          </div>
          <div className="slider-track">
            <div className="slider-fill" style={{ width: `${brightness}%` }} />
            <input
              className="slider-input"
              type="range" min={0} max={100} value={brightness}
              onChange={e => handleBrightnessChange(Number(e.target.value))}
            />
          </div>
        </div>

        {/* Toggle Tiles */}
        <div className="tiles-grid">
          {/* Wi-Fi */}
          <motion.div
            className={`tile ${wifi.enabled ? 'active' : ''}`}
            onClick={toggleWifi}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
          >
            <div className="tile-icon">{wifi.connected ? '📶' : '📡'}</div>
            <div className="tile-name">Wi-Fi</div>
            <div className="tile-sub">{wifi.connected ? wifi.ssid || 'Connected' : wifi.enabled ? 'On' : 'Off'}</div>
          </motion.div>

          {/* Bluetooth */}
          <motion.div
            className={`tile ${bluetooth.enabled ? 'active' : ''}`}
            onClick={toggleBt}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
          >
            <div className="tile-icon">🔵</div>
            <div className="tile-name">Bluetooth</div>
            <div className="tile-sub">
              {bluetooth.enabled
                ? bluetooth.devices.filter(d => d.connected).length > 0
                  ? `${bluetooth.devices.filter(d => d.connected).length} connected`
                  : 'On'
                : 'Off'}
            </div>
          </motion.div>

          {/* Battery */}
          <motion.div
            className="tile"
            style={{ gridColumn: 'span 2' }}
            whileHover={{ scale: 1.01 }}
          >
            <div className="tile-icon">
              {battery.isCharging ? '⚡' : battery.percentage > 20 ? '🔋' : '🪫'}
            </div>
            <div className="tile-name">Battery · {Math.round(battery.percentage)}%</div>
            <div className="battery-row">
              <div className="battery-bar-track">
                <div
                  className="battery-bar-fill"
                  style={{ width: `${battery.percentage}%`, background: batteryColor }}
                />
              </div>
            </div>
            <div className="tile-sub">
              {battery.isCharging ? 'Charging' : battery.timeRemaining > 0
                ? `${Math.round(battery.timeRemaining / 60)}h remaining`
                : 'On battery'}
            </div>
          </motion.div>
        </div>

        {/* Settings link */}
        <motion.div
          className="settings-link"
          onClick={() => api?.openSettings?.()}
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.98 }}
        >
          ⚙ Open Settings
        </motion.div>
      </motion.div>
    </div>
  )
}
