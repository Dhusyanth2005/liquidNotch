import React, { useEffect, useState, useCallback } from 'react'
import { Play, Pause, RotateCcw, Minus, Plus, X } from 'lucide-react'
import './focus.css'

export const FocusOverlay: React.FC = () => {
  const params = new URLSearchParams(window.location.search)
  const initMins = Math.max(5, Math.min(90, Number(params.get('mins')) || 25))
  const initSec  = Math.max(1, Number(params.get('sec')) || initMins * 60)

  const [mins, setMins]         = useState(initMins)
  const [secLeft, setSecLeft]   = useState(initSec)
  const [running, setRunning]   = useState(true)
  const [wallpaper, setWallpaper] = useState('')

  const api = (window as any).focusAPI

  useEffect(() => {
    api?.getWallpaper?.().then((url: string) => {
      if (url) setWallpaper(url)
    }).catch(() => {})
    const offInit = api?.onFocusInit?.((d: { mins: number; secLeft: number }) => {
      if (d?.mins) setMins(d.mins)
      if (d?.secLeft) setSecLeft(d.secLeft)
      setRunning(true)
    })
    return () => offInit?.()
  }, [api])

  const handleClose = useCallback(() => {
    api?.closeFocus?.({ mins, secLeft, running: false })
  }, [api, mins, secLeft])

  // Esc key to exit
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose()
      if (e.key === ' ') { e.preventDefault(); setRunning(r => !r) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [handleClose])

  // Countdown tick
  useEffect(() => {
    if (!running) return
    const id = setInterval(() => {
      setSecLeft(s => {
        if (s <= 1) {
          setRunning(false)
          playDoneChime()
          return 0
        }
        return s - 1
      })
    }, 1000)
    return () => clearInterval(id)
  }, [running])

  const total = mins * 60
  const frac  = total > 0 ? secLeft / total : 0
  const r     = 112
  const circ  = 2 * Math.PI * r

  const m = Math.floor(secLeft / 60)
  const s = Math.floor(secLeft % 60)
  const timeStr = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`

  const stepMins = (delta: number) => {
    const next = Math.max(5, Math.min(90, mins + delta))
    setMins(next)
    setSecLeft(prev => Math.max(60, Math.min(next * 60, prev + delta * 60)))
  }

  return (
    <div className="focus-screen">
      {/* Apple Music style animated desktop wallpaper background */}
      {wallpaper && (
        <div className="focus-amb-bg">
          <div className="focus-amb-layer focus-amb-1" style={{ backgroundImage: `url(${wallpaper})` }} />
          <div className="focus-amb-layer focus-amb-2" style={{ backgroundImage: `url(${wallpaper})` }} />
          <div className="focus-amb-scrim" />
        </div>
      )}

      <button className="focus-exit-btn" onClick={handleClose} title="Exit Focus Mode (Esc)">
        <X size={20} strokeWidth={2} />
      </button>

      <div className="focus-center">
        <span className="focus-kicker">
          {secLeft === 0 ? 'Session Complete' : running ? 'Deep Focus' : 'Paused'}
        </span>

        <div className="focus-big-ring">
          <svg width="260" height="260" viewBox="0 0 260 260">
            <circle cx="130" cy="130" r={r} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="7" />
            <circle
              cx="130" cy="130" r={r}
              fill="none"
              stroke="#f472b6"
              strokeWidth="7"
              strokeDasharray={circ}
              strokeDashoffset={circ * (1 - frac)}
              strokeLinecap="round"
              transform="rotate(-90 130 130)"
              style={{ transition: 'stroke-dashoffset 0.6s linear' }}
            />
          </svg>
          <div className="focus-big-time">{timeStr}</div>
        </div>

        <div className="focus-controls">
          <button className="focus-ctrl-btn" onClick={() => stepMins(-5)} title="-5 min">
            <Minus size={18} />
          </button>
          <button className="focus-ctrl-play" onClick={() => {
            if (secLeft === 0) { setSecLeft(mins * 60); setRunning(true) }
            else setRunning(r => !r)
          }}>
            {running ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" />}
          </button>
          <button className="focus-ctrl-btn" onClick={() => stepMins(5)} title="+5 min">
            <Plus size={18} />
          </button>
          <button className="focus-ctrl-btn" onClick={() => { setRunning(false); setSecLeft(mins * 60) }} title="Reset">
            <RotateCcw size={17} />
          </button>
        </div>
      </div>
    </div>
  )
}

function playDoneChime(): void {
  try {
    const ctx = new AudioContext()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(587.33, ctx.currentTime)
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.18)
    gain.gain.setValueAtTime(0.18, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.9)
    osc.connect(gain); gain.connect(ctx.destination)
    osc.start(); osc.stop(ctx.currentTime + 0.9)
    setTimeout(() => ctx.close().catch(() => {}), 1000)
  } catch { /* ignore */ }
}
