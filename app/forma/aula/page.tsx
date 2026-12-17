import { NO_INDEXAR } from '@/lib/seo'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  CircleAlert,
  Clock3,
  Lock,
  Play,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import {
  getCohortesParaInscribirse,
  getEscuelas,
  getInscripcionesDeUsuario,
  getModulosParaUsuario,
} from '@/lib/queries'
import { formatearPesos, type Inscripcion } from '@/lib/inscripciones'
import { cuandoSeAbre, marcarClases, type Clase, type Modulo } from '@/lib/catalogo'
import { ETIQUETA_MODULO, porcentaje } from '@/lib/progreso'
import { usuarioActual } from '@/lib/sesion'
import SalirBoton from '@/components/forma/salir-boton'
import Marca from '@/components/marca'

export const metadata = { ...NO_INDEXAR, title: 'Mi aula · FORMA' }
export const dynamic = 'force-dynamic'

// ─────────────────────────────────────────────────────────────────────────
//  Piezas pequeñas
// ─────────────────────────────────────────────────────────────────────────

function Anillo({ valor, color }: { valor: number; color: string }) {
  const radio = 54
  const largo = 2 * Math.PI * radio

  return (
    <div className="aula-anillo" style={{ '--escuela': color } as React.CSSProperties}>
      <svg viewBox="0 0 128 128" aria-hidden>
        <circle cx="64" cy="64" r={radio} className="aula-anillo-fondo" />
        <circle
          cx="64"
          cy="64"
          r={radio}
          className="aula-anillo-valor"
          strokeDasharray={largo}
          strokeDashoffset={largo - (largo * valor) / 100}
        />
      </svg>
      <div className="aula-anillo-texto">
        <strong>{valor}%</strong>
        <span>de la escuela</span>
      </div>
    </div>
  )
}

function Barra({ valor }: { valor: number }) {
  return (
    <span className="aula-barra" role="progressbar" aria-valuenow={valor} aria-valuemin={0} aria-valuemax={100}>
      <span style={{ width: `${valor}%` }} />
    </span>
  )
}

/** Los cuatro pasos de la matrícula, para que nadie se quede sin saber dónde va. */
function Pasos({ actual }: { actual: 1 | 2 | 3 | 4 }) {
  const pasos = ['Cuenta creada', 'Matrícula enviada', 'Validando tu pago', 'Aula abierta']

  return (
    <ol className="aula-pasos">
      {pasos.map((paso, i) => {
        const n = i + 1
        const estado = n < actual ? 'hecho' : n === actual ? 'actual' : 'pendiente'
        return (
          <li key={paso} className={`es-${estado}`}>
            <span className="aula-pasos-punto">{estado === 'hecho' ? <Check size={13} /> : n}</span>
            <span>{paso}</span>
          </li>
        )
      })}
    </ol>
  )
}

// ─────────────────────────────────────────────────────────────────────────
//  Antes del aula: la matrícula en revisión o rechazada
// ─────────────────────────────────────────────────────────────────────────

function MatriculaEnEspera({ inscripcion }: { inscripcion: Inscripcion }) {
  const rechazada = inscripcion.estado === 'rechazada'
  // Vino del formulario: la plataforma no tiene su comprobante, y no puede decir que sí.
  const porFuera = !inscripcion.pagos?.some((p) => p.comprobante_path)

  return (
    <section
      className={`aula-espera${rechazada ? ' es-rechazada' : ''}`}
      style={{ '--escuela': inscripcion.escuela_color } as React.CSSProperties}
    >
      <Marca forma="salpicadura-a" className="aula-espera-gotas" />
      <div className="aula-espera-icono">
        {rechazada ? <CircleAlert size={26} /> : <span className="aula-latido" />}
      </div>
      <p className="forma-eyebrow">Escuela de {inscripcion.escuela_nombre}</p>
      <h2>{rechazada ? 'No pudimos validar tu pago' : 'Estamos validando tu pago'}</h2>
      <p className="aula-espera-texto">
        {rechazada
          ? inscripcion.motivo_rechazo ||
            'Revisamos tu comprobante y no logramos confirmarlo. Envíalo de nuevo con una foto donde se lean bien la fecha y el valor.'
          : porFuera
            ? 'Ya tenemos tu inscripción. El equipo de la escuela está revisando los comprobantes que llegaron por WhatsApp y, cuando confirme el tuyo, se abre en tu aula lo que pagaste. Si todavía no lo has enviado, mándalo por WhatsApp a la escuela.'
            : 'Recibimos tu comprobante de matrícula. En cuanto el equipo de la escuela lo confirme se abre tu aula con el primer módulo. Normalmente tarda menos de un día.'}
      </p>

      {!rechazada && <Pasos actual={3} />}

      {rechazada && (
        <Link className="forma-boton forma-boton-claro" href="/forma/inscripcion">
          Enviar otro comprobante <ArrowUpRight size={15} />
        </Link>
      )}
    </section>
  )
}

// ─────────────────────────────────────────────────────────────────────────
//  El aviso de pago del módulo terminado
// ─────────────────────────────────────────────────────────────────────────

function AvisoPago({ modulo, enModulo = false }: { modulo: Modulo; enModulo?: boolean }) {
  const extra = enModulo ? ' en-modulo' : ''
  // Qué gana al pagar: el siguiente módulo, o cerrar la escuela si era el último.
  const premio = modulo.numero >= 10 ? 'y terminas la escuela' : `y se te abre el módulo ${modulo.numero + 1}`

  if (modulo.estado === 'pago_en_revision') {
    return (
      <div className={`aula-aviso-pago es-revision${extra}`}>
        <span className="aula-latido" />
        <div>
          <strong>Estamos comprobando tu pago del módulo {modulo.numero}</strong>
          <p>
            Ya lo recibimos. Cuando quede confirmado se abre el módulo {modulo.numero + 1} y
            puedes seguir. Te puede tomar hasta un día.
          </p>
        </div>
      </div>
    )
  }

  const rechazado = modulo.estado === 'pago_rechazado'

  return (
    <div className={`aula-aviso-pago ${rechazado ? 'es-rechazado' : 'es-pagar'}${extra}`}>
      {rechazado ? <CircleAlert size={22} /> : <Sparkles size={22} />}
      <div>
        <strong>
          {rechazado
            ? `No pudimos confirmar el pago del módulo ${modulo.numero}`
            : `¡Terminaste el módulo ${modulo.numero}!`}
        </strong>
        <p>
          {rechazado
            ? modulo.ultimoPago?.nota || 'Envía de nuevo el comprobante para seguir.'
            : `Completaste sus ${modulo.totalClases} clases. Paga ${formatearPesos(modulo.precio_cop)}, sube el comprobante ${premio}.`}
        </p>
      </div>
      <Link className="forma-boton forma-boton-claro" href={`/forma/modulo/${modulo.id}/pagar`}>
        {rechazado ? 'Reenviar comprobante' : `Pagar ${formatearPesos(modulo.precio_cop)}`}
        <ArrowRight size={15} />
      </Link>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────
//  Un módulo en la ruta
// ─────────────────────────────────────────────────────────────────────────

function FilaClase({ clase, porClases }: { clase: Clase; porClases: boolean }) {
  const abierta = clase.estado === 'abierta'
  const contenido = (
    <>
      <span className={`aula-clase-marca${clase.completada ? ' es-vista' : ''}`}>
        {clase.completada ? <Check size={13} /> : clase.numero}
      </span>
      <span className="aula-clase-texto">
        <strong>{clase.titulo}</strong>
        <small>
          {clase.completada
            ? 'Vista'
            : clase.estado === 'proxima'
              ? cuandoSeAbre(clase.disponibleEl)
              : clase.estado === 'bloqueada'
                ? porClases
                  ? 'No incluida en tu pago'
                  : 'Se abre con el módulo'
                : 'Disponible'}
        </small>
      </span>
      {abierta ? <Play size={15} /> : clase.estado === 'proxima' ? <Clock3 size={15} /> : <Lock size={15} />}
    </>
  )

  return (
    <li className={`aula-clase es-${clase.estado}${clase.completada ? ' es-vista' : ''}`}>
      {abierta ? <Link href={`/forma/clase/${clase.id}`}>{contenido}</Link> : <span>{contenido}</span>}
    </li>
  )
}

function ModuloEnRuta({ modulo, abierto }: { modulo: Modulo; abierto: boolean }) {
  const marcado = marcarClases(modulo)
  const clases = marcado.clases ?? []
  const total = modulo.totalClases ?? 0
  const hechas = modulo.completadas ?? 0
  const estado = modulo.estado ?? 'bloqueado'

  const Icono =
    estado === 'pagado' ? Check : estado === 'bloqueado' ? Lock : estado === 'pago_en_revision' ? Clock3 : null

  return (
    <li className={`aula-modulo es-${estado}`}>
      <span className="aula-modulo-nodo">{Icono ? <Icono size={15} /> : modulo.numero}</span>

      <details className="aula-modulo-caja" open={abierto}>
        <summary>
          <div className="aula-modulo-titulo">
            <small>Módulo {modulo.numero}</small>
            <h3>{modulo.nombre === `Módulo ${modulo.numero}` ? 'Contenido por anunciar' : modulo.nombre}</h3>
          </div>
          <div className="aula-modulo-meta">
            {estado !== 'bloqueado' && total > 0 && (
              <span className="aula-modulo-cuenta">
                {hechas}/{total}
              </span>
            )}
            <span className={`aula-chip es-${estado}`}>{ETIQUETA_MODULO[estado]}</span>
          </div>
        </summary>

        {estado !== 'bloqueado' && total > 0 && <Barra valor={porcentaje(hechas, total)} />}

        {modulo.descripcion && <p className="aula-modulo-desc">{modulo.descripcion}</p>}

        {estado === 'bloqueado' ? (
          <p className="aula-modulo-nota">
            <Lock size={13} />{' '}
            {modulo.numero === 1
              ? 'Se abre al confirmar tu matrícula.'
              : `Se abre al confirmar el pago del módulo ${modulo.numero - 1}.`}
          </p>
        ) : !modulo.publicado || clases.length === 0 ? (
          <p className="aula-modulo-nota">
            <Clock3 size={13} /> La escuela está preparando las clases de este módulo.
          </p>
        ) : (
          <ol className="aula-clases">
            {clases.map((clase) => (
              <FilaClase key={clase.id} clase={clase} porClases={estado === 'por_clases'} />
            ))}
          </ol>
        )}

        {estado === 'por_clases' && (
          <p className="aula-modulo-nota">
            <Lock size={13} /> Estás tomando este módulo por clases. Para abrir otra, envía tu pago a la
            escuela por WhatsApp.
          </p>
        )}

        {(estado === 'por_pagar' || estado === 'pago_rechazado' || estado === 'pago_en_revision') && (
          <AvisoPago modulo={modulo} enModulo />
        )}
      </details>
    </li>
  )
}

// ─────────────────────────────────────────────────────────────────────────
//  El tablero de una escuela
// ─────────────────────────────────────────────────────────────────────────

function TableroEscuela({ modulos }: { modulos: Modulo[] }) {
  const primero = modulos[0]
  const color = primero.escuela_color ?? '#25A7AA'

  const totalClases = modulos.reduce((suma, m) => suma + (m.totalClases ?? 0), 0)
  const hechas = modulos.reduce((suma, m) => suma + (m.completadas ?? 0), 0)
  const pagados = modulos.filter((m) => m.estado === 'pagado').length

  // El módulo donde está: el primero abierto que todavía no se ha pagado.
  const actual =
    modulos.find((m) => m.estado && m.estado !== 'pagado' && m.estado !== 'bloqueado') ??
    modulos.find((m) => m.estado === 'bloqueado') ??
    null

  const pendientesDePago = modulos.filter(
    (m) => m.estado === 'por_pagar' || m.estado === 'pago_en_revision' || m.estado === 'pago_rechazado',
  )

  // La siguiente clase por ver, para el botón grande de «continuar».
  let siguiente: { clase: Clase; modulo: Modulo } | null = null
  for (const modulo of modulos) {
    if (modulo.estado === 'bloqueado' || modulo.estado === 'pagado') continue
    const clase = (marcarClases(modulo).clases ?? []).find((c) => c.estado === 'abierta' && !c.completada)
    if (clase) {
      siguiente = { clase, modulo }
      break
    }
  }

  const proxima = actual
    ? (marcarClases(actual).clases ?? []).find((c) => c.estado === 'proxima')
    : undefined

  return (
    <section className="aula-escuela" style={{ '--escuela': color } as React.CSSProperties}>
      <header className="aula-hero">
        <Marca forma="trazo-b" className="aula-hero-trazo" />
        <Marca forma="salpicadura-a" className="aula-hero-gotas" />
        <div className="aula-hero-texto">
          <p className="forma-eyebrow">Tu escuela</p>
          <h2>{primero.escuela_nombre}</h2>
          <div className="aula-cifras">
            <div>
              <strong>{actual ? actual.numero : modulos.length}</strong>
              <span>Módulo actual</span>
            </div>
            <div>
              <strong>
                {pagados}
                <em>/{modulos.length}</em>
              </strong>
              <span>Módulos completados</span>
            </div>
            <div>
              <strong>
                {hechas}
                <em>/{totalClases}</em>
              </strong>
              <span>Clases vistas</span>
            </div>
          </div>
        </div>
        <Anillo valor={porcentaje(hechas, totalClases)} color={color} />
      </header>

      {pendientesDePago.map((modulo) => (
        <AvisoPago key={modulo.id} modulo={modulo} />
      ))}

      {siguiente ? (
        <Link className="aula-continuar" href={`/forma/clase/${siguiente.clase.id}`}>
          <span className="aula-continuar-play">
            <Play size={20} />
          </span>
          <span className="aula-continuar-texto">
            <small>
              Continúa · Módulo {siguiente.modulo.numero}, clase {siguiente.clase.numero}
            </small>
            <strong>{siguiente.clase.titulo}</strong>
          </span>
          <ArrowRight size={18} />
        </Link>
      ) : (
        pendientesDePago.length === 0 &&
        proxima && (
          <div className="aula-continuar es-quieto">
            <span className="aula-continuar-play">
              <Clock3 size={20} />
            </span>
            <span className="aula-continuar-texto">
              <small>Vas al día</small>
              <strong>
                La clase {proxima.numero}: {cuandoSeAbre(proxima.disponibleEl)?.toLowerCase()}
              </strong>
            </span>
          </div>
        )
      )}

      <div className="aula-ruta-cabeza">
        <h3>Tu ruta</h3>
        <p>
          Cada módulo trae seis clases que se abren de a una por semana. Al terminarlas pagas el
          módulo ({formatearPesos(primero.precio_cop)}) y se abre el siguiente.
        </p>
      </div>

      <ol className="aula-ruta">
        {modulos.map((modulo) => (
          <ModuloEnRuta key={modulo.id} modulo={modulo} abierto={modulo.id === actual?.id} />
        ))}
      </ol>
    </section>
  )
}

// ─────────────────────────────────────────────────────────────────────────
//  La página
// ─────────────────────────────────────────────────────────────────────────

export default async function AulaPage() {
  const usuario = await usuarioActual()
  if (!usuario) redirect('/forma/entrar')

  const [mias, inscribibles, escuelas, modulos] = await Promise.all([
    getInscripcionesDeUsuario(usuario.id),
    getCohortesParaInscribirse(),
    getEscuelas(),
    getModulosParaUsuario(usuario.id),
  ])

  const aprobadas = mias.filter((i) => i.estado === 'aprobada')
  const enEspera = mias.filter((i) => i.estado === 'pendiente' || i.estado === 'rechazada')
  const activas = mias.filter((i) => i.estado === 'pendiente' || i.estado === 'aprobada')
  const yaSolicitadas = new Set(activas.map((i) => i.cohorte_id))
  const puedeOtra = inscribibles.some((c) => !yaSolicitadas.has(c.id) && c.hayCupo && !mias.some((i) => i.cohorte_id === c.id && i.estado === 'rechazada'))

  const porEscuela = new Map<string, Modulo[]>()
  for (const modulo of modulos) {
    porEscuela.set(modulo.escuela_id, [...(porEscuela.get(modulo.escuela_id) ?? []), modulo])
  }

  const nombre = [usuario.nombre, usuario.apellido].filter(Boolean).join(' ')
  const iniciales = [usuario.nombre, usuario.apellido]
    .filter(Boolean)
    .map((parte) => parte!.trim()[0]?.toUpperCase())
    .join('')
    .slice(0, 2)

  return (
    <main className="forma-aula aula">
      <header className="forma-aula-barra">
        <Link href="/forma" className="forma-logo">
          <img src="/marca/forma-horizontal.svg" alt="FORMA" />
        </Link>
        <div className="forma-aula-usuario">
          <span className="aula-avatar" aria-hidden>
            {iniciales}
          </span>
          <span>{nombre}</span>
          <SalirBoton />
        </div>
      </header>

      <Marca forma="trazo-c" color="var(--naranja)" className="aula-marca-arriba" />
      <Marca forma="salpicadura-a" color="var(--naranja)" className="aula-marca-gotas" />
      <Marca forma="trazo-a" color="var(--agua)" className="aula-marca-abajo" />

      <div className="forma-wrap aula-cuerpo">
        <div className="aula-saludo">
          <p className="forma-eyebrow">Mi aula</p>
          <h1>Hola, {usuario.nombre}</h1>
          {aprobadas.length > 0 && (
            <p className="aula-saludo-texto">
              <ShieldCheck size={15} /> Tu matrícula está confirmada. Este es tu espacio para
              avanzar a tu ritmo.
            </p>
          )}
        </div>

        {enEspera.map((inscripcion) => (
          <MatriculaEnEspera key={inscripcion.id} inscripcion={inscripcion} />
        ))}

        {[...porEscuela.values()].map((suyos) => (
          <TableroEscuela key={suyos[0].escuela_id} modulos={suyos} />
        ))}

        {aprobadas.length > 0 && modulos.length === 0 && (
          <div className="forma-aviso">
            <Clock3 size={18} />
            <div>
              <strong>Tu aula se está preparando</strong>
              <p>La escuela está cargando los módulos. Vuelve en unos días.</p>
            </div>
          </div>
        )}

        {mias.length === 0 && (
          <section className="aula-bienvenida">
            <Marca forma="trazo-b" color="var(--naranja)" className="aula-bienvenida-trazo" />
            <Marca forma="salpicadura-b" color="var(--agua)" className="aula-bienvenida-gotas" />
            <p className="forma-eyebrow">Primer paso</p>
            <h2>Elige la escuela en la que te vas a formar</h2>
            <p>
              Te inscribes, pagas la matrícula y subes la foto del comprobante. Cuando lo
              confirmemos se abre tu aula con el primer módulo. Cada módulo se paga al terminarlo.
            </p>
            <Pasos actual={1} />
            <Link className="forma-boton forma-boton-claro" href="/forma/inscripcion">
              Inscribirme <ArrowUpRight size={15} />
            </Link>

            <div className="forma-escuelas-grid aula-escuelas">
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
          </section>
        )}

        {mias.length > 0 && puedeOtra && (
          <div className="forma-aviso es-accion aula-otra">
            <div>
              <strong>¿Quieres formarte también en otra escuela?</strong>
              <p>Puedes estar en varias a la vez. Cada una lleva su propia matrícula.</p>
            </div>
            <Link className="forma-boton forma-boton-borde" href="/forma/inscripcion">
              Ver escuelas <ArrowUpRight size={15} />
            </Link>
          </div>
        )}
      </div>
    </main>
  )
}
