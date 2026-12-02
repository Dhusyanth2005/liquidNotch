import React, { useMemo, useState } from 'react'
import { motion, type MotionStyle } from 'framer-motion'
import {
  SlidersHorizontal,
  Palette,
  PanelTop,
  PanelBottom,
  LayoutGrid,
  LayoutDashboard,
  Shapes,
  Image as ImageIcon,
  Info,
  Search,
  X,
  type LucideIcon,
} from 'lucide-react'

type Tab =
  | 'general'
  | 'appearance'
  | 'notch'
  | 'taskbar'
  | 'launchpad'
  | 'panel'
  | 'widget'
  | 'wallpaper'
  | 'about'

/* ---------- Icons (lucide-react) ---------- */
const icons: Record<Tab, LucideIcon> = {
  general: SlidersHorizontal,
  appearance: Palette,
  notch: PanelTop,
  taskbar: PanelBottom,
  launchpad: LayoutGrid,
  panel: LayoutDashboard,
  widget: Shapes,
  wallpaper: ImageIcon,
  about: Info,
}

const tabs: { id: Tab; label: string }[] = [
  { id: 'general', label: 'General' },
  { id: 'appearance', label: 'Appearance' },
  { id: 'notch', label: 'Notch' },
  { id: 'taskbar', label: 'Taskbar' },
  { id: 'launchpad', label: 'Launchpad' },
  { id: 'panel', label: 'Panel' },
  { id: 'widget', label: 'Widget' },
  { id: 'wallpaper', label: 'Wallpaper' },
  { id: 'about', label: 'About' },
]

const APP_VERSION = '0.1.0'

export const Settings: React.FC = () => {
  const [tab, setTab] = useState<Tab>('general')
  const [query, setQuery] = useState('')
  const [previewState, setPreviewState] = useState<'resting' | 'open'>('resting')

  const visibleTabs = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q ? tabs.filter((t) => t.label.toLowerCase().includes(q)) : tabs
  }, [query])

  const activeLabel = tabs.find((t) => t.id === tab)?.label ?? ''

  return (
    <div style={styles.root}>
      {/* Title bar (drag region) */}
      <header style={styles.titlebar}>
        <div style={styles.brand}>
          <div style={styles.logo} aria-hidden>
            <div style={styles.logoPill} />
          </div>
          <span style={styles.brandName}>LiquidNotch</span>
          <span style={styles.version}>{APP_VERSION}</span>
        </div>
        <button
          style={styles.closeBtn}
          aria-label="Close settings"
          onClick={() => window.close()}
        >
          <X size={18} strokeWidth={2} />
        </button>
      </header>

      <div style={styles.body}>
        {/* Sidebar */}
        <aside style={styles.sidebar}>
          <label style={styles.search}>
            <Search size={17} strokeWidth={2} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search settings"
              style={styles.searchInput}
            />
          </label>

          <nav style={styles.nav}>
            {visibleTabs.map((t) => {
              const active = tab === t.id
              const TabIcon = icons[t.id]
              return (
                <motion.button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  whileTap={{ scale: 0.98 }}
                  style={{ ...styles.tabBtn, color: active ? '#fff' : 'rgba(255,255,255,0.62)' } as MotionStyle}
                >
                  {active && (
                    <motion.span
                      layoutId="tab-highlight"
                      transition={{ type: 'spring', stiffness: 500, damping: 40 }}
                      style={styles.tabHighlight as MotionStyle}
                    />
                  )}
                  <span style={styles.tabIcon}>
                    <TabIcon size={21} strokeWidth={1.8} />
                  </span>
                  <span style={styles.tabLabel}>{t.label}</span>
                </motion.button>
              )
            })}
            {visibleTabs.length === 0 && <div style={styles.noResults}>No matching settings</div>}
          </nav>
        </aside>

        {/* Content */}
        <main style={styles.content}>
          {/* Live preview slot */}
          <div style={styles.preview}>
            <div style={styles.previewStage}>
              {/* Replace with the real notch preview component later */}
              <div
                style={{
                  ...styles.previewPill,
                  width: previewState === 'open' ? 360 : 180,
                  height: previewState === 'open' ? 120 : 34,
                }}
              />
            </div>
            <div style={styles.previewBar}>
              <span style={styles.previewCaption}>Live preview</span>
              <div style={styles.segment}>
                {(['resting', 'open'] as const).map((s) => (
                  <button
                    key={s}
                    onClick={() => setPreviewState(s)}
                    style={{
                      ...styles.segmentBtn,
                      ...(previewState === s ? styles.segmentBtnActive : {}),
                    }}
                  >
                    {s === 'resting' ? 'Resting' : 'Open'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Page body: swap per tab later */}
          <section key={tab} style={styles.page}>
            <h2 style={styles.pageTitle}>{activeLabel}</h2>
            <div style={styles.placeholder}>Settings for “{activeLabel}” will go here.</div>
          </section>
        </main>
      </div>
    </div>
  )
}

/* ---------- Styles ---------- */
const HAIRLINE = '1px solid rgba(255,255,255,0.08)'

const styles: Record<string, React.CSSProperties> = {
  // Black mixed with transparency. Needs a transparent native window to see through
  // (Electron: transparent: true, backgroundMaterial / vibrancy optional).
  root: {
    display: 'flex',
    flexDirection: 'column',
    height: '100vh',
    background: 'rgba(0,0,0,0.78)',
    backdropFilter: 'blur(28px) saturate(140%)',
    WebkitBackdropFilter: 'blur(28px) saturate(140%)',
    border: '1px solid rgba(255,255,255,0.1)',
    borderRadius: 14,
    overflow: 'hidden',
    color: '#fff',
    fontFamily: "'Segoe UI Variable', 'Segoe UI', system-ui, sans-serif",
  },

  titlebar: {
    height: 52,
    flexShrink: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0 12px 0 16px',
    ...({ WebkitAppRegion: 'drag' } as React.CSSProperties),
  },
  brand: { display: 'flex', alignItems: 'center', gap: 10 },
  logo: {
    width: 24,
    height: 24,
    borderRadius: 7,
    border: '1px solid rgba(255,255,255,0.22)',
    display: 'grid',
    placeItems: 'start center',
    paddingTop: 4,
    boxSizing: 'border-box',
  },
  logoPill: { width: 10, height: 4, borderRadius: 999, background: '#fff' },
  brandName: { fontSize: 16, fontWeight: 700, letterSpacing: 0.2 },
  version: { fontSize: 12, color: 'rgba(255,255,255,0.4)' },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    border: 'none',
    background: 'transparent',
    color: 'rgba(255,255,255,0.7)',
    display: 'grid',
    placeItems: 'center',
    cursor: 'pointer',
    ...({ WebkitAppRegion: 'no-drag' } as React.CSSProperties),
  },

  body: { flex: 1, display: 'flex', minHeight: 0 },

  sidebar: {
    width: 256,
    flexShrink: 0,
    padding: '6px 12px 14px',
    borderRight: HAIRLINE,
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    overflowY: 'auto',
  },
  search: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    height: 40,
    padding: '0 14px',
    borderRadius: 999,
    border: '1px solid rgba(255,255,255,0.14)',
    color: 'rgba(255,255,255,0.5)',
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    background: 'transparent',
    border: 'none',
    outline: 'none',
    color: '#fff',
    fontSize: 14.5,
    fontFamily: 'inherit',
  },
  nav: { display: 'flex', flexDirection: 'column', gap: 2 },
  tabBtn: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    height: 44,
    padding: '0 12px',
    borderRadius: 10,
    border: 'none',
    background: 'transparent',
    fontSize: 15,
    fontWeight: 500,
    fontFamily: 'inherit',
    textAlign: 'left',
    cursor: 'pointer',
  },
  tabHighlight: {
    position: 'absolute',
    inset: 0,
    borderRadius: 10,
    background: 'rgba(255,255,255,0.1)',
  },
  tabIcon: { position: 'relative', display: 'grid', placeItems: 'center' },
  tabLabel: { position: 'relative' },
  noResults: { padding: '10px 12px', fontSize: 14, color: 'rgba(255,255,255,0.4)' },

  content: {
    flex: 1,
    minWidth: 0,
    padding: '6px 24px 24px',
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
    gap: 20,
  },

  preview: {
    borderRadius: 16,
    overflow: 'hidden',
    border: HAIRLINE,
    background: 'rgba(255,255,255,0.03)',
    flexShrink: 0,
  },
  previewStage: {
    height: 190,
    display: 'grid',
    placeItems: 'start center',
    paddingTop: 14,
    background: 'linear-gradient(135deg, rgba(56,189,248,0.22), rgba(168,85,247,0.22))',
  },
  previewPill: {
    background: '#000',
    borderRadius: 22,
    transition: 'width 0.25s ease, height 0.25s ease',
  },
  previewBar: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '10px 14px',
  },
  previewCaption: { fontSize: 13.5, color: 'rgba(255,255,255,0.55)' },
  segment: {
    display: 'flex',
    padding: 3,
    gap: 2,
    borderRadius: 999,
    border: '1px solid rgba(255,255,255,0.14)',
  },
  segmentBtn: {
    padding: '5px 14px',
    borderRadius: 999,
    border: 'none',
    background: 'transparent',
    color: 'rgba(255,255,255,0.65)',
    fontSize: 13.5,
    fontFamily: 'inherit',
    cursor: 'pointer',
  },
  segmentBtnActive: { background: '#fff', color: '#000', fontWeight: 600 },

  page: { display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 640 },
  pageTitle: { margin: 0, fontSize: 20, fontWeight: 700 },
  placeholder: {
    padding: '28px 16px',
    borderRadius: 14,
    border: '1px dashed rgba(255,255,255,0.14)',
    fontSize: 14.5,
    color: 'rgba(255,255,255,0.45)',
  },
}