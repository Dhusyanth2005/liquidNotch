import React, { useState, useEffect } from 'react'
import { motion } from 'framer-motion'

type Tab = 'taskbar' | 'island' | 'general'

interface Config {
  taskbar: {
    position: string
    height: number
    width: number
    opacity: number
    blur: number
    autohide: boolean
    iconSize: number
  }
  island: {
    width: number
    height: number
    expandedWidth: number
    expandedHeight: number
    showMusicWidget: boolean
    showNotifications: boolean
    animationSpeed: string
  }
  hideWindowsTaskbar: boolean
  launchAtStartup: boolean
  theme: string
}

export const Settings: React.FC = () => {
  const [tab, setTab] = useState<Tab>('taskbar')
  const [config, setConfig] = useState<Config | null>(null)
  const api = (window as any).electronAPI

  useEffect(() => {
    api?.getAllConfig?.().then((cfg: Config) => setConfig(cfg))
  }, [api])

  const update = async (key: string, value: any) => {
    setConfig(prev => {
      if (!prev) return prev
      const parts = key.split('.')
      if (parts.length === 2) {
        const [section, field] = parts
        return { ...prev, [section]: { ...(prev as any)[section], [field]: value } }
      }
      return { ...prev, [key]: value }
    })
    await api?.setConfig?.(key.split('.')[0], key.split('.').length > 1
      ? { ...(config as any)[key.split('.')[0]], [key.split('.')[1]]: value }
      : value)
  }

  if (!config) return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height:'100vh', color:'rgba(255,255,255,0.4)', fontFamily:'system-ui' }}>
      Loading…
    </div>
  )

  const tabs: { id: Tab; label: string; icon: string }[] = [
    { id: 'taskbar', label: 'Taskbar', icon: '⬛' },
    { id: 'island', label: 'Dynamic Island', icon: '⬤' },
    { id: 'general', label: 'General', icon: '⚙' },
  ]

  return (
    <div style={styles.root}>
      {/* Sidebar */}
      <div style={styles.sidebar}>
        <div style={styles.sidebarHeader}>
          <span style={styles.appName}>LiquidNotch</span>
          <span style={styles.appVersion}>v0.1.0</span>
        </div>
        {tabs.map(t => (
          <motion.button
            key={t.id}
            style={{ ...styles.tabBtn, ...(tab === t.id ? styles.tabBtnActive : {}) }}
            onClick={() => setTab(t.id)}
            whileHover={{ backgroundColor: 'rgba(255,255,255,0.08)' }}
          >
            <span>{t.icon}</span>
            {t.label}
          </motion.button>
        ))}
      </div>

      {/* Content */}
      <div style={styles.content}>
        {tab === 'taskbar' && (
          <Section title="Taskbar Settings">
            <SettingRow label="Position" description="Where to place the taskbar">
              <select
                style={styles.select}
                value={config.taskbar.position}
                onChange={e => update('taskbar.position', e.target.value)}
              >
                {['bottom','top','left','right'].map(p => (
                  <option key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</option>
                ))}
              </select>
            </SettingRow>

            <SettingRow label="Height" description="Taskbar height in pixels">
              <SliderInput
                value={config.taskbar.height}
                min={40} max={96}
                onChange={v => update('taskbar.height', v)}
              />
            </SettingRow>

            <SettingRow label="Width" description="Taskbar width in pixels">
              <SliderInput
                value={config.taskbar.width}
                min={200} max={1600}
                onChange={v => update('taskbar.width', v)}
              />
            </SettingRow>

            <SettingRow label="Opacity" description="Transparency of the glass effect">
              <SliderInput
                value={Math.round(config.taskbar.opacity * 100)}
                min={20} max={100}
                onChange={v => update('taskbar.opacity', v / 100)}
                suffix="%"
              />
            </SettingRow>

            <SettingRow label="Blur" description="Backdrop blur intensity">
              <SliderInput
                value={config.taskbar.blur}
                min={0} max={64}
                onChange={v => update('taskbar.blur', v)}
                suffix="px"
              />
            </SettingRow>

            <SettingRow label="Icon Size" description="Size of app icons">
              <SliderInput
                value={config.taskbar.iconSize}
                min={20} max={56}
                onChange={v => update('taskbar.iconSize', v)}
                suffix="px"
              />
            </SettingRow>

            <SettingRow label="Auto-hide" description="Hide taskbar when not in use">
              <Toggle value={config.taskbar.autohide} onChange={v => update('taskbar.autohide', v)} />
            </SettingRow>
          </Section>
        )}

        {tab === 'island' && (
          <Section title="Dynamic Island Settings">
            <SettingRow label="Show Music Widget" description="Display currently playing music">
              <Toggle value={config.island.showMusicWidget} onChange={v => update('island.showMusicWidget', v)} />
            </SettingRow>
            <SettingRow label="Show Notifications" description="Display notification previews">
              <Toggle value={config.island.showNotifications} onChange={v => update('island.showNotifications', v)} />
            </SettingRow>
            <SettingRow label="Animation Speed" description="Speed of expand/collapse animations">
              <select
                style={styles.select}
                value={config.island.animationSpeed}
                onChange={e => update('island.animationSpeed', e.target.value)}
              >
                {['slow','normal','fast'].map(s => (
                  <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
                ))}
              </select>
            </SettingRow>
          </Section>
        )}

        {tab === 'general' && (
          <Section title="General Settings">
            <SettingRow label="Hide Windows Taskbar" description="Hides the native Windows taskbar (requires restart)">
              <Toggle value={config.hideWindowsTaskbar} onChange={v => update('hideWindowsTaskbar', v)} />
            </SettingRow>
            <SettingRow label="Launch at Startup" description="Start LiquidNotch when Windows starts">
              <Toggle value={config.launchAtStartup} onChange={v => update('launchAtStartup', v)} />
            </SettingRow>
            <SettingRow label="Theme" description="Color scheme">
              <select
                style={styles.select}
                value={config.theme}
                onChange={e => update('theme', e.target.value)}
              >
                {['dark','light','auto'].map(t => (
                  <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>
                ))}
              </select>
            </SettingRow>
          </Section>
        )}
      </div>
    </div>
  )
}

// Sub-components
const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <motion.div
    initial={{ opacity: 0, y: 8 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.2 }}
    style={styles.section}
  >
    <h2 style={styles.sectionTitle}>{title}</h2>
    <div style={styles.settingsList}>{children}</div>
  </motion.div>
)

const SettingRow: React.FC<{ label: string; description: string; children: React.ReactNode }> = ({ label, description, children }) => (
  <div style={styles.settingRow}>
    <div style={styles.settingInfo}>
      <span style={styles.settingLabel}>{label}</span>
      <span style={styles.settingDesc}>{description}</span>
    </div>
    <div style={styles.settingControl}>{children}</div>
  </div>
)

const Toggle: React.FC<{ value: boolean; onChange: (v: boolean) => void }> = ({ value, onChange }) => (
  <motion.div
    onClick={() => onChange(!value)}
    style={{ ...styles.toggle, background: value ? '#0a84ff' : 'rgba(255,255,255,0.12)' }}
    whileTap={{ scale: 0.95 }}
  >
    <motion.div
      style={styles.toggleThumb}
      animate={{ x: value ? 20 : 2 }}
      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
    />
  </motion.div>
)

const SliderInput: React.FC<{ value: number; min: number; max: number; onChange: (v: number) => void; suffix?: string }> = ({ value, min, max, onChange, suffix = '' }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 160 }}>
    <input
      type="range" min={min} max={max} value={value}
      onChange={e => onChange(Number(e.target.value))}
      style={{ flex: 1, accentColor: '#0a84ff' }}
    />
    <span style={{ color: 'rgba(255,255,255,0.7)', fontSize: 12, minWidth: 36, textAlign:'right' }}>
      {value}{suffix}
    </span>
  </div>
)

// Styles
const styles: Record<string, React.CSSProperties> = {
  root: { display:'flex', height:'100vh', background:'#0f0f17', color:'#fff', fontFamily:'-apple-system,Segoe UI,system-ui,sans-serif', overflow:'hidden' },
  sidebar: { width:200, background:'rgba(255,255,255,0.03)', borderRight:'1px solid rgba(255,255,255,0.07)', display:'flex', flexDirection:'column', padding:'20px 12px', gap:4, flexShrink:0 },
  sidebarHeader: { padding:'0 8px 20px', display:'flex', flexDirection:'column', gap:2 },
  appName: { fontSize:16, fontWeight:700, color:'rgba(255,255,255,0.95)', letterSpacing:'-0.3px' },
  appVersion: { fontSize:11, color:'rgba(255,255,255,0.3)' },
  tabBtn: { display:'flex', alignItems:'center', gap:8, padding:'9px 12px', borderRadius:10, border:'none', background:'transparent', color:'rgba(255,255,255,0.65)', cursor:'pointer', fontSize:13, fontWeight:500, textAlign:'left', transition:'all 0.15s ease' },
  tabBtnActive: { background:'rgba(255,255,255,0.1)', color:'rgba(255,255,255,0.95)' },
  content: { flex:1, padding:'28px 32px', overflowY:'auto' },
  section: { maxWidth:580 },
  sectionTitle: { fontSize:18, fontWeight:700, color:'rgba(255,255,255,0.95)', marginBottom:20, letterSpacing:'-0.3px' },
  settingsList: { display:'flex', flexDirection:'column', gap:0 },
  settingRow: { display:'flex', alignItems:'center', justifyContent:'space-between', padding:'14px 0', borderBottom:'1px solid rgba(255,255,255,0.06)' },
  settingInfo: { display:'flex', flexDirection:'column', gap:3 },
  settingLabel: { fontSize:13, fontWeight:500, color:'rgba(255,255,255,0.9)' },
  settingDesc: { fontSize:11, color:'rgba(255,255,255,0.4)' },
  settingControl: { flexShrink:0 },
  select: { background:'rgba(255,255,255,0.08)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:8, color:'#fff', padding:'6px 10px', fontSize:13, cursor:'pointer' },
  toggle: { width:44, height:26, borderRadius:13, padding:2, cursor:'pointer', display:'flex', alignItems:'center', transition:'background 0.2s ease' },
  toggleThumb: { width:22, height:22, borderRadius:11, background:'#fff', boxShadow:'0 1px 4px rgba(0,0,0,0.3)' }
}
