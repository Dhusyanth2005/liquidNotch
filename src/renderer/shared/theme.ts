// LiquidNotch Design System — Shared Theme Tokens

export const theme = {
  // Glass effect variables
  glass: {
    bg: 'rgba(20, 20, 30, 0.72)',
    bgDark: 'rgba(10, 10, 15, 0.92)',
    border: 'rgba(255, 255, 255, 0.14)',
    borderLight: 'rgba(255, 255, 255, 0.08)',
    blur: 'blur(32px) saturate(180%)',
    blurStrong: 'blur(40px) saturate(200%)',
    shadow: '0 8px 40px rgba(0, 0, 0, 0.5), 0 2px 8px rgba(0,0,0,0.3)',
    shadowDeep: '0 20px 60px rgba(0,0,0,0.6)',
    radius: '22px',
    radiusLg: '24px',
    radiusSm: '14px',
  },

  // Colors
  colors: {
    text: {
      primary: 'rgba(255, 255, 255, 0.95)',
      secondary: 'rgba(255, 255, 255, 0.55)',
      tertiary: 'rgba(255, 255, 255, 0.35)',
    },
    accent: {
      blue: '#0a84ff',
      green: '#30d158',
      orange: '#ff9f0a',
      red: '#ff453a',
      purple: '#bf5af2',
    },
    indicator: 'rgba(255, 255, 255, 0.9)',
    tile: {
      bg: 'rgba(255, 255, 255, 0.07)',
      bgActive: 'rgba(255, 255, 255, 0.14)',
      border: 'rgba(255, 255, 255, 0.09)',
    },
  },

  // Typography
  font: {
    family: "-apple-system, 'SF Pro Text', 'Segoe UI', system-ui, sans-serif",
    display: "-apple-system, 'SF Pro Display', 'Segoe UI', system-ui, sans-serif",
    mono: "'SF Mono', 'Cascadia Code', 'Consolas', monospace",
  },

  // Animation presets
  spring: {
    fast: { type: 'spring' as const, stiffness: 400, damping: 22 },
    normal: { type: 'spring' as const, stiffness: 300, damping: 24 },
    slow: { type: 'spring' as const, stiffness: 200, damping: 26 },
    bouncy: { type: 'spring' as const, stiffness: 500, damping: 20 },
  },

  // Sizes
  taskbar: {
    defaultHeight: 64,
    defaultWidth: 600,
    iconSize: 36,
    padding: 16,
    gap: 6,
  },

  island: {
    compactWidth: 200,
    compactHeight: 36,
    musicWidth: 340,
    musicHeight: 130,
    volumeWidth: 220,
    volumeHeight: 80,
    notifWidth: 300,
    notifHeight: 90,
  },

  controls: {
    panelWidth: 360,
    panelHeight: 480,
  },
} as const

export type Theme = typeof theme
