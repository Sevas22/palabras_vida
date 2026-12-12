import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import type { Seccion } from '@/lib/secciones'
import TituloBanner from './titulo-banner'

/**
 * Los cuatro espacios como paneles de color que se abren al pasar por
 * encima (o al llegar con el teclado). El color viene de la base: si el
 * pastor crea un espacio nuevo en el panel, aparece aquí con el suyo.
 */
export default function Espacios({ items }: { items: Seccion[] }) {
  if (items.length === 0) return null

  return (
    <section id="programas" className="inicio-espacios">
      <div className="inicio-ancho">
        <header className="inicio-titulo">
          <TituloBanner lineas={[[{ t: 'Cuatro' }, { t: 'espacios', hueco: true }], [{ t: 'una misma', chico: true }, { t: 'Palabra' }]]} />
          <p>Elige por dónde empezar: la prédica del domingo, una conversación honesta, la familia o los niños.</p>
        </header>

        <div className="espacios-paneles">
          {items.map((s) => (
            <Link
              key={s.id}
              href={s.href}
              className="espacio"
              style={{ '--acento': s.color } as React.CSSProperties}
            >
              <span className="espacio-inicial" aria-hidden="true">
                {s.nombre.replace(/[^\p{L}]/gu, '').charAt(0)}
              </span>

              <span className="espacio-lema">{s.lema}</span>
              <h3>{s.nombre}</h3>

              <span className="espacio-mas">
                <span className="espacio-mas-dentro">
                <span className="espacio-desc">{s.descripcion}</span>
                <span className="espacio-pie">
                  {s.publicados
                    ? `${s.publicados} ${s.publicados === 1 ? 'publicación' : 'publicaciones'}`
                    : 'Muy pronto'}
                  <span className="espacio-flecha">
                    <ArrowUpRight size={18} />
                  </span>
                </span>
                </span>
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}
