import React, { useEffect, useState, useMemo, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

interface InstalledApp {
  name: string
  appId: string
  icon: string
}

const APPS_PER_PAGE = 35 // 7 columns x 5 rows

export const Launchpad: React.FC = () => {
  const [apps, setApps] = useState<InstalledApp[]>([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  const searchRef = useRef<HTMLInputElement>(null)
  const api = (window as any).electronAPI

  const loadApps = () => {
    api?.getInstalledApps?.().then((list: InstalledApp[]) => {
      if (Array.isArray(list)) setApps(list)
      setLoading(false)
    }).catch(() => setLoading(false))
  }

  useEffect(() => {
    loadApps()
    api?.onOpened?.(() => {
      setQuery('')
      setPage(0)
      setTimeout(() => searchRef.current?.focus(), 60)
      loadApps()
    })
  }, [api])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') api?.close?.()
      if (e.key === 'ArrowRight') setPage(p => Math.min(totalPages - 1, p + 1))
      if (e.key === 'ArrowLeft') setPage(p => Math.max(0, p - 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return apps
    return apps.filter(a => a.name.toLowerCase().includes(q))
  }, [apps, query])

  const totalPages = Math.max(1, Math.ceil(filtered.length / APPS_PER_PAGE))
  const safePage = Math.min(page, totalPages - 1)
  const pageApps = filtered.slice(safePage * APPS_PER_PAGE, (safePage + 1) * APPS_PER_PAGE)

  useEffect(() => { setPage(0) }, [query])

  const handleWheel = (e: React.WheelEvent) => {
    if (totalPages <= 1) return
    if (e.deltaY > 30 || e.deltaX > 30) {
      setPage(p => Math.min(totalPages - 1, p + 1))
    } else if (e.deltaY < -30 || e.deltaX < -30) {
      setPage(p => Math.max(0, p - 1))
    }
  }

  return (
    <div
      className="lp-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) api?.close?.()
      }}
      onWheel={handleWheel}
    >
      {/* Top Search Bar */}
      <div className="lp-search-wrap" onClick={e => e.stopPropagation()}>
        <div className="lp-search-box">
          <svg className="lp-search-ic" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            ref={searchRef}
            type="text"
            className="lp-search-input"
            placeholder="Search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
          {query && (
            <button className="lp-clear-btn" onClick={() => setQuery('')}>×</button>
          )}
        </div>
      </div>

      {/* App Grid */}
      <div
        className="lp-grid-area"
        onClick={(e) => {
          if (e.target === e.currentTarget) api?.close?.()
        }}
      >
        {loading && apps.length === 0 ? (
          <div className="lp-empty">Loading applications...</div>
        ) : pageApps.length === 0 ? (
          <div className="lp-empty">No applications found</div>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={safePage + '_' + query}
              className="lp-grid"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.14 }}
              onClick={(e) => {
                if (e.target === e.currentTarget) api?.close?.()
              }}
            >
              {pageApps.map((app) => (
                <button
                  key={app.appId}
                  className="lp-app-item"
                  onClick={() => api?.launchApp?.(app.appId)}
                  title={app.name}
                >
                  <div className="lp-app-icon-box">
                    {app.icon ? (
                      <img src={`data:image/png;base64,${app.icon}`} alt={app.name} draggable={false} />
                    ) : (
                      <div className="lp-app-fallback">{app.name.charAt(0).toUpperCase()}</div>
                    )}
                  </div>
                  <span className="lp-app-name">{app.name}</span>
                </button>
              ))}
            </motion.div>
          </AnimatePresence>
        )}
      </div>

      {/* Pagination Dots */}
      {totalPages > 1 && (
        <div className="lp-dots" onClick={e => e.stopPropagation()}>
          {Array.from({ length: totalPages }).map((_, i) => (
            <button
              key={i}
              className={`lp-dot${i === safePage ? ' active' : ''}`}
              onClick={() => setPage(i)}
              aria-label={`Page ${i + 1}`}
            />
          ))}
        </div>
      )}
    </div>
  )
}
