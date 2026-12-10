import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ChevronLeft, IdCard, Mail, MessageCircle, Phone } from 'lucide-react'
import { getFichaEstudiante } from '@/lib/queries'
import { UUID } from '@/lib/admin-storage'
import { ETIQUETA_INSCRIPCION, formatearPesos } from '@/lib/inscripciones'
import AdminHeader from '@/components/admin/admin-header'
import { DecisionMatricula, ModuloDeFicha } from '@/components/admin/ficha-acciones'

type Props = { params: Promise<{ id: string }> }

export const metadata = { title: 'Ficha del estudiante · Palabras de Vida' }
export const dynamic = 'force-dynamic'

function fecha(iso: string | null) {
  if (!iso) return '—'
  return new Intl.DateTimeFormat('es-CO', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'America/Bogota',
  }).format(new Date(iso))
}

const ETIQUETA_PAGO = { pendiente: 'En revisión', aprobado: 'Aprobado', rechazado: 'Rechazado' }

/** El número en formato de WhatsApp: solo dígitos, con 57 si es un celular colombiano. */
function whatsapp(telefono: string | null) {
  if (!telefono) return null
  const digitos = telefono.replace(/\D/g, '')
  if (digitos.length === 10 && digitos.startsWith('3')) return `57${digitos}`
  return digitos.length >= 10 ? digitos : null
}

export default async function FichaEstudiantePage({ params }: Props) {
  const { id } = await params
  if (!UUID.test(id)) notFound()

  const ficha = await getFichaEstudiante(id)
  if (!ficha) notFound()

  const { usuario, inscripciones, modulos, pagos } = ficha
  const nombre = `${usuario.nombre} ${usuario.apellido}`.trim()
  const wa = whatsapp(usuario.telefono)

  return (
    <>
      <AdminHeader title={nombre} />
      <div className="admin-content ficha">
        <Link href="/admin/estudiantes" className="ficha-volver">
          <ChevronLeft size={15} /> Todos los estudiantes
        </Link>

        {/* ── Perfil ─────────────────────────────────────────────── */}
        <section className="ficha-perfil">
          <span className="ficha-avatar">
            {[usuario.nombre, usuario.apellido]
              .filter(Boolean)
              .map((p) => p[0]?.toUpperCase())
              .join('')
              .slice(0, 2)}
          </span>
          <div className="ficha-perfil-datos">
            <h2>{nombre}</h2>
            <ul>
              <li>
                <Mail size={14} /> <a href={`mailto:${usuario.email}`}>{usuario.email}</a>
              </li>
              {usuario.telefono && (
                <li>
                  <Phone size={14} /> {usuario.telefono}
                  {wa && (
                    <a className="ficha-wa" href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer">
                      <MessageCircle size={13} /> WhatsApp
                    </a>
                  )}
                </li>
              )}
              {usuario.documento && (
                <li>
                  <IdCard size={14} /> {usuario.documento}
                </li>
              )}
            </ul>
          </div>
          <dl className="ficha-perfil-meta">
            <div>
              <dt>Registrado</dt>
              <dd>{fecha(usuario.creada_en)}</dd>
            </div>
            <div>
              <dt>Último acceso</dt>
              <dd>{fecha(usuario.ultimo_acceso)}</dd>
            </div>
            <div>
              <dt>Cuenta</dt>
              <dd>{usuario.activo ? 'Activa' : 'Desactivada'}</dd>
            </div>
          </dl>
        </section>

        {inscripciones.length === 0 && (
          <p className="admin-vacio">Esta persona creó su cuenta pero todavía no se ha inscrito a ninguna escuela.</p>
        )}

        {/* ── Una sección por escuela ────────────────────────────── */}
        {inscripciones.map((inscripcion) => {
          const suyos = modulos.filter((m) => m.escuela_id === inscripcion.escuela_id)
          const hechas = suyos.reduce((s, m) => s + (m.completadas ?? 0), 0)
          const total = suyos.reduce((s, m) => s + (m.totalClases ?? 0), 0)
          const pagados = suyos.filter((m) => m.estado === 'pagado').length

          return (
            <section
              key={inscripcion.id}
              className="ficha-escuela"
              style={{ '--escuela': inscripcion.escuela_color } as React.CSSProperties}
            >
              <header className="ficha-escuela-cabeza">
                <div>
                  <p className="ficha-eyebrow">{inscripcion.cohorte_nombre}</p>
                  <h3>Escuela de {inscripcion.escuela_nombre}</h3>
                </div>
                <span className={`chip es-${inscripcion.estado}`}>
                  {ETIQUETA_INSCRIPCION[inscripcion.estado]}
                  {inscripcion.via !== 'comprobante' && ` · ${inscripcion.via}`}
                </span>
              </header>

              <div className="ficha-matricula">
                <div>
                  <p className="ficha-eyebrow">Matrícula</p>
                  {inscripcion.matricula ? (
                    <p className="ficha-matricula-datos">
                      <strong>
                        {formatearPesos(inscripcion.matricula.monto_cop ?? inscripcion.cohorte_precio) ?? 'Sin valor'}
                      </strong>
                      {inscripcion.matricula.metodo && <span>{inscripcion.matricula.metodo}</span>}
                      {inscripcion.matricula.referencia && <span>Ref. {inscripcion.matricula.referencia}</span>}
                      <span>Enviada {fecha(inscripcion.matricula.creado)}</span>
                    </p>
                  ) : (
                    <p className="ficha-matricula-datos">
                      <span>
                        {inscripcion.via === 'codigo'
                          ? 'Entró con código de acceso.'
                          : inscripcion.via === 'regalo'
                            ? 'Cupo abierto a mano por la escuela.'
                            : 'Sin comprobante registrado.'}
                      </span>
                    </p>
                  )}
                  {inscripcion.motivo_rechazo && inscripcion.estado === 'rechazada' && (
                    <p className="ficha-motivo">Motivo del rechazo: {inscripcion.motivo_rechazo}</p>
                  )}
                </div>
                <DecisionMatricula
                  inscripcionId={inscripcion.id}
                  estado={inscripcion.estado}
                  pagoId={inscripcion.matricula?.tieneComprobante ? inscripcion.matricula.id : null}
                />
              </div>

              {inscripcion.estado === 'aprobada' && (
                <>
                  <div className="ficha-avance">
                    <div>
                      <strong>{pagados}/{suyos.length}</strong>
                      <span>módulos completados y pagados</span>
                    </div>
                    <div>
                      <strong>{hechas}/{total}</strong>
                      <span>clases vistas</span>
                    </div>
                    <span className="ficha-avance-barra">
                      <span style={{ width: `${total ? Math.round((hechas / total) * 100) : 0}%` }} />
                    </span>
                  </div>

                  <ol className="ficha-modulos">
                    {suyos.map((modulo) => (
                      <ModuloDeFicha key={modulo.id} usuarioId={usuario.id} modulo={modulo} />
                    ))}
                  </ol>
                </>
              )}
            </section>
          )
        })}

        {/* ── Historial de pagos ─────────────────────────────────── */}
        {pagos.length > 0 && (
          <section className="ficha-historial">
            <h3 className="admin-subtitulo">Historial de pagos</h3>
            <div className="ficha-historial-tabla">
              {pagos.map((pago) => (
                <div key={pago.id} className="ficha-historial-fila">
                  <span>
                    <strong>{pago.concepto || (pago.tipo === 'matricula' ? 'Matrícula' : 'Módulo')}</strong>
                    <small>{fecha(pago.creado)}</small>
                  </span>
                  <span>{formatearPesos(pago.monto_cop) ?? '—'}</span>
                  <span className="est-tenue">{pago.metodo ?? '—'}</span>
                  <span className={`chip es-${pago.estado === 'aprobado' ? 'aprobada' : pago.estado === 'rechazado' ? 'rechazada' : 'pendiente'}`}>
                    {ETIQUETA_PAGO[pago.estado]}
                  </span>
                  {pago.tieneComprobante ? (
                    <a href={`/api/admin/comprobante/${pago.id}`} target="_blank" rel="noreferrer" className="ficha-enlace">
                      Comprobante
                    </a>
                  ) : (
                    <span className="est-tenue">Sin archivo</span>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </>
  )
}
