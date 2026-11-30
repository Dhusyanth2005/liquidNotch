import React, { useState, useRef, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Pin,
  PinOff,
  AppWindow,
  Globe,
  Code2,
  Folder,
  Music,
  MessageSquare,
  Briefcase,
  Terminal,
  FileText,
  BarChart2,
  Mail,
  Users,
  Video,
  Gamepad2,
  Image as ImageIcon,
  Palette
} from 'lucide-react'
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

// Map exe names to Lucide icon fallbacks (shown when no Windows icon available)
function FallbackIcon({ exe }: { exe: string }) {
  const n = exe.toLowerCase()
  const props = { size: 20, strokeWidth: 1.8, color: 'rgba(255,255,255,0.85)' }
  if (n.includes('chrome') || n.includes('firefox') || n.includes('msedge') || n.includes('edge') || n.includes('brave')) {
    return <Globe {...props} />
  }
  if (n.includes('code') || n.includes('vscode'))     return <Code2 {...props} />
  if (n.includes('explorer'))                          return <Folder {...props} />
  if (n.includes('spotify'))                           return <Music {...props} />
  if (n.includes('discord'))                           return <MessageSquare {...props} />
  if (n.includes('slack'))                             return <Briefcase {...props} />
  if (n.includes('terminal') || n.includes('wt') || n.includes('powershell') || n.includes('cmd')) {
    return <Terminal {...props} />
  }
  if (n.includes('notepad') || n.includes('winword'))  return <FileText {...props} />
  if (n.includes('excel'))                             return <BarChart2 {...props} />
  if (n.includes('outlook'))                           return <Mail {...props} />
  if (n.includes('teams'))                             return <Users {...props} />
  if (n.includes('zoom') || n.includes('obs'))         return <Video {...props} />
  if (n.includes('steam'))                             return <Gamepad2 {...props} />
  if (n.includes('figma'))                             return <Palette {...props} />
  if (n.includes('photoshop'))                         return <ImageIcon {...props} />
  return <AppWindow {...props} />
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
  const canClick = running || !!app.appId

  return (
    <>
      <motion.div
        className={`app-icon-wrapper${!running ? ' app-icon-pinned-only' : ''}`}
        initial={{ opacity: 0, scale: 0.5 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.5, width: 0 }}
        transition={{ type: 'spring', stiffness: 400, damping: 20 }}
        layout
        onContextMenu={handleContextMenu}
      >
        <motion.button
          className="app-icon-btn"
          onClick={canClick ? onClick : undefined}
          whileTap={canClick ? { scale: 0.94 } : {}}
          title={app.title || displayName}
          style={{ cursor: canClick ? 'pointer' : 'default' }}
        >
          {hasIcon ? (
            <img
              src={`data:image/png;base64,${app.icon}`}
              alt={displayName}
              onError={() => setIconError(true)}
              draggable={false}
            />
          ) : (
            <div className="app-icon-placeholder"><FallbackIcon exe={app.exe} /></div>
          )}

          {/* Pin badge */}
          {app.isPinned && (
            <div className="pin-badge" title="Pinned">
              <Pin size={9} strokeWidth={2.4} color="#fff" />
            </div>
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
                <AppWindow size={14} strokeWidth={2} /> Bring to Front
              </button>
            )}

            {app.isPinned ? (
              <button className="ctx-item" onClick={handleUnpin}>
                <PinOff size={14} strokeWidth={2} /> Unpin from Taskbar
              </button>
            ) : (
              <button className="ctx-item" onClick={handlePin}>
                <Pin size={14} strokeWidth={2} /> Pin to Taskbar
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
