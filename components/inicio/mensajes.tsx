'use client'

import { ArrowUpRight, Mic2, Play } from 'lucide-react'
import type { ContentItem } from '@/lib/content'
import type { Seccion } from '@/lib/secciones'
import { formatDate, formatDuration } from '@/lib/format'
import { useMediaPlayer } from '@/components/site/player-provider'
import TituloBanner from './titulo-banner'

const CANAL = 'https://youtube.com/@PDVPalabrasDeVida'

/**
 * Lo más reciente, video y audio juntos: uno grande y el resto en fila.
 * Cada pieza lleva el color de su espacio, así se reconoce de dónde viene.
 * Sin nada publicado, la sección no finge: manda al canal de YouTube.
 */
export default function Mensajes({ items, secciones }: { items: ContentItem[]; secciones: Seccion[] }) {
  const abrir = useMediaPlayer()
  const espacio = (id: string | null) => secciones.find((s) => s.id === id)

  if (items.length === 0) {
    return (
      <section id="escuchar" className="inicio-mensajes es-vacio">
        <div className="inicio-ancho mensajes-vacio">
          <span className="mensajes-vacio-icono" aria-hidden="true">
            <Play size={22} fill="currentColor" />
          </span>
          <div>
            <TituloBanner className="tb-foto" lineas={[[{ t: 'Los mensajes', menor: true }], [{ t: 'están en', chico: true }, { t: 'YouTube', hueco: true }]]} />
            <p>Mientras armamos la biblioteca aquí, puedes ver todas las prédicas en el canal.</p>
          </div>
          <a className="inicio-boton inicio-boton-tinta" href={CANAL} target="_blank" rel="noreferrer">
            Ir al canal <ArrowUpRight size={16} />
          </a>
        </div>
      </section>
    )
  }

  const [destacado, ...resto] = [...items].sort((a, b) =>
    a.kind === b.kind ? 0 : a.kind === 'video' ? -1 : 1,
  )
  const lista = resto
    .sort((a, b) => (b.published_at ?? b.created_at).localeCompare(a.published_at ?? a.created_at))
    .slice(0, 5)
  const espacioDestacado = espacio(destacado.seccion_id)

  return (
    <section id="escuchar" className="inicio-mensajes">
      <div className="inicio-ancho">
        <header className="inicio-titulo inicio-titulo-fila">
          <TituloBanner lineas={[[{ t: 'Lo' }, { t: 'más', chico: true }, { t: 'reciente', hueco: true }]]} />
          <a className="inicio-enlace" href={CANAL} target="_blank" rel="noreferrer">
            Todo en YouTube <ArrowUpRight size={15} />
          </a>
        </header>

        <div className="mensajes-rejilla" id="ver">
          <button
            type="button"
            className="mensaje-destacado"
            onClick={() => abrir(destacado)}
            style={{ '--acento': espacioDestacado?.color ?? 'var(--oro)' } as React.CSSProperties}
          >
            <span
              className="mensaje-destacado-portada"
              style={destacado.coverUrl ? { backgroundImage: `url(${destacado.coverUrl})` } : undefined}
            />
            <span className="mensaje-destacado-play" aria-hidden="true">
              <Play size={26} fill="currentColor" />
            </span>
            <span className="mensaje-destacado-texto">
              {espacioDestacado && <span className="mensaje-espacio">{espacioDestacado.nombre}</span>}
              <strong>{destacado.title}</strong>
              <small>
                {[destacado.speaker, formatDate(destacado.published_at ?? destacado.created_at), formatDuration(destacado.duration_seconds)]
                  .filter(Boolean)
                  .join(', ')}
              </small>
            </span>
          </button>

          {lista.length > 0 && (
            <ol className="mensajes-lista">
              {lista.map((item) => {
                const e = espacio(item.seccion_id)
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      className="mensaje-fila"
                      onClick={() => abrir(item)}
                      style={{ '--acento': e?.color ?? 'var(--oro)' } as React.CSSProperties}
                    >
                      <span
                        className="mensaje-fila-portada"
                        style={item.coverUrl ? { backgroundImage: `url(${item.coverUrl})` } : undefined}
                      >
                        {!item.coverUrl && <Mic2 size={18} />}
                        <span className="mensaje-fila-play" aria-hidden="true">
                          <Play size={14} fill="currentColor" />
                        </span>
                      </span>
                      <span className="mensaje-fila-texto">
                        <span className="mensaje-espacio">
                          {e?.nombre ?? (item.kind === 'video' ? 'Mensaje' : 'Podcast')}
                        </span>
                        <strong>{item.title}</strong>
                        <small>
                          {item.kind === 'video' ? 'Video' : 'Audio'}
                          {item.duration_seconds ? `, ${formatDuration(item.duration_seconds)}` : ''}
                        </small>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ol>
          )}
        </div>
      </div>
    </section>
  )
}
