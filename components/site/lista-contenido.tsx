'use client'

import { CirclePlay, Mic2 } from 'lucide-react'
import type { ContentItem } from '@/lib/content'
import { contentMeta, formatDate } from '@/lib/format'
import { useMediaPlayer } from './player-provider'

/**
 * Rejilla de contenido para la página de una subpágina.
 *
 * Sirve lo mismo para video que para audio: lo que cambia es la portada, y
 * si no hay, un icono. No reutiliza VideoSection ni PodcastSection porque
 * esas dos llevan la escenografía de la portada —el disco, el titular
 * grande— que aquí sobra.
 */
export default function ListaContenido({ items }: { items: ContentItem[] }) {
  const abrirReproductor = useMediaPlayer()

  if (items.length === 0) {
    return (
      <p className="empty-state">
        Todavía no hay nada publicado en este espacio. Vuelve pronto.
      </p>
    )
  }

  return (
    <div className="lista-contenido">
      {items.map((item) => (
        <article className="lista-card" key={item.id}>
          <button
            className="lista-portada"
            aria-label={`Reproducir ${item.title}`}
            onClick={() => abrirReproductor(item)}
            style={item.coverUrl ? { backgroundImage: `url(${item.coverUrl})` } : undefined}
          >
            {!item.coverUrl && <Mic2 size={26} className="lista-icono" />}
            <span className="lista-play">
              <CirclePlay size={34} />
            </span>
          </button>

          <p className="lista-meta">{contentMeta(item)}</p>
          <h3>{item.title}</h3>
          {item.description && <p className="lista-desc">{item.description}</p>}
          <small className="muted">{formatDate(item.published_at ?? item.created_at)}</small>
        </article>
      ))}
    </div>
  )
}
