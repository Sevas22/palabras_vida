'use client'

import { ArrowUpRight, CirclePlay } from 'lucide-react'
import type { ContentItem } from '@/lib/content'
import { contentMeta } from '@/lib/format'
import { useMediaPlayer } from './player-provider'

/** Portadas de respaldo para el contenido que aún no tiene miniatura propia. */
const FALLBACK_COVERS = [
  'https://images.unsplash.com/photo-1507692049790-de58290a4334?auto=format&fit=crop&w=1200&q=85',
  'https://images.unsplash.com/photo-1473177104440-ffee2f376098?auto=format&fit=crop&w=1200&q=85',
  'https://images.unsplash.com/photo-1548625149-fc4a29cf7092?auto=format&fit=crop&w=1200&q=85',
]

export default function VideoSection({ items }: { items: ContentItem[] }) {
  const openPlayer = useMediaPlayer()

  return (
    <section id="ver" className="content-section wrap">
      <div className="section-heading">
        <div>
          <p className="eyebrow">
            <span /> Ver y aprender
          </p>
          <h2>Mensajes recientes</h2>
        </div>
        <a
          className="text-link"
          href="https://youtube.com/@PDVPalabrasDeVida"
          target="_blank"
          rel="noreferrer"
        >
          Ver canal completo <ArrowUpRight size={15} />
        </a>
      </div>

      {items.length === 0 ? (
        <p className="empty-state">
          Todavía no hay mensajes publicados. El contenido nuevo aparecerá aquí automáticamente.
        </p>
      ) : (
        <div className="video-grid">
          {items.map((item, index) => (
            <article className={`video-card ${index === 0 ? 'featured-video' : ''}`} key={item.id}>
              <div
                className="video-image"
                style={{
                  backgroundImage: `url(${item.thumbnail_url ?? FALLBACK_COVERS[index % FALLBACK_COVERS.length]})`,
                }}
              >
                <button aria-label={`Reproducir ${item.title}`} onClick={() => openPlayer(item)}>
                  <CirclePlay size={40} />
                </button>
                <span className="video-tag">{index === 0 ? 'Más reciente' : 'Mensaje'}</span>
              </div>
              <p>{contentMeta(item)}</p>
              <h3>{item.title}</h3>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
