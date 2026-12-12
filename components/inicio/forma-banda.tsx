import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'

const ESCUELAS = [
  { nombre: 'Líderes', color: '#25A7AA' },
  { nombre: 'Predicadores', color: '#E8622C' },
  { nombre: 'Líderes de Célula', color: '#F0B43C' },
  { nombre: 'Alcance', color: '#D2365A' },
]

/**
 * La escuela en el home, con su propia marca: el fondo de brochazos y el
 * logo de FORMA. Es un mundo aparte dentro de la página, a propósito.
 */
export default function FormaBanda() {
  return (
    <section className="inicio-forma" aria-labelledby="inicio-forma-titulo">
      <div className="inicio-ancho forma-banda-grid">
        <div>
          <img className="forma-banda-logo" src="/marca/forma-horizontal.svg" alt="FORMA" />
          <h2 id="inicio-forma-titulo">Escuela de Formación Mazurén</h2>
          <p>
            Cuatro escuelas para servir mejor. Diez módulos en cada una, con clases que se abren
            semana a semana y acompañamiento de principio a fin.
          </p>
          <div className="forma-banda-acciones">
            <Link className="inicio-boton forma-banda-boton" href="/forma/inscripcion">
              Inscribirme
            </Link>
            <Link className="inicio-enlace forma-banda-entrar" href="/forma/entrar">
              Ya estudio aquí <ArrowUpRight size={15} />
            </Link>
          </div>
        </div>

        <ul className="forma-banda-escuelas">
          {ESCUELAS.map((e) => (
            <li key={e.nombre} style={{ '--escuela': e.color } as React.CSSProperties}>
              <Link href="/forma">
                <span>{e.nombre}</span>
                <small>10 módulos</small>
              </Link>
            </li>
          ))}
        </ul>

        <p className="forma-banda-lema">
          Hasta que Cristo sea formado en vosotros. <span>Gálatas 4:19</span>
        </p>
      </div>
    </section>
  )
}
