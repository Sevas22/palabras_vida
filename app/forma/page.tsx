import Link from 'next/link'
import { ArrowUpRight, ClipboardCheck, GraduationCap, Receipt, UserPlus } from 'lucide-react'
import { getEscuelas } from '@/lib/queries'
import { usuarioActual } from '@/lib/sesion'
import FormaHeader from '@/components/forma/forma-header'

export const dynamic = 'force-dynamic'

const PASOS = [
  {
    icono: UserPlus,
    titulo: 'Creas tu cuenta',
    texto: 'Unos datos básicos y eliges la escuela a la que quieres entrar.',
  },
  {
    icono: Receipt,
    titulo: 'Pagas la matrícula',
    texto: 'Subes la foto del comprobante desde el celular. No hace falta ir a ninguna parte.',
  },
  {
    icono: ClipboardCheck,
    titulo: 'Te aprobamos',
    texto: 'Comprobamos tu matrícula y se abre tu aula con el primer módulo.',
  },
  {
    icono: GraduationCap,
    titulo: 'Estudias y pagas al terminar',
    texto: 'Cada semana se abre una clase. Al terminar un módulo lo pagas y se abre el siguiente.',
  },
]

export default async function FormaPage() {
  const [escuelas, usuario] = await Promise.all([getEscuelas(), usuarioActual()])

  return (
    <>
      <FormaHeader usuario={usuario} />

      <section className="forma-hero">
        <div className="forma-wrap forma-hero-caja">
          <img
            className="forma-hero-logo"
            src="/marca/forma-vertical.svg"
            alt="FORMA · Escuela de Formación Mazurén"
          />
          <p className="forma-capsula">Escuela de Formación Mazurén</p>
          <h1>
            Hasta que Cristo
            <br />
            sea <span className="forma-subrayado">formado</span>
          </h1>
          <p className="forma-cita">Gálatas 4:19</p>

          <div className="forma-hero-acciones">
            <Link className="forma-boton forma-boton-claro" href="/forma/registro">
              Inscribirme <ArrowUpRight size={16} />
            </Link>
            <a className="forma-enlace forma-enlace-sub" href="#escuelas">
              Ver las cuatro escuelas
            </a>
          </div>
        </div>
      </section>

      <section id="escuelas" className="forma-escuelas">
        <div className="forma-wrap">
          <p className="forma-eyebrow">Cuatro caminos</p>
          <h2>Elige dónde quieres servir</h2>

          {escuelas.length === 0 ? (
            <p className="forma-vacio">
              Las escuelas se están preparando. Vuelve pronto o escríbenos para avisarte.
            </p>
          ) : (
            <div className="forma-escuelas-grid">
              {escuelas.map((escuela) => (
                <article
                  className="forma-escuela"
                  key={escuela.id}
                  style={{ '--escuela': escuela.color } as React.CSSProperties}
                >
                  <span className="forma-escuela-barra" />
                  <p className="forma-escuela-lema">{escuela.lema}</p>
                  <h3>{escuela.nombre}</h3>
                  <p className="forma-escuela-desc">{escuela.descripcion}</p>
                  <Link className="forma-escuela-cta" href="/forma/registro">
                    Inscribirme aquí <ArrowUpRight size={14} />
                  </Link>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      <section id="como-funciona" className="forma-pasos">
        <div className="forma-wrap">
          <p className="forma-eyebrow">Cómo funciona</p>
          <h2>De la inscripción al aula</h2>

          <ol className="forma-pasos-grid">
            {PASOS.map(({ icono: Icono, titulo, texto }, indice) => (
              <li key={titulo}>
                <span className="forma-paso-numero">{String(indice + 1).padStart(2, '0')}</span>
                <Icono size={22} />
                <h3>{titulo}</h3>
                <p>{texto}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <footer className="forma-pie">
        <div className="forma-wrap forma-pie-caja">
          <img src="/marca/forma-horizontal.svg" alt="FORMA" />
          <p>
            Hasta que Cristo sea formado
            <br />
            <span>IPUC Mazurén</span>
          </p>
          <Link href="/">Volver a Palabras de Vida</Link>
        </div>
      </footer>
    </>
  )
}
