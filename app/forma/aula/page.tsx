import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowUpRight, Check, Clock3, Lock, Play, RotateCcw, X } from 'lucide-react'
import {
  getCohortesParaInscribirse,
  getEscuelas,
  getInscripcionesDeUsuario,
  getModulosParaUsuario,
} from '@/lib/queries'
import {
  ETIQUETA_INSCRIPCION,
  formatearFechaSuelta,
  type EstadoInscripcion,
  type Inscripcion,
} from '@/lib/inscripciones'
import { cuandoSeAbre, marcarClases, type Modulo } from '@/lib/catalogo'
import { usuarioActual } from '@/lib/sesion'
import SalirBoton from '@/components/forma/salir-boton'

export const metadata = { title: 'Mi aula · FORMA' }
export const dynamic = 'force-dynamic'

const ICONO: Record<EstadoInscripcion, typeof Clock3> = {
  pendiente: Clock3,
  aprobada: Check,
  rechazada: X,
  cancelada: RotateCcw,
}

/** Lo que la persona necesita saber según en qué punto va su solicitud. */
function explicacion(inscripcion: Inscripcion) {
  switch (inscripcion.estado) {
    case 'pendiente':
      return 'Estamos revisando tu comprobante. En cuanto quede aprobado te abrimos el primer módulo.'
    case 'aprobada':
      // La vía importa: a quien el administrador le abrió la puerta a mano
      // nunca pagó nada, y decirle que su pago quedó aprobado lo confunde.
      if (inscripcion.via === 'codigo') return 'Entraste con código. Ya tienes el cupo.'
      if (inscripcion.via === 'regalo') return 'Te abrimos el cupo desde la escuela. Ya puedes entrar.'
      return 'Tu pago quedó aprobado. Ya tienes el cupo.'
    case 'rechazada':
      return inscripcion.motivo_rechazo || 'No pudimos validar el pago. Escríbenos y lo revisamos.'
    case 'cancelada':
      return 'Esta solicitud se canceló. Puedes volver a inscribirte cuando quieras.'
  }
}

function ModuloCard({ modulo }: { modulo: Modulo }) {
  const marcado = marcarClases(modulo)
  const clases = marcado.clases ?? []
  const abiertas = clases.filter((clase) => clase.estado === 'abierta').length

  return (
    <article
      className={`forma-modulo${modulo.tieneAcceso ? ' es-abierto' : ''}`}
      style={{ '--escuela': modulo.escuela_color } as React.CSSProperties}
    >
      <header className="forma-modulo-cabeza">
        <span className="forma-modulo-numero">{String(modulo.numero).padStart(2, '0')}</span>
        <div className="forma-modulo-titulo">
          <h3>{modulo.nombre}</h3>
          {modulo.descripcion && <p>{modulo.descripcion}</p>}
        </div>

        {modulo.tieneAcceso ? (
          <span className="forma-modulo-estado es-abierto">
            {abiertas} de {clases.length} {clases.length === 1 ? 'clase' : 'clases'}
          </span>
        ) : modulo.pagoPendiente ? (
          <span className="forma-modulo-estado es-espera">
            <Clock3 size={13} /> En revisión
          </span>
        ) : (
          // Los módulos los abre la escuela, uno a uno, cuando le toca a la
          // persona. Por eso aquí no hay botón de pagar: no hay nada que la
          // persona pueda hacer desde su lado, y un precio con flecha prometería
          // lo contrario.
          <span className="forma-modulo-estado es-cerrado">
            <Lock size={13} /> Todavía no
          </span>
        )}
      </header>

      {clases.length > 0 && (
        <ol className="forma-clases">
          {clases.map((clase) => {
            const contenido = (
              <>
                <span className="forma-clase-numero">{clase.numero}</span>
                <span className="forma-clase-texto">
                  <strong>{clase.titulo}</strong>
                  {clase.estado === 'proxima' && <small>{cuandoSeAbre(clase.disponibleEl)}</small>}
                  {clase.estado === 'bloqueada' && (
                    <small>Se abre cuando te abran el módulo</small>
                  )}
                </span>
                {clase.estado === 'abierta' ? (
                  <Play size={15} />
                ) : clase.estado === 'proxima' ? (
                  <Clock3 size={15} />
                ) : (
                  <Lock size={15} />
                )}
              </>
            )

            return (
              <li key={clase.id} className={`forma-clase es-${clase.estado}`}>
                {clase.estado === 'abierta' ? (
                  <Link href={`/forma/clase/${clase.id}`}>{contenido}</Link>
                ) : (
                  <span>{contenido}</span>
                )}
              </li>
            )
          })}
        </ol>
      )}
    </article>
  )
}

export default async function AulaPage() {
  const usuario = await usuarioActual()
  if (!usuario) redirect('/forma/entrar')

  const [mias, inscribibles, escuelas, modulos] = await Promise.all([
    getInscripcionesDeUsuario(usuario.id),
    getCohortesParaInscribirse(),
    getEscuelas(),
    getModulosParaUsuario(usuario.id),
  ])

  const activas = mias.filter((i) => i.estado === 'pendiente' || i.estado === 'aprobada')
  const yaSolicitadas = activas.map((i) => i.cohorte_id)
  const puedeInscribirse = inscribibles.some((c) => !yaSolicitadas.includes(c.id) && c.hayCupo)

  // Los módulos vienen ordenados por escuela y número, así que agruparlos es
  // recorrerlos una vez. Rehacer el orden aquí sería deshacer el del ORDER BY.
  const porEscuela = new Map<string, Modulo[]>()
  for (const modulo of modulos) {
    porEscuela.set(modulo.escuela_id, [...(porEscuela.get(modulo.escuela_id) ?? []), modulo])
  }

  return (
    <main className="forma-aula">
      <header className="forma-aula-barra">
        <Link href="/forma" className="forma-logo">
          <img src="/marca/forma-horizontal.svg" alt="FORMA" />
        </Link>
        <div className="forma-aula-usuario">
          <span>{[usuario.nombre, usuario.apellido].filter(Boolean).join(' ')}</span>
          <SalirBoton />
        </div>
      </header>

      <section className="forma-wrap forma-aula-cuerpo">
        <p className="forma-eyebrow">Tu aula</p>
        <h1>Hola, {usuario.nombre}</h1>

        {mias.length > 0 && (
          <div className="forma-solicitudes">
            {mias.map((inscripcion) => {
              const Icono = ICONO[inscripcion.estado]

              return (
                <article
                  key={inscripcion.id}
                  className={`forma-solicitud es-${inscripcion.estado}`}
                  style={{ '--escuela': inscripcion.escuela_color } as React.CSSProperties}
                >
                  <span className="forma-solicitud-barra" />
                  <div className="forma-solicitud-cuerpo">
                    <div className="forma-solicitud-cabeza">
                      <h2>{inscripcion.escuela_nombre}</h2>
                      <span className="forma-estado">
                        <Icono size={13} /> {ETIQUETA_INSCRIPCION[inscripcion.estado]}
                      </span>
                    </div>
                    <p className="forma-solicitud-meta">{inscripcion.cohorte_nombre}</p>
                    <p>{explicacion(inscripcion)}</p>
                  </div>
                </article>
              )
            })}
          </div>
        )}

        {modulos.length > 0 && (
          <div className="forma-modulos">
            {[...porEscuela.entries()].map(([escuelaId, suyos]) => (
              <section key={escuelaId} className="forma-modulos-escuela">
                <h2 className="forma-aula-titulo">{suyos[0].escuela_nombre}</h2>
                <p className="forma-modulos-ayuda">
                  Diez módulos de seis clases. La escuela te va abriendo los módulos, y las clases
                  de cada uno salen de a una por semana desde el día que te lo abren.
                </p>
                {suyos.map((modulo) => (
                  <ModuloCard key={modulo.id} modulo={modulo} />
                ))}
              </section>
            ))}
          </div>
        )}

        {puedeInscribirse ? (
          <div className="forma-aviso es-accion">
            <div>
              <strong>
                {activas.length > 0
                  ? '¿Quieres entrar a otra escuela?'
                  : 'Elige tu escuela para empezar'}
              </strong>
              <p>
                Consignas, le tomas una foto al comprobante y lo subes. Te abrimos el contenido en
                cuanto lo revisemos
                {inscribibles[0]?.fecha_inicio &&
                  `. La próxima promoción empieza el ${formatearFechaSuelta(inscribibles[0].fecha_inicio)}`}
                .
              </p>
            </div>
            <Link className="forma-boton forma-boton-claro" href="/forma/inscripcion">
              Inscribirme <ArrowUpRight size={15} />
            </Link>
          </div>
        ) : (
          mias.length === 0 && (
            <div className="forma-aviso">
              <Clock3 size={18} />
              <div>
                <strong>Todavía no estás inscrito en ninguna escuela.</strong>
                <p>
                  Ahora mismo no hay ninguna escuela abierta a la que apuntarte. Escríbenos y te
                  decimos cuándo empieza la próxima.
                </p>
              </div>
            </div>
          )
        )}

        {activas.length === 0 && (
          <>
            <h2 className="forma-aula-titulo">Las cuatro escuelas</h2>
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
                </article>
              ))}
            </div>
          </>
        )}
      </section>
    </main>
  )
}
