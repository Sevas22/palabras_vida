import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { colorSuave, type Seccion } from '@/lib/secciones'

/**
 * Las cuatro subpáginas en la portada.
 *
 * Cada una lleva su color de acento, que viene de la base y no del CSS: así
 * el pastor puede añadir un programa nuevo desde el panel sin que nadie
 * tenga que tocar la hoja de estilos ni desplegar.
 */
export default function SeccionesSection({ items }: { items: Seccion[] }) {
  if (items.length === 0) return null

  return (
    <section id="programas" className="secciones-section">
      <div className="wrap">
        <div className="section-heading">
          <div>
            <p className="eyebrow">
              <span /> Nuestros espacios
            </p>
            <h2>
              Cada quien encuentra
              <br />
              <em>lo suyo.</em>
            </h2>
          </div>
        </div>

        <div className="secciones-grid">
          {items.map((seccion) => (
            <Link
              className="seccion-card"
              key={seccion.id}
              href={seccion.href}
              style={
                {
                  '--acento': seccion.color,
                  '--acento-suave': colorSuave(seccion.color),
                } as React.CSSProperties
              }
            >
              <span className="seccion-marca" />

              <div className="seccion-body">
                <p className="seccion-lema">{seccion.lema}</p>
                <h3>{seccion.nombre}</h3>
                <p className="seccion-desc">{seccion.descripcion}</p>
              </div>

              <div className="seccion-pie">
                <span className="seccion-cuenta">
                  {seccion.publicados
                    ? `${seccion.publicados} ${seccion.publicados === 1 ? 'publicación' : 'publicaciones'}`
                    : 'Muy pronto'}
                </span>
                <ArrowUpRight size={16} />
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}
