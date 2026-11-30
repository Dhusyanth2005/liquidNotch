import React, { useState, useRef, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import type { AppInfo } from './Taskbar'

interface Props {
  app: AppInfo
  running: boolean
  onClick: () => void
  onPin: () => void
  onUnpin: () => void
}

interface ContextMenuState {
  x: number
  y: number
}

// Map exe names to emoji fallbacks (shown when no Windows icon available)
function getEmoji(exe: string): string {
  const n = exe.toLowerCase()
  if (n.includes('chrome'))                            return '🌐'
  if (n.includes('firefox'))                           return '🦊'
  if (n.includes('msedge') || n.includes('edge'))     return '🔵'
  if (n.includes('code') || n.includes('vscode'))     return '💻'
  if (n.includes('explorer'))                          return '📁'
  if (n.includes('spotify'))                           return '🎵'
  if (n.includes('discord'))                           return '💬'
  if (n.includes('slack'))                             return '💼'
  if (n.includes('terminal') || n.includes('wt'))     return '⬛'
  if (n.includes('powershell'))                        return '🔷'
  if (n.includes('cmd'))                               return '⬛'
  if (n.includes('notepad'))                           return '📝'
  if (n.includes('winword'))                           return '📄'
  if (n.includes('excel'))                             return '📊'
  if (n.includes('outlook'))                           return '📧'
  if (n.includes('teams'))                             return '👥'
  if (n.includes('zoom'))                              return '📹'
  if (n.includes('steam'))                             return '🎮'
  if (n.includes('obs'))                               return '🔴'
  if (n.includes('figma'))                             return '🎨'
  if (n.includes('photoshop'))                         return '🖼'
  return '📦'
}

function exeBase(exe: string): string {
  return (exe.split(/[\\\/]/).pop() ?? exe).replace(/\.exe$/i, '')
}

export const AppIcon: React.FC<Props> = ({ app, running, onClick, onPin, onUnpin }) => {
  const [ctx, setCtx] = useState<ContextMenuState | null>(null)
  const [iconError, setIconError] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const displayName = exeBase(app.exe) || app.title

  // Close context menu on outside click
  useEffect(() => {
    if (!ctx) return
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setCtx(null)
      }
    }
    window.addEventListener('mousedown', handler)
    return () => window.removeEventListener('mousedown', handler)
  }, [ctx])

  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setCtx({ x: e.clientX, y: e.clientY })
  }, [])

  const handlePin = useCallback(() => {
    setCtx(null)
    onPin()
  }, [onPin])

  const handleUnpin = useCallback(() => {
    setCtx(null)
    onUnpin()
  }, [onUnpin])

  const hasIcon = !!app.icon && !iconError

  return (
    <>
      <motion.div
        className={`app-icon-wrapper${!running ? ' app-icon-pinned-only' : ''}`}
        initial={{ opacity: 0, scale: 0.5 }}
        animate={{ opacity: running ? 1 : 0.45, scale: 1 }}
        exit={{ opacity: 0, scale: 0.5, width: 0 }}
        transition={{ type: 'spring', stiffness: 400, damping: 20 }}
        layout
        onContextMenu={handleContextMenu}
      >
        <motion.button
          className="app-icon-btn"
          onClick={running ? onClick : undefined}
          whileTap={running ? { scale: 0.94 } : {}}
          title={app.title || displayName}
          style={{ cursor: running ? 'pointer' : 'default' }}
        >
          {hasIcon ? (
            <img
              src={`data:image/png;base64,${app.icon}`}
              alt={displayName}
              onError={() => setIconError(true)}
              draggable={false}
            />
          ) : (
            <div className="app-icon-placeholder">{getEmoji(app.exe)}</div>
          )}

          {/* Pin badge */}
          {app.isPinned && (
            <div className="pin-badge" title="Pinned">📌</div>
          )}
        </motion.button>

        {/* Running dot indicator */}
        {running && <div className="running-indicator" />}
      </motion.div>

      {/* Context menu */}
      <AnimatePresence>
        {ctx && (
          <motion.div
            ref={menuRef}
            className="ctx-menu"
            style={{ left: ctx.x, top: ctx.y }}
            initial={{ opacity: 0, scale: 0.9, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: -4 }}
            transition={{ duration: 0.12 }}
          >
            <div className="ctx-app-name">{displayName}</div>
            <div className="ctx-divider" />

            {running && (
              <button className="ctx-item" onClick={() => { setCtx(null); onClick() }}>
                <span>🪟</span> Bring to Front
              </button>
            )}

            {app.isPinned ? (
              <button className="ctx-item" onClick={handleUnpin}>
                <span>📌</span> Unpin from Taskbar
              </button>
            ) : (
              <button className="ctx-item" onClick={handlePin}>
                <span>📍</span> Pin to Taskbar
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
