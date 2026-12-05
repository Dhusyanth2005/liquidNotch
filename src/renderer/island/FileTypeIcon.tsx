import React from 'react'

interface FileTypeIconProps {
  name: string
  preview?: string
  size?: 'md' | 'sm'
}

const IMAGE_EXTS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'ico', 'jfif', 'svg', 'avif'])
const VIDEO_EXTS = new Set(['mp4', 'mov', 'mkv', 'avi', 'webm', 'm4v', 'wmv'])
const AUDIO_EXTS = new Set(['mp3', 'wav', 'flac', 'aac', 'ogg', 'm4a', 'wma', 'opus'])
const ARCHIVE_EXTS = new Set(['zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'xz'])
const DOC_EXTS = new Set(['doc', 'docx', 'txt', 'md', 'rtf', 'odt'])
const SHEET_EXTS = new Set(['xls', 'xlsx', 'csv', 'ods'])
const SLIDE_EXTS = new Set(['ppt', 'pptx', 'odp'])
const CODE_EXTS = new Set(['ts', 'tsx', 'js', 'jsx', 'py', 'json', 'html', 'css', 'rs', 'go', 'cpp', 'c', 'java', 'sh', 'yaml', 'yml'])

export const FileTypeIcon: React.FC<FileTypeIconProps> = ({ name, preview, size = 'md' }) => {
  const ext = (name.includes('.') ? name.split('.').pop() || '' : '').toLowerCase()
  const extLabel = ext ? ext.slice(0, 4).toUpperCase() : 'FILE'
  const scale = size === 'sm' ? 0.72 : 1.42

  if (IMAGE_EXTS.has(ext)) {
    return (
      <div
        style={{
          width: 54 * scale,
          height: 54 * scale,
          padding: `${3.5 * scale}px ${3.5 * scale}px ${7 * scale}px`,
          borderRadius: 6 * scale,
          background: '#f8fafc',
          boxShadow: '0 4px 12px rgba(0,0,0,0.35)',
          transform: 'rotate(-3deg)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          flexShrink: 0,
        }}
      >
        {preview ? (
          <img
            src={preview}
            alt=""
            draggable={false}
            style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 3 * scale, display: 'block' }}
          />
        ) : (
          <svg width="100%" height="100%" viewBox="0 0 48 44" style={{ borderRadius: 3, display: 'block' }}>
            <defs>
              <linearGradient id="ln-img-sky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#4c1d95" />
                <stop offset="48%" stopColor="#ec4899" />
                <stop offset="100%" stopColor="#fb923c" />
              </linearGradient>
            </defs>
            <rect width="48" height="27" fill="url(#ln-img-sky)" />
            <circle cx="24" cy="23" r="6.5" fill="#fef08a" />
            <rect y="27" width="48" height="17" fill="#0f172a" />
            <rect x="17" y="29" width="14" height="1.6" rx="0.8" fill="#fb923c" opacity="0.8" />
            <rect x="19" y="33" width="10" height="1.6" rx="0.8" fill="#fb923c" opacity="0.6" />
            <rect x="21" y="37" width="6" height="1.6" rx="0.8" fill="#fb923c" opacity="0.4" />
          </svg>
        )}
      </div>
    )
  }

  if (VIDEO_EXTS.has(ext)) {
    const w = 58 * scale
    const h = 46 * scale
    return (
      <svg width={w} height={h} viewBox="0 0 58 46" fill="none" style={{ flexShrink: 0 }}>
        <defs>
          <linearGradient id="ln-vid-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#6366f1" />
            <stop offset="100%" stopColor="#2563eb" />
          </linearGradient>
        </defs>
        <rect width="58" height="46" rx="7" fill="#18181b" />
        {/* Sprocket holes top & bottom */}
        {[6, 16, 26, 36, 46].map((x) => (
          <React.Fragment key={x}>
            <rect x={x} y="3" width="5" height="3.5" rx="1" fill="#52525b" />
            <rect x={x} y="39.5" width="5" height="3.5" rx="1" fill="#52525b" />
          </React.Fragment>
        ))}
        <rect x="4" y="9" width="50" height="28" rx="3" fill="url(#ln-vid-grad)" />
        <circle cx="29" cy="23" r="8.5" fill="rgba(15, 23, 42, 0.55)" />
        <path d="M26.5 18.8L33.5 23L26.5 27.2V18.8Z" fill="#ffffff" />
      </svg>
    )
  }

  if (AUDIO_EXTS.has(ext)) {
    const d = 52 * scale
    return (
      <svg width={d} height={d} viewBox="0 0 52 52" fill="none" style={{ flexShrink: 0 }}>
        <defs>
          <radialGradient id="ln-vinyl" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#27272a" />
            <stop offset="70%" stopColor="#18181b" />
            <stop offset="100%" stopColor="#09090b" />
          </radialGradient>
        </defs>
        <circle cx="26" cy="26" r="24" fill="url(#ln-vinyl)" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
        <circle cx="26" cy="26" r="20" stroke="rgba(255,255,255,0.06)" strokeWidth="0.8" />
        <circle cx="26" cy="26" r="16" stroke="rgba(255,255,255,0.06)" strokeWidth="0.8" />
        <circle cx="26" cy="26" r="12.5" stroke="rgba(255,255,255,0.06)" strokeWidth="0.8" />
        <circle cx="26" cy="26" r="9" fill="#fb3b63" />
        <circle cx="26" cy="26" r="2.6" fill="#09090b" />
      </svg>
    )
  }

  // Document-style icon (PDF, ZIP, DOC, XLS, PPT, CODE, generic)
  let paper = '#e2e8f0'
  let fold = '#94a3b8'
  let badge = '#475569'
  let line = '#94a3b8'

  if (ext === 'pdf') {
    paper = '#f5d0d0'
    fold = '#f87171'
    badge = '#dc2626'
    line = '#bfa2a2'
  } else if (ARCHIVE_EXTS.has(ext)) {
    paper = '#ede3cf'
    fold = '#d4a74a'
    badge = '#c08212'
    line = '#bfb39c'
  } else if (DOC_EXTS.has(ext)) {
    paper = '#dbeafe'
    fold = '#60a5fa'
    badge = '#2563eb'
    line = '#93b4dc'
  } else if (SHEET_EXTS.has(ext)) {
    paper = '#dcfce7'
    fold = '#4ade80'
    badge = '#16a34a'
    line = '#86c49e'
  } else if (SLIDE_EXTS.has(ext)) {
    paper = '#ffedd5'
    fold = '#fb923c'
    badge = '#ea580c'
    line = '#d4a987'
  } else if (CODE_EXTS.has(ext)) {
    paper = '#ede9fe'
    fold = '#a78bfa'
    badge = '#7c3aed'
    line = '#afa2d6'
  }

  const w = 44 * scale
  const h = 52 * scale

  return (
    <svg width={w} height={h} viewBox="0 0 44 52" fill="none" style={{ flexShrink: 0 }}>
      <path d="M5 1H31L43 13V47C43 49.2 41.2 51 39 51H5C2.8 51 1 49.2 1 47V5C1 2.8 2.8 1 5 1Z" fill={paper} />
      <path d="M31 1L43 13H35C32.8 13 31 11.2 31 9V1Z" fill={fold} />
      <rect x="7" y="10" width="16" height="2.6" rx="1.3" fill={line} opacity="0.65" />
      <rect x="7" y="15.5" width="21" height="2.6" rx="1.3" fill={line} opacity="0.65" />
      <rect x="7" y="21" width="14" height="2.6" rx="1.3" fill={line} opacity="0.65" />
      <rect x="6" y="30" width="32" height="14" rx="5" fill={badge} />
      <text
        x="22"
        y="40.2"
        textAnchor="middle"
        fill="#ffffff"
        fontSize="9.5"
        fontWeight="700"
        fontFamily="Segoe UI, system-ui, sans-serif"
      >
        {extLabel}
      </text>
    </svg>
  )
}

export default FileTypeIcon
