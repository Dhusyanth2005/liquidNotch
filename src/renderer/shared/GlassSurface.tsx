import React, { useEffect, useId, useMemo, useRef, useState } from 'react'

export type GlassSurfaceOptions = {
  enabled?: boolean
  width?: number | string
  height?: number | string
  borderRadius?: number
  borderWidth?: number
  brightness?: number
  opacity?: number
  blur?: number
  displace?: number
  backgroundOpacity?: number
  saturation?: number
  distortionScale?: number
  redOffset?: number
  greenOffset?: number
  blueOffset?: number
  xChannel?: 'R' | 'G' | 'B'
  yChannel?: 'R' | 'G' | 'B'
  mixBlendMode?: React.CSSProperties['mixBlendMode']
  refraction?: boolean
  clipPath2d?: string
  edgeInsetX?: number
  animating?: boolean
}

export type GlassSurfaceProps = GlassSurfaceOptions & {
  children?: React.ReactNode
  className?: string
  style?: React.CSSProperties
}

export type GlassSurfaceSvgData = {
  filterId: string
  displace: number
  mapUrl: string
  distortionScale: number
  redOffset: number
  greenOffset: number
  blueOffset: number
  xChannel: 'R' | 'G' | 'B'
  yChannel: 'R' | 'G' | 'B'
}

const SVG_SHADOW = [
  '0 0 2px 1px rgba(255, 255, 255, 0.22) inset',
  '0 0 10px 4px rgba(255, 255, 255, 0.08) inset',
  '0px 4px 16px rgba(17, 17, 26, 0.14)',
  '0px 8px 24px rgba(17, 17, 26, 0.14)',
  '0px 16px 40px rgba(17, 17, 26, 0.16)',
].join(', ')

const FALLBACK_SHADOW = [
  'inset 0 1px 0 0 rgba(255, 255, 255, 0.28)',
  'inset 0 -1px 0 0 rgba(255, 255, 255, 0.08)',
  '0px 8px 28px rgba(0, 0, 0, 0.28)',
].join(', ')

function checkSupportsSvgFilters(filterId: string): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false
  const isWebkit = /Safari/.test(navigator.userAgent) && !/Chrome|Chromium|Edg|OPR/.test(navigator.userAgent)
  const isFirefox = /Firefox/.test(navigator.userAgent)
  if (isWebkit || isFirefox) return false
  const div = document.createElement('div')
  div.style.backdropFilter = `url(#${filterId})`
  return div.style.backdropFilter !== ''
}

function buildDisplacementMapUrl(params: {
  width: number
  height: number
  borderRadius: number
  borderWidth: number
  brightness: number
  opacity: number
  blur: number
  mixBlendMode: string
  redGradId: string
  blueGradId: string
  softId: string
  maskId: string
  clipPath2d?: string
  edgeInsetX?: number
  animating?: boolean
}) {
  const {
    width,
    height,
    borderRadius,
    borderWidth,
    brightness,
    opacity,
    blur,
    mixBlendMode,
    redGradId,
    blueGradId,
    softId,
    maskId,
    clipPath2d,
    edgeInsetX = 0,
  } = params

  const actualWidth = Math.max(2, Math.round(width))
  const actualHeight = Math.max(2, Math.round(height))
  const innerW = Math.max(2, actualWidth - edgeInsetX * 2)
  const edgeSize = Math.min(innerW, actualHeight) * (borderWidth * 0.5)
  const clampedR = Math.min(borderRadius, innerW / 2, actualHeight / 2)

  const maskShape = clipPath2d
    ? `<path d="${clipPath2d}" fill="white"/>`
    : `<rect x="0" y="0" width="${actualWidth}" height="${actualHeight}" rx="${clampedR}" fill="white"/>`

  const svgContent = `
    <svg width="${actualWidth}" height="${actualHeight}" viewBox="0 0 ${actualWidth} ${actualHeight}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <mask id="${maskId}">
          ${maskShape}
        </mask>
        <linearGradient id="${redGradId}" x1="100%" y1="0%" x2="0%" y2="0%">
          <stop offset="0%" stop-color="#0000"/>
          <stop offset="100%" stop-color="red"/>
        </linearGradient>
        <linearGradient id="${blueGradId}" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#0000"/>
          <stop offset="100%" stop-color="blue"/>
        </linearGradient>
        <filter id="${softId}" filterUnits="userSpaceOnUse" x="0" y="0" width="${actualWidth}" height="${actualHeight}" color-interpolation-filters="sRGB">
          <feGaussianBlur stdDeviation="${blur}" />
        </filter>
      </defs>
      <g mask="url(#${maskId})">
        <rect x="0" y="0" width="${actualWidth}" height="${actualHeight}" fill="black"></rect>
        <rect x="${edgeInsetX}" y="0" width="${innerW}" height="${actualHeight}" rx="${clampedR}" fill="url(#${redGradId})" />
        <rect x="${edgeInsetX}" y="0" width="${innerW}" height="${actualHeight}" rx="${clampedR}" fill="url(#${blueGradId})" style="mix-blend-mode: ${mixBlendMode}" />
        <rect x="${edgeInsetX + edgeSize}" y="${edgeSize}" width="${Math.max(0, innerW - edgeSize * 2)}" height="${Math.max(0, actualHeight - edgeSize * 2)}" rx="${clampedR}" fill="hsl(0 0% ${brightness}% / ${opacity})" filter="url(#${softId})" />
      </g>
    </svg>
  `
  return `data:image/svg+xml,${encodeURIComponent(svgContent)}`
}

/**
 * React Bits <GlassSurface /> refraction hook for existing containers (such as Framer Motion pills/panels).
 */
export function useGlassSurface({
  enabled = true,
  borderRadius = 20,
  borderWidth = 0.07,
  brightness = 50,
  opacity = 0.93,
  blur = 11,
  displace = 0.5,
  backgroundOpacity = 0.34,
  saturation = 1.4,
  distortionScale = -180,
  redOffset = 0,
  greenOffset = 10,
  blueOffset = 20,
  xChannel = 'R',
  yChannel = 'G',
  mixBlendMode = 'difference',
  refraction = true,
  clipPath2d,
  edgeInsetX = 0,
  animating = false,
}: GlassSurfaceOptions) {
  const uniqueId = useId().replace(/:/g, '-')
  const filterId = `glass-filter-${uniqueId}`
  const redGradId = `red-grad-${uniqueId}`
  const blueGradId = `blue-grad-${uniqueId}`
  const softId = `soft-${uniqueId}`
  const maskId = `mask-${uniqueId}`

  const ref = useRef<HTMLDivElement>(null)
  const [svgSupported, setSvgSupported] = useState(false)
  const [size, setSize] = useState({ w: 400, h: 200 })

  useEffect(() => {
    setSvgSupported(checkSupportsSvgFilters(filterId))
  }, [filterId])

  useEffect(() => {
    if (!enabled || animating) return
    const el = ref.current
    if (!el) return

    let timer: number | null = null
    let hasMeasured = false

    const update = (w: number, h: number) => {
      const nw = Math.max(2, Math.round(w))
      const nh = Math.max(2, Math.round(h))
      if (!hasMeasured) {
        hasMeasured = true
        setSize((prev) => (prev.w === nw && prev.h === nh ? prev : { w: nw, h: nh }))
        return
      }
      if (timer !== null) window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        timer = null
        setSize((prev) => (prev.w === nw && prev.h === nh ? prev : { w: nw, h: nh }))
      }, 150)
    }

    const rect = el.getBoundingClientRect()
    if (rect.width > 1 && rect.height > 1) update(rect.width, rect.height)

    const ro = new ResizeObserver(([entry]) => {
      if (!entry) return
      const box = entry.borderBoxSize?.[0]
      update(box?.inlineSize ?? entry.contentRect.width, box?.blockSize ?? entry.contentRect.height)
    })
    ro.observe(el)
    return () => {
      ro.disconnect()
      if (timer !== null) window.clearTimeout(timer)
    }
  }, [enabled, animating])

  const refractive = enabled && svgSupported && refraction && !animating
  const mixBlendStr = String(mixBlendMode)
  const mapUrl = useMemo(() => {
    if (!refractive) return ''
    return buildDisplacementMapUrl({
      width: size.w,
      height: size.h,
      borderRadius,
      borderWidth,
      brightness,
      opacity,
      blur,
      mixBlendMode: mixBlendStr,
      redGradId,
      blueGradId,
      softId,
      maskId,
      clipPath2d,
      edgeInsetX,
    })
  }, [
    refractive,
    size.w,
    size.h,
    borderRadius,
    borderWidth,
    brightness,
    opacity,
    blur,
    mixBlendStr,
    redGradId,
    blueGradId,
    softId,
    maskId,
    clipPath2d,
    edgeInsetX,
  ])

  if (!enabled) {
    return {
      ref,
      svgData: null as GlassSurfaceSvgData | null,
      backgroundColor: undefined,
      backdropFilter: undefined,
      boxShadow: undefined,
    }
  }

  const backdropFilter = refractive
    ? `url(#${filterId}) saturate(${saturation})`
    : `blur(14px) saturate(${saturation * 1.25}) brightness(0.95)`

  const backgroundColor = `rgba(0, 0, 0, ${backgroundOpacity})`
  const boxShadow = refractive ? SVG_SHADOW : FALLBACK_SHADOW

  return {
    ref,
    svgData: refractive
      ? ({
          filterId,
          displace,
          mapUrl,
          distortionScale,
          redOffset,
          greenOffset,
          blueOffset,
          xChannel,
          yChannel,
        } satisfies GlassSurfaceSvgData)
      : null,
    backgroundColor,
    backdropFilter,
    boxShadow,
  }
}

export const GlassSurfaceSvg: React.FC<{ data: GlassSurfaceSvgData | null }> = ({ data }) => {
  if (!data) return null
  const {
    filterId,
    displace,
    mapUrl,
    distortionScale,
    redOffset,
    greenOffset,
    blueOffset,
    xChannel,
    yChannel,
  } = data

  return (
    <svg
      aria-hidden="true"
      style={{
        pointerEvents: 'none',
        position: 'absolute',
        inset: 0,
        zIndex: -10,
        width: '100%',
        height: '100%',
        opacity: 0,
      }}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <filter id={filterId} colorInterpolationFilters="sRGB" x="0%" y="0%" width="100%" height="100%">
          <feImage
            href={mapUrl}
            x="0"
            y="0"
            width="100%"
            height="100%"
            preserveAspectRatio="none"
            result="map"
          />

          <feDisplacementMap
            in="SourceGraphic"
            in2="map"
            scale={distortionScale + redOffset}
            xChannelSelector={xChannel}
            yChannelSelector={yChannel}
            result="dispRed"
          />
          <feColorMatrix
            in="dispRed"
            type="matrix"
            values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"
            result="red"
          />

          <feDisplacementMap
            in="SourceGraphic"
            in2="map"
            scale={distortionScale + greenOffset}
            xChannelSelector={xChannel}
            yChannelSelector={yChannel}
            result="dispGreen"
          />
          <feColorMatrix
            in="dispGreen"
            type="matrix"
            values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"
            result="green"
          />

          <feDisplacementMap
            in="SourceGraphic"
            in2="map"
            scale={distortionScale + blueOffset}
            xChannelSelector={xChannel}
            yChannelSelector={yChannel}
            result="dispBlue"
          />
          <feColorMatrix
            in="dispBlue"
            type="matrix"
            values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"
            result="blue"
          />

          <feBlend in="red" in2="green" mode="screen" result="rg" />
          <feBlend in="rg" in2="blue" mode="screen" result="output" />
          <feGaussianBlur in="output" stdDeviation={displace} result="blurred" />
          <feComposite in="blurred" in2="map" operator="in" />
        </filter>
      </defs>
    </svg>
  )
}

const GlassSurface: React.FC<GlassSurfaceProps> = ({
  children,
  width = 200,
  height = 80,
  borderRadius = 20,
  className = '',
  style = {},
  ...options
}) => {
  const glass = useGlassSurface({ borderRadius, ...options })

  return (
    <div
      ref={glass.ref}
      className={className}
      style={{
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        width: typeof width === 'number' ? `${width}px` : width,
        height: typeof height === 'number' ? `${height}px` : height,
        borderRadius: `${borderRadius}px`,
        background: glass.backgroundColor,
        backdropFilter: glass.backdropFilter,
        WebkitBackdropFilter: glass.backdropFilter,
        boxShadow: glass.boxShadow,
        ...style,
      }}
    >
      <GlassSurfaceSvg data={glass.svgData} />
      <div
        style={{
          position: 'relative',
          zIndex: 1,
          display: 'flex',
          width: '100%',
          height: '100%',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 'inherit',
        }}
      >
        {children}
      </div>
    </div>
  )
}

export default GlassSurface
