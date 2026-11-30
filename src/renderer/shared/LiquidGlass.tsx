import React from 'react'
import { motion } from 'framer-motion'

interface LiquidGlassProps {
  children: React.ReactNode
  className?: string
  style?: React.CSSProperties
  radius?: number
  blur?: number
  opacity?: number
  onClick?: () => void
  animate?: boolean
}

/**
 * Reusable Liquid Glass wrapper component.
 * Applies backdrop-filter blur, translucent background, and border glass effect.
 */
export const LiquidGlass: React.FC<LiquidGlassProps> = ({
  children,
  className = '',
  style = {},
  radius = 22,
  blur = 32,
  opacity = 0.72,
  onClick,
  animate = true,
}) => {
  const glassStyle: React.CSSProperties = {
    background: `rgba(20, 20, 30, ${opacity})`,
    backdropFilter: `blur(${blur}px) saturate(180%)`,
    WebkitBackdropFilter: `blur(${blur}px) saturate(180%)`,
    border: '1px solid rgba(255, 255, 255, 0.14)',
    borderRadius: radius,
    boxShadow: '0 8px 40px rgba(0,0,0,0.5), 0 2px 8px rgba(0,0,0,0.3)',
    ...style,
  }

  if (animate) {
    return (
      <motion.div
        className={className}
        style={glassStyle}
        onClick={onClick}
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ type: 'spring', stiffness: 300, damping: 24 }}
      >
        {children}
      </motion.div>
    )
  }

  return (
    <div className={className} style={glassStyle} onClick={onClick}>
      {children}
    </div>
  )
}

/**
 * Animated glass button with hover effect.
 */
export const GlassButton: React.FC<{
  children: React.ReactNode
  onClick?: () => void
  active?: boolean
  title?: string
  className?: string
}> = ({ children, onClick, active = false, title, className = '' }) => (
  <motion.button
    className={className}
    onClick={onClick}
    title={title}
    style={{
      background: active ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.07)',
      border: '1px solid rgba(255,255,255,0.1)',
      borderRadius: 12,
      color: 'rgba(255,255,255,0.9)',
      cursor: 'pointer',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '8px 12px',
      gap: 6,
      fontSize: 13,
      fontWeight: 500,
      transition: 'background 0.15s ease',
    }}
    whileHover={{ scale: 1.03, backgroundColor: 'rgba(255,255,255,0.12)' }}
    whileTap={{ scale: 0.95 }}
  >
    {children}
  </motion.button>
)
