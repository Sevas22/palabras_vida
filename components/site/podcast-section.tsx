'use client'

import { ChevronRight, Mic2, Play } from 'lucide-react'
import type { ContentItem } from '@/lib/content'
import { contentMeta } from '@/lib/format'
import { useMediaPlayer } from './player-provider'

export default function PodcastSection({ items }: { items: ContentItem[] }) {
  const openPlayer = useMediaPlayer()

  return (
    <section id="escuchar" className="podcast-section">
      <div className="wrap podcast-grid">
        <div className="podcast-visual">
          <div className="podcast-disc">
            <Mic2 size={30} />
          </div>
          <span className="disc-label">
            PODCAST
            <br />
            PALABRAS DE VIDA
          </span>
        </div>
        <div>
          <p className="eyebrow">
            <span /> Escuchar
          </p>
          <h2>
            Conversaciones
            <br />
            <em>para el camino.</em>
          </h2>
          <p className="podcast-copy">
            Ideas honestas, historias reales y una mirada de fe para vivir lo cotidiano con más
            intención.
          </p>

          {items.length === 0 ? (
            <p className="empty-state">
              Aún no hay episodios publicados. Sube el primero desde el panel administrativo.
            </p>
          ) : (
            <div className="podcast-list">
              {items.map((item) => (
                <button className="podcast-row" key={item.id} onClick={() => openPlayer(item)}>
                  {item.coverUrl ? (
                    <span
                      className="row-cover"
                      style={{ backgroundImage: `url(${item.coverUrl})` }}
                      aria-hidden="true"
                    />
                  ) : (
                    <span className="play-small">
                      <Play size={13} fill="currentColor" />
                    </span>
                  )}
                  <span>
                    <strong>{item.title}</strong>
                    <small>{contentMeta(item)}</small>
                  </span>
                  <ChevronRight size={17} />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
