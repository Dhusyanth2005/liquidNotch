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
  Music,
  Globe,
  Bell,
  Folder,
  Clipboard,
  Pause,
  SkipBack,
  SkipForward,
  Plus,
  Headphones,
  Settings as SettingsIcon,
  type LucideIcon,
} from 'lucide-react'
import previewCover from './preview-cover.jpg'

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

type SurfaceId = 'forest' | 'black' | 'glass' | 'white' | 'lavender' | 'acrylic'

const ACCENT_PRESETS = [
  { name: 'Sky', hex: '#38bdf8' },
  { name: 'Purple', hex: '#a855f7' },
  { name: 'Pink', hex: '#f472b6' },
  { name: 'Mint', hex: '#34d399' },
  { name: 'Amber', hex: '#f59e0b' },
  { name: 'Coral', hex: '#fb7185' },
  { name: 'Snow', hex: '#f4f4f5' },
]

const FONT_OPTIONS = [
  { id: 'segoe', label: 'Segoe UI', family: "'Segoe UI Variable', 'Segoe UI', system-ui, sans-serif" },
  { id: 'sf', label: 'SF Pro', family: "-apple-system, 'SF Pro Display', system-ui, sans-serif" },
  { id: 'inter', label: 'Inter', family: "'Inter', 'Segoe UI', sans-serif" },
  { id: 'poppins', label: 'Poppins', family: "'Poppins', 'Segoe UI', sans-serif" },
  { id: 'mono', label: 'Cascadia Mono', family: "'Cascadia Code', 'JetBrains Mono', monospace" },
  { id: 'serif', label: 'Georgia', family: "Georgia, 'Times New Roman', serif" },
]

const SURFACE_OPTIONS: {
  id: SurfaceId
  label: string
  bg: string
  border: string
  text: string
  subText: string
  swatch: string
}[] = [
  {
    id: 'forest',
    label: 'Forest',
    bg: 'rgba(0, 0, 0, 0.78)',
    border: '1px solid rgba(255,255,255,0.1)',
    text: '#ffffff',
    subText: 'rgba(255,255,255,0.52)',
    swatch: 'linear-gradient(135deg, rgba(255,255,255,0.14), rgba(0,0,0,0.88))',
  },
  {
    id: 'black',
    label: 'Black',
    bg: '#08080c',
    border: '1px solid rgba(255,255,255,0.12)',
    text: '#ffffff',
    subText: 'rgba(255,255,255,0.52)',
    swatch: '#08080c',
  },
  {
    id: 'glass',
    label: 'Glass',
    bg: 'rgba(18, 18, 26, 0.56)',
    border: '1px solid rgba(255,255,255,0.2)',
    text: '#ffffff',
    subText: 'rgba(255,255,255,0.6)',
    swatch: 'linear-gradient(135deg, rgba(255,255,255,0.28), rgba(18,18,26,0.6))',
  },
  {
    id: 'white',
    label: 'White',
    bg: 'rgba(244, 244, 248, 0.92)',
    border: '1px solid rgba(0,0,0,0.12)',
    text: '#111115',
    subText: 'rgba(17,17,21,0.58)',
    swatch: '#f4f4f8',
  },
  {
    id: 'lavender',
    label: 'Lavender',
    bg: 'rgba(34, 22, 56, 0.86)',
    border: '1px solid rgba(192, 132, 252, 0.28)',
    text: '#faf5ff',
    subText: 'rgba(233, 213, 255, 0.65)',
    swatch: 'linear-gradient(135deg, #6b21a8, #2e1065)',
  },
  {
    id: 'acrylic',
    label: 'Acrylic',
    bg: 'rgba(28, 30, 38, 0.76)',
    border: '1px solid rgba(255,255,255,0.16)',
    text: '#ffffff',
    subText: 'rgba(255,255,255,0.58)',
    swatch: 'linear-gradient(135deg, rgba(148,163,184,0.35), rgba(30,41,59,0.85))',
  },
]

export const Settings: React.FC = () => {
  const [tab, setTab] = useState<Tab>('general')
  const [query, setQuery] = useState('')
  const [previewState, setPreviewState] = useState<'resting' | 'open'>('resting')
  const [previewAmbient, setPreviewAmbient] = useState(false)
  const [runAtStartup, setRunAtStartup] = useState(false)

  // Appearance UI state (no backend wiring yet)
  const [accentColor, setAccentColor] = useState('#38bdf8')
  const [fontId, setFontId] = useState('segoe')
  const [cornerRadius, setCornerRadius] = useState(18)
  const [surface, setSurface] = useState<SurfaceId>('forest')

  const activeFont = FONT_OPTIONS.find((f) => f.id === fontId) ?? FONT_OPTIONS[0]
  const activeSurface = SURFACE_OPTIONS.find((s) => s.id === surface) ?? SURFACE_OPTIONS[0]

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
          {/* Live preview slot (hidden on General) */}
          {tab !== 'general' && (
            <div style={styles.preview}>
              <div style={styles.previewStage}>
                {previewState === 'resting' ? (
                  <div
                    style={{
                      ...styles.previewNotchPill,
                      background: activeSurface.bg,
                      border: activeSurface.border,
                      color: activeSurface.text,
                      borderRadius: cornerRadius,
                      fontFamily: activeFont.family,
                    }}
                  >
                    <img src={previewCover} alt="Album cover" style={styles.previewArtMiniImg} />
                    <div style={styles.previewTrackCol}>
                      <span style={{ ...styles.previewTrackTitle, color: activeSurface.text }}>
                        Blinding Lights
                      </span>
                      <span style={{ ...styles.previewTrackArtist, color: activeSurface.subText }}>
                        The Weeknd
                      </span>
                    </div>
                    <div style={styles.previewEq}>
                      {[7, 13, 9, 12].map((h, i) => (
                        <span
                          key={i}
                          style={{ ...styles.previewEqBar, height: h, background: accentColor }}
                        />
                      ))}
                    </div>
                  </div>
                ) : (
                  <div
                    style={{
                      ...styles.previewNotchOpen,
                      background: activeSurface.bg,
                      border: activeSurface.border,
                      color: activeSurface.text,
                      borderRadius: cornerRadius,
                      fontFamily: activeFont.family,
                      position: 'relative',
                      overflow: 'hidden',
                    }}
                  >
                    {previewAmbient && (
                      <div style={styles.previewAmbientBg} aria-hidden>
                        <motion.div
                          animate={{
                            transform: [
                              'translate(-15%, -10%) scale(1.1) rotate(0deg)',
                              'translate(20%, 10%) scale(1.25) rotate(120deg)',
                              'translate(-5%, 20%) scale(1) rotate(240deg)',
                              'translate(-15%, -10%) scale(1.1) rotate(360deg)',
                            ],
                          }}
                          transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
                          style={{
                            ...styles.previewAmbientBlob,
                            backgroundImage: `url(${previewCover})`,
                          }}
                        />
                        <motion.div
                          animate={{
                            transform: [
                              'translate(20%, 15%) scale(1.2) rotate(0deg)',
                              'translate(-15%, -5%) scale(1) rotate(-140deg)',
                              'translate(10%, -15%) scale(1.15) rotate(-260deg)',
                              'translate(20%, 15%) scale(1.2) rotate(-360deg)',
                            ],
                          }}
                          transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}
                          style={{
                            ...styles.previewAmbientBlob,
                            opacity: 0.72,
                            backgroundImage: `url(${previewCover})`,
                          }}
                        />
                        <div style={styles.previewAmbientScrim} />
                      </div>
                    )}

                    {/* Exact Island panel-tabbar */}
                    <div style={{ ...styles.previewTabBar, position: 'relative', zIndex: 1 }}>
                      <div style={styles.previewTabSpacer} />
                      <div style={styles.previewTabCenter}>
                        {[Music, Globe, Bell, Folder, Clipboard, LayoutGrid, SlidersHorizontal, Headphones].map((Ico, idx) => (
                          <span
                            key={idx}
                            style={{
                              ...styles.previewTabBtn,
                              color: idx === 0 ? activeSurface.text : activeSurface.subText,
                            }}
                          >
                            <Ico size={13} strokeWidth={2} />
                            {idx === 0 && (
                              <span style={{ ...styles.previewTabActiveDot, background: accentColor }} />
                            )}
                          </span>
                        ))}
                        <span style={styles.previewTabSep} />
                        <span style={{ ...styles.previewTabBtn, color: activeSurface.subText }}>
                          <SettingsIcon size={13} strokeWidth={2} />
                        </span>
                      </div>
                      <div style={styles.previewTabRight}>
                        <button
                          type="button"
                          onClick={() => setPreviewAmbient((v) => !v)}
                          title="Toggle album-art ambient background"
                          style={{
                            ...styles.previewPaletteBtn,
                            ...(previewAmbient ? {
                              background: `color-mix(in srgb, ${accentColor} 22%, transparent)`,
                              borderColor: `color-mix(in srgb, ${accentColor} 55%, transparent)`,
                              color: accentColor,
                            } : {}),
                          }}
                        >
                          <Palette size={12} strokeWidth={2} />
                        </button>
                      </div>
                    </div>

                    {/* Exact Island music-tab */}
                    <div style={{ ...styles.previewMusicTab, position: 'relative', zIndex: 1 }}>
                      <div style={styles.previewOpenRow}>
                        <div style={styles.previewArtWrap}>
                          <img src={previewCover} alt="Album cover" style={styles.previewArtImg} />
                          <span style={{ ...styles.previewArtBadge, background: accentColor }}>
                            <Music size={11} color="#09090d" strokeWidth={2.4} />
                          </span>
                        </div>

                        <div style={styles.previewTrackInfo}>
                          <div style={{ fontSize: 15, fontWeight: 700, color: activeSurface.text }}>
                            Blinding Lights
                          </div>
                          <div style={{ fontSize: 12, color: activeSurface.subText }}>
                            The Weeknd
                          </div>
                        </div>

                        <div style={styles.previewMediaBtns}>
                          <SkipBack size={15} fill={activeSurface.text} color={activeSurface.text} />
                          <Pause size={20} fill={activeSurface.text} color={activeSurface.text} />
                          <SkipForward size={15} fill={activeSurface.text} color={activeSurface.text} />
                        </div>
                      </div>

                      {/* Full-width wavy progress bar + timestamps */}
                      <div style={styles.previewWaveBlock}>
                        <div style={styles.previewWaveBar}>
                          <svg width="100%" height="14" viewBox="0 0 440 14" preserveAspectRatio="none">
                            <path
                              d="M0 7 Q7 2 14 7 T28 7 T42 7 T56 7 T70 7 T84 7 T98 7 T112 7 T126 7 T140 7 T154 7 T168 7 T182 7 T196 7 T210 7 T224 7 T238 7 T252 7 T266 7 T280 7 T294 7 T308 7 T322 7 T336 7 T350 7 T364 7"
                              fill="none"
                              stroke={accentColor}
                              strokeWidth="2.2"
                              strokeLinecap="round"
                            />
                            <line
                              x1="364"
                              y1="7"
                              x2="440"
                              y2="7"
                              stroke={surface === 'white' ? 'rgba(0,0,0,0.2)' : 'rgba(255,255,255,0.22)'}
                              strokeWidth="2"
                              strokeLinecap="round"
                            />
                            <rect
                              x="362"
                              y="1.5"
                              width="3"
                              height="11"
                              rx="1.5"
                              fill={activeSurface.text}
                            />
                          </svg>
                        </div>
                        <div style={styles.previewTimeRow}>
                          <span style={{ fontSize: 10.5, color: activeSurface.subText }}>3:39</span>
                          <span style={{ fontSize: 10.5, color: activeSurface.subText }}>-0:23</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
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
          )}

          {/* Page body */}
          <section key={tab} style={styles.page}>
            <h2 style={styles.pageTitle}>{activeLabel}</h2>
            {tab === 'general' ? (
              <div style={styles.card}>
                <div style={styles.rowLast}>
                  <div style={styles.rowText}>
                    <div style={styles.rowLabel}>Run at startup</div>
                    <div style={styles.rowDesc}>
                      Automatically launch LiquidNotch when you sign in to Windows so your notch and taskbar are ready right away.
                    </div>
                  </div>
                  <Toggle checked={runAtStartup} onChange={setRunAtStartup} label="Run at startup" />
                </div>
              </div>
            ) : tab === 'appearance' ? (
              <div style={styles.card}>
                {/* Accent color */}
                <div style={styles.row}>
                  <div style={styles.rowText}>
                    <div style={styles.rowLabel}>Accent color</div>
                    <div style={styles.rowDesc}>Highlight color for active controls and media progress</div>
                  </div>
                  <div style={styles.swatchRow}>
                    {ACCENT_PRESETS.map((c) => {
                      const active = accentColor.toLowerCase() === c.hex.toLowerCase()
                      return (
                        <button
                          key={c.hex}
                          type="button"
                          title={c.name}
                          onClick={() => setAccentColor(c.hex)}
                          style={{
                            ...styles.swatchBtn,
                            background: c.hex,
                            boxShadow: active ? `0 0 0 2px #0b0b10, 0 0 0 3.5px ${c.hex}` : 'none',
                          }}
                        />
                      )
                    })}
                    <label style={styles.customColorWrap} title="Custom color">
                      <input
                        type="color"
                        value={accentColor}
                        onChange={(e) => setAccentColor(e.target.value)}
                        style={styles.customColorInput}
                      />
                      <Plus size={13} strokeWidth={2.4} color="#fff" />
                    </label>
                  </div>
                </div>

                {/* Font style */}
                <div style={styles.row}>
                  <div style={styles.rowText}>
                    <div style={styles.rowLabel}>Font style</div>
                    <div style={styles.rowDesc}>Typography used across the notch and panels</div>
                  </div>
                  <div style={styles.chipGrid}>
                    {FONT_OPTIONS.map((f) => {
                      const active = fontId === f.id
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setFontId(f.id)}
                          style={{
                            ...styles.chipBtn,
                            fontFamily: f.family,
                            ...(active ? styles.chipBtnActive : {}),
                          }}
                        >
                          {f.label}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Corners */}
                <div style={styles.row}>
                  <div style={styles.rowText}>
                    <div style={styles.rowLabel}>Corners</div>
                    <div style={styles.rowDesc}>Adjust corner roundness ({cornerRadius} px)</div>
                  </div>
                  <div style={styles.progressSliderWrap}>
                    <div style={styles.progressTrack}>
                      <div
                        style={{
                          ...styles.progressFill,
                          width: `${(cornerRadius / 28) * 100}%`,
                          background: accentColor,
                        }}
                      />
                      <input
                        type="range"
                        min={0}
                        max={28}
                        value={cornerRadius}
                        onChange={(e) => setCornerRadius(Number(e.target.value))}
                        style={styles.progressRangeInput}
                        aria-label="Corner radius"
                      />
                    </div>
                    <span style={styles.progressVal}>{cornerRadius}px</span>
                  </div>
                </div>

                {/* Surface */}
                <div style={styles.rowLast}>
                  <div style={styles.rowText}>
                    <div style={styles.rowLabel}>Surface</div>
                    <div style={styles.rowDesc}>Choose notch and panel material theme</div>
                  </div>
                  <div style={styles.surfaceGrid}>
                    {SURFACE_OPTIONS.map((s) => {
                      const active = surface === s.id
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setSurface(s.id)}
                          style={{
                            ...styles.surfaceBtn,
                            ...(active ? styles.surfaceBtnActive : {}),
                          }}
                        >
                          <span style={{ ...styles.surfaceDot, background: s.swatch }} />
                          <span>{s.label}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <div style={styles.placeholder}>Settings for “{activeLabel}” will go here.</div>
            )}
          </section>
        </main>
      </div>
    </div>
  )
}

const Toggle: React.FC<{ checked: boolean; onChange: (v: boolean) => void; label: string }> = ({
  checked,
  onChange,
  label,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={() => onChange(!checked)}
    style={{
      ...styles.toggle,
      background: checked ? 'rgba(255,255,255,0.42)' : 'rgba(255,255,255,0.14)',
    }}
  >
    <span
      style={{
        ...styles.toggleKnob,
        transform: checked ? 'translateX(18px)' : 'translateX(0px)',
      }}
    />
  </button>
)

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
    height: 268,
    display: 'grid',
    placeItems: 'start center',
    paddingTop: 22,
    background: 'linear-gradient(135deg, rgba(56,189,248,0.22), rgba(168,85,247,0.22))',
  },
  previewNotchPill: {
    width: 220,
    height: 36,
    padding: '0 10px',
    display: 'flex',
    alignItems: 'center',
    gap: 9,
    backdropFilter: 'blur(28px) saturate(140%)',
    boxShadow: '0 10px 30px rgba(0,0,0,0.45)',
    transition: 'all 0.22s ease',
  },
  previewArtMiniImg: {
    width: 24,
    height: 24,
    borderRadius: 6,
    objectFit: 'cover',
    flexShrink: 0,
  },
  previewTrackCol: {
    flex: 1,
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: 1,
  },
  previewTrackTitle: {
    fontSize: 12,
    fontWeight: 600,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  previewTrackArtist: {
    fontSize: 10.5,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  previewEq: { display: 'flex', alignItems: 'flex-end', gap: 2, height: 16, flexShrink: 0 },
  previewEqBar: { width: 2.5, borderRadius: 2 },
  previewNotchOpen: {
    width: 490,
    height: 214,
    padding: '8px 14px 12px',
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    backdropFilter: 'blur(28px) saturate(140%)',
    boxShadow: '0 14px 36px rgba(0,0,0,0.5)',
    transition: 'all 0.22s ease',
  },
  previewTabBar: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexShrink: 0,
  },
  previewTabSpacer: { width: 28 },
  previewTabCenter: { display: 'flex', alignItems: 'center', gap: 2 },
  previewTabBtn: {
    position: 'relative',
    width: 26,
    height: 24,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewTabActiveDot: {
    position: 'absolute',
    bottom: 0,
    width: 3.5,
    height: 3.5,
    borderRadius: '50%',
  },
  previewTabSep: {
    width: 1,
    height: 14,
    background: 'rgba(255,255,255,0.12)',
    margin: '0 4px',
  },
  previewTabRight: { width: 28, display: 'flex', justifyContent: 'flex-end' },
  previewPaletteBtn: {
    width: 24,
    height: 24,
    borderRadius: 8,
    background: 'rgba(255,255,255,0.06)',
    border: '1px solid rgba(255,255,255,0.12)',
    color: 'rgba(255,255,255,0.68)',
    display: 'grid',
    placeItems: 'center',
    cursor: 'pointer',
    transition: 'background 0.14s, color 0.14s, border-color 0.14s',
  },
  previewPaletteBtnActive: {
    background: 'rgba(216, 180, 254, 0.22)',
    borderColor: 'rgba(216, 180, 254, 0.55)',
    color: '#e9d5ff',
  },
  previewAmbientBg: {
    position: 'absolute',
    inset: 0,
    zIndex: 0,
    overflow: 'hidden',
    pointerEvents: 'none',
    borderRadius: 'inherit',
    background: '#0c0c10',
  },
  previewAmbientBlob: {
    position: 'absolute',
    inset: '-25%',
    backgroundSize: 'cover',
    backgroundPosition: 'center',
    filter: 'blur(34px) saturate(2.1) brightness(0.85)',
  },
  previewAmbientScrim: {
    position: 'absolute',
    inset: 0,
    background:
      'radial-gradient(circle at 22% 50%, rgba(12, 12, 16, 0.12), rgba(10, 10, 14, 0.48))',
  },
  previewMusicTab: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    gap: 10,
    padding: '2px 4px 0',
  },
  previewOpenRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 14,
  },
  previewArtWrap: { position: 'relative', width: 78, height: 78, flexShrink: 0 },
  previewArtImg: {
    width: 78,
    height: 78,
    borderRadius: 12,
    objectFit: 'cover',
    display: 'block',
    boxShadow: '0 6px 22px rgba(0,0,0,0.45)',
  },
  previewArtBadge: {
    position: 'absolute',
    bottom: -4,
    right: -5,
    width: 24,
    height: 24,
    borderRadius: 8,
    border: '2px solid #0c0c10',
    display: 'grid',
    placeItems: 'center',
  },
  previewTrackInfo: {
    flex: 1,
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
  },
  previewMediaBtns: {
    display: 'flex',
    alignItems: 'center',
    gap: 14,
    flexShrink: 0,
  },
  previewWaveBlock: {
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
  },
  previewWaveBar: {
    width: '100%',
    height: 14,
    display: 'flex',
    alignItems: 'center',
  },
  previewTimeRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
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

  page: { display: 'flex', flexDirection: 'column', gap: 12, width: '100%' },
  pageTitle: { margin: 0, fontSize: 20, fontWeight: 700 },
  card: {
    background: 'rgba(255,255,255,0.035)',
    border: HAIRLINE,
    borderRadius: 14,
    padding: '0 16px',
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 18,
    padding: '14px 0',
    borderBottom: HAIRLINE,
  },
  rowLast: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 18,
    padding: '14px 0',
  },
  swatchRow: { display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 },
  swatchBtn: {
    width: 20,
    height: 20,
    borderRadius: '50%',
    border: 'none',
    cursor: 'pointer',
    transition: 'transform 0.12s ease',
  },
  customColorWrap: {
    position: 'relative',
    width: 22,
    height: 22,
    borderRadius: '50%',
    border: '1px dashed rgba(255,255,255,0.45)',
    display: 'grid',
    placeItems: 'center',
    cursor: 'pointer',
    overflow: 'hidden',
  },
  customColorInput: {
    position: 'absolute',
    inset: 0,
    opacity: 0,
    width: '100%',
    height: '100%',
    cursor: 'pointer',
  },
  chipGrid: {
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 6,
    maxWidth: 300,
  },
  chipBtn: {
    padding: '5px 10px',
    borderRadius: 8,
    border: '1px solid rgba(255,255,255,0.12)',
    background: 'rgba(255,255,255,0.04)',
    color: 'rgba(255,255,255,0.72)',
    fontSize: 12,
    cursor: 'pointer',
  },
  chipBtnActive: {
    background: 'rgba(255,255,255,0.16)',
    borderColor: 'rgba(255,255,255,0.4)',
    color: '#fff',
    fontWeight: 600,
  },
  progressSliderWrap: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    flexShrink: 0,
  },
  progressTrack: {
    position: 'relative',
    width: 150,
    height: 8,
    borderRadius: 999,
    background: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
  },
  progressFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 999,
    pointerEvents: 'none',
  },
  progressRangeInput: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    opacity: 0,
    cursor: 'pointer',
  },
  progressVal: {
    width: 34,
    textAlign: 'right',
    fontSize: 12,
    fontWeight: 600,
    color: 'rgba(255,255,255,0.75)',
  },
  surfaceGrid: {
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 6,
    maxWidth: 310,
  },
  surfaceBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: '5px 10px',
    borderRadius: 8,
    border: '1px solid rgba(255,255,255,0.12)',
    background: 'rgba(255,255,255,0.04)',
    color: 'rgba(255,255,255,0.75)',
    fontSize: 12,
    fontFamily: 'inherit',
    cursor: 'pointer',
  },
  surfaceBtnActive: {
    background: 'rgba(255,255,255,0.16)',
    borderColor: 'rgba(255,255,255,0.45)',
    color: '#fff',
    fontWeight: 600,
  },
  surfaceDot: {
    width: 12,
    height: 12,
    borderRadius: '50%',
    border: '1px solid rgba(255,255,255,0.28)',
    flexShrink: 0,
  },
  rowText: { display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 },
  rowLabel: { fontSize: 14, fontWeight: 600, color: '#fff' },
  rowDesc: { fontSize: 12.5, lineHeight: 1.45, color: 'rgba(255,255,255,0.52)' },
  toggle: {
    width: 42,
    height: 24,
    borderRadius: 999,
    border: 'none',
    padding: 3,
    cursor: 'pointer',
    flexShrink: 0,
    display: 'flex',
    alignItems: 'center',
    transition: 'background 0.16s ease',
  },
  toggleKnob: {
    width: 18,
    height: 18,
    borderRadius: '50%',
    background: '#fff',
    boxShadow: '0 1px 3px rgba(0,0,0,0.35)',
    transition: 'transform 0.16s ease',
  },
  placeholder: {
    padding: '28px 16px',
    borderRadius: 14,
    border: '1px dashed rgba(255,255,255,0.14)',
    fontSize: 14.5,
    color: 'rgba(255,255,255,0.45)',
  },
}