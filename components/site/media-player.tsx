'use client'

import { useEffect, useRef, useState } from 'react'
import { Mic2, Pause, Play, X } from 'lucide-react'
import type { ContentItem } from '@/lib/content'
import { contentMeta } from '@/lib/format'

function timecode(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00'
  const total = Math.floor(seconds)
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const pad = (value: number) => String(value).padStart(2, '0')
  return hours > 0
    ? `${hours}:${pad(minutes)}:${pad(total % 60)}`
    : `${pad(minutes)}:${pad(total % 60)}`
}

/** Detecta enlaces de YouTube para incrustarlos en vez de intentar reproducirlos. */
function youtubeEmbed(url: string | null) {
  if (!url) return null
  const match = /(?:youtube\.com\/(?:watch\?v=|embed\/|live\/)|youtu\.be\/)([\w-]{11})/.exec(url)
  return match ? `https://www.youtube-nocookie.com/embed/${match[1]}` : null
}

export default function MediaPlayer({ item, onClose }: { item: ContentItem; onClose: () => void }) {
  const mediaRef = useRef<HTMLMediaElement | null>(null)
  const [playing, setPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(item.duration_seconds ?? 0)
  const [error, setError] = useState<string | null>(null)

  const embedUrl = youtubeEmbed(item.external_url)
  const isVideo = item.kind === 'video'

  // Es habitual escribir el mismo texto en título, etiqueta y descripción.
  // Mostrarlo tres veces llena la ficha de ruido, así que solo va una vez.
  const igualAlTitulo = (texto: string | null | undefined) =>
    Boolean(texto) && texto!.trim().toLowerCase() === item.title.trim().toLowerCase()

  const meta = contentMeta(item)
  const mostrarMeta = !igualAlTitulo(meta)
  const mostrarDescripcion = item.description && !igualAlTitulo(item.description)

  // Cerrar con Escape y bloquear el scroll del fondo mientras el modal está abierto.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
    }
  }, [onClose])

  // Cuenta la reproducción una sola vez, cuando el archivo empieza a sonar.
  const counted = useRef(false)
  const countPlay = () => {
    if (counted.current) return
    counted.current = true
    fetch(`/api/play/${item.id}`, { method: 'POST' }).catch(() => {})
  }

  const toggle = async () => {
    const media = mediaRef.current
    if (!media) return
    try {
      if (media.paused) {
        await media.play()
        countPlay()
      } else {
        media.pause()
      }
    } catch {
      setError('El navegador bloqueó la reproducción. Toca de nuevo el botón.')
    }
  }

  const seek = (event: React.MouseEvent<HTMLDivElement>) => {
    const media = mediaRef.current
    if (!media || !duration) return
    const bounds = event.currentTarget.getBoundingClientRect()
    const ratio = Math.min(Math.max((event.clientX - bounds.left) / bounds.width, 0), 1)
    media.currentTime = ratio * duration
    setCurrentTime(media.currentTime)
  }

  const mediaProps = {
    ref: mediaRef as never,
    src: item.mediaUrl ?? undefined,
    preload: 'metadata' as const,
    onPlay: () => setPlaying(true),
    onPause: () => setPlaying(false),
    onEnded: () => setPlaying(false),
    onTimeUpdate: () => setCurrentTime(mediaRef.current?.currentTime ?? 0),
    onLoadedMetadata: () => {
      const value = mediaRef.current?.duration
      if (Number.isFinite(value) && value! > 0) setDuration(value!)
    },
    onError: () => setError('No se pudo cargar el archivo. Puede que el enlace ya no exista.'),
  }

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0

  return (
    <div className="podcast-modal-backdrop" role="presentation" onClick={onClose}>
      {/* Fuera del panel: dentro chocaba con la barra superior de YouTube. */}
      <button className="modal-dismiss" aria-label="Cerrar reproductor" onClick={onClose}>
        <X size={20} />
      </button>

      <section
        className={`podcast-modal ${isVideo || embedUrl ? 'is-video' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="player-title"
        onClick={(event) => event.stopPropagation()}
      >
        {embedUrl ? (
          <div className="modal-embed">
            <iframe
              src={`${embedUrl}?autoplay=1&rel=0`}
              title={item.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture"
              allowFullScreen
            />
          </div>
        ) : isVideo ? (
          <div className="modal-video">
            {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
            <video {...mediaProps} controls playsInline poster={item.coverUrl ?? undefined} />
          </div>
        ) : (
          <div className={`modal-art ${item.coverUrl ? 'has-cover' : ''}`}>
            {item.coverUrl ? <img src={item.coverUrl} alt="" /> : <Mic2 size={42} />}
          </div>
        )}

        <div className="modal-copy">
          {mostrarMeta && (
            <p className="eyebrow">
              <span /> {meta}
            </p>
          )}
          <h2 id="player-title">{item.title}</h2>
          {mostrarDescripcion && <p>{item.description}</p>}

          {!embedUrl && !isVideo && (
            <>
              <audio {...mediaProps} />
              <div className="audio-player">
                <button
                  className="audio-play"
                  aria-label={playing ? 'Pausar' : 'Reproducir'}
                  onClick={toggle}
                  disabled={!item.mediaUrl}
                >
                  {playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
                </button>
                <div className="audio-track-wrap">
                  <div
                    className="audio-track"
                    role="slider"
                    tabIndex={0}
                    aria-label="Avanzar en el episodio"
                    aria-valuemin={0}
                    aria-valuemax={Math.floor(duration)}
                    aria-valuenow={Math.floor(currentTime)}
                    aria-valuetext={timecode(currentTime)}
                    onClick={seek}
                    onKeyDown={(event) => {
                      const media = mediaRef.current
                      if (!media) return
                      if (event.key === 'ArrowRight') media.currentTime += 15
                      if (event.key === 'ArrowLeft') media.currentTime -= 15
                    }}
                  >
                    <span className="track-progress" style={{ width: `${progress}%` }} />
                  </div>
                  <span className="audio-time">
                    {timecode(currentTime)} / {timecode(duration)}
                  </span>
                </div>
              </div>
            </>
          )}

          {error && <p className="player-error">{error}</p>}
        </div>
      </section>
    </div>
  )
}
