import React from 'react'
import { motion } from 'framer-motion'

interface MediaInfo {
  title: string
  artist: string
  album: string
  albumArt: string | null
  isPlaying: boolean
}

interface Props {
  media: MediaInfo
  onControl: (action: string) => void
}

const PrevIcon = () => (
  <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path d="M6 6h2v12H6zm3.5 6 8.5 6V6z"/>
  </svg>
)

const PlayIcon = () => (
  <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path d="M8 5v14l11-7z"/>
  </svg>
)

const PauseIcon = () => (
  <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/>
  </svg>
)

const NextIcon = () => (
  <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path d="m6 18 8.5-6L6 6v12zm2.5-6L15 6v12l-6.5-6z"/>
  </svg>
)

export const MusicWidget: React.FC<Props> = ({ media, onControl }) => {
  return (
    <div className="island-expanded">
      <div className="music-row">
        {/* Album Art */}
        <div className="album-art">
          {media.albumArt ? (
            <img src={`data:image/png;base64,${media.albumArt}`} alt="Album Art" />
          ) : (
            <span>🎵</span>
          )}
        </div>

        {/* Track Info */}
        <div className="track-info">
          <div className="track-title">{media.title || 'Unknown Track'}</div>
          <div className="track-artist">{media.artist || 'Unknown Artist'}</div>
        </div>
      </div>

      {/* Playback Controls */}
      <div className="playback-controls">
        <motion.button
          className="ctrl-btn"
          onClick={() => onControl('prev')}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.85 }}
          title="Previous"
        >
          <PrevIcon />
        </motion.button>

        <motion.button
          className="ctrl-btn play-pause"
          onClick={() => onControl(media.isPlaying ? 'pause' : 'play')}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.85 }}
          title={media.isPlaying ? 'Pause' : 'Play'}
        >
          {media.isPlaying ? <PauseIcon /> : <PlayIcon />}
        </motion.button>

        <motion.button
          className="ctrl-btn"
          onClick={() => onControl('next')}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.85 }}
          title="Next"
        >
          <NextIcon />
        </motion.button>
      </div>
    </div>
  )
}
