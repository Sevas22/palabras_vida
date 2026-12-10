'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, ExternalLink, Mail, Phone, Ticket, X } from 'lucide-react'
import {
  ETIQUETA_INSCRIPCION,
  formatearPesos,
  type EstadoInscripcion,
  type Inscripcion,
} from '@/lib/inscripciones'

const FILTROS: { valor: EstadoInscripcion | 'todas'; etiqueta: string }[] = [
  { valor: 'pendiente', etiqueta: 'Por revisar' },
  { valor: 'aprobada', etiqueta: 'Aprobadas' },
  { valor: 'rechazada', etiqueta: 'Rechazadas' },
  { valor: 'todas', etiqueta: 'Todas' },
]

function fechaCorta(iso: string) {
  return new Intl.DateTimeFormat('es-CO', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Bogota',
  }).format(new Date(iso))
}

export default function BandejaInscripciones({
  items,
  soloPendientes = false,
}: {
  items: Inscripcion[]
  /** Como bandeja de trabajo: solo lo que espera decisión, sin filtros. */
  soloPendientes?: boolean
}) {
  const router = useRouter()
  const [filtro, setFiltro] = useState<EstadoInscripcion | 'todas'>('pendiente')
  const [rechazando, setRechazando] = useState<string | null>(null)
  const [motivo, setMotivo] = useState('')
  const [ocupado, setOcupado] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const visibles = filtro === 'todas' ? items : items.filter((i) => i.estado === filtro)

  const decidir = async (id: string, estado: EstadoInscripcion, razon?: string) => {
    setOcupado(id)
    setError(null)

    try {
      const respuesta = await fetch(`/api/admin/inscripcion/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ estado, motivo: razon }),
      })

      if (!respuesta.ok) {
        const datos = await respuesta.json().catch(() => ({}))
        setError(datos.error ?? 'No se pudo guardar el cambio.')
        setOcupado(null)
        return
      }

      setRechazando(null)
      setMotivo('')
      router.refresh()
    } catch {
      setError('No hay conexión con el servidor.')
    } finally {
      setOcupado(null)
    }
  }

  return (
    <div className="bandeja">
      {!soloPendientes && (
      <div className="bandeja-filtros">
        {FILTROS.map(({ valor, etiqueta }) => {
          const cuantas = valor === 'todas' ? items.length : items.filter((i) => i.estado === valor).length
          return (
            <button
              key={valor}
              className={filtro === valor ? 'active' : ''}
              onClick={() => setFiltro(valor)}
            >
              {etiqueta} <span>{cuantas}</span>
            </button>
          )
        })}
      </div>
      )}

      {error && <p className="form-error">{error}</p>}

      {visibles.length === 0 ? (
        <p className="admin-vacio">
          {filtro === 'pendiente'
            ? 'No hay solicitudes por revisar. Todo al día.'
            : 'No hay nada en este filtro.'}
        </p>
      ) : (
        <div className="bandeja-lista">
          {visibles.map((inscripcion) => {
            const pago = inscripcion.pagos?.[0]
            const trabajando = ocupado === inscripcion.id

            return (
              <article
                key={inscripcion.id}
                className={`solicitud es-${inscripcion.estado}`}
                style={{ '--escuela': inscripcion.escuela_color } as React.CSSProperties}
              >
                <div className="solicitud-cabeza">
                  <div>
                    <h3>
                      <a href={`/admin/estudiantes/${inscripcion.usuario_id}`}>{inscripcion.usuario_nombre}</a>
                    </h3>
                    <p className="solicitud-escuela">
                      <span className="solicitud-punto" />
                      {inscripcion.escuela_nombre} · {inscripcion.cohorte_nombre}
                      {inscripcion.cupon && (
                        <span className="solicitud-cupon">
                          Cupón {inscripcion.cupon} ·{' '}
                          {inscripcion.descuento_pct === 100 ? 'gratis' : `-${inscripcion.descuento_pct}%`}
                        </span>
                      )}
                    </p>
                  </div>
                  <span className={`chip es-${inscripcion.estado}`}>
                    {ETIQUETA_INSCRIPCION[inscripcion.estado]}
                  </span>
                </div>

                <dl className="solicitud-datos">
                  <div>
                    <dt>
                      <Mail size={13} /> Correo
                    </dt>
                    <dd>
                      <a href={`mailto:${inscripcion.usuario_email}`}>{inscripcion.usuario_email}</a>
                    </dd>
                  </div>
                  {inscripcion.usuario_telefono && (
                    <div>
                      <dt>
                        <Phone size={13} /> Celular
                      </dt>
                      <dd>
                        <a href={`tel:${inscripcion.usuario_telefono}`}>
                          {inscripcion.usuario_telefono}
                        </a>
                      </dd>
                    </div>
                  )}
                  {inscripcion.usuario_documento && (
                    <div>
                      <dt>Cédula</dt>
                      <dd>{inscripcion.usuario_documento}</dd>
                    </div>
                  )}
                  <div>
                    <dt>Solicitó</dt>
                    <dd>{fechaCorta(inscripcion.created_at)}</dd>
                  </div>
                </dl>

                {inscripcion.via === 'codigo' ? (
                  <p className="solicitud-pago es-codigo">
                    <Ticket size={14} /> Entró con un código de acceso. No hay comprobante que
                    revisar.
                  </p>
                ) : pago ? (
                  <div className="solicitud-pago">
                    <div className="solicitud-pago-datos">
                      {pago.monto_cop != null && <strong>{formatearPesos(pago.monto_cop)}</strong>}
                      {pago.metodo && <span>{pago.metodo}</span>}
                      {pago.referencia && <span>Ref. {pago.referencia}</span>}
                      {pago.monto_cop == null && !pago.metodo && (
                        <span className="solicitud-sin-datos">No escribió los datos del pago</span>
                      )}
                    </div>
                    <a
                      className="preview-button"
                      href={`/api/admin/comprobante/${pago.id}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Ver comprobante <ExternalLink size={14} />
                    </a>
                  </div>
                ) : (
                  <p className="solicitud-pago es-falta">
                    No llegó el comprobante. Pídeselo antes de aprobar.
                  </p>
                )}

                {inscripcion.estado === 'rechazada' && inscripcion.motivo_rechazo && (
                  <p className="solicitud-motivo">
                    <strong>Motivo:</strong> {inscripcion.motivo_rechazo}
                  </p>
                )}

                {rechazando === inscripcion.id ? (
                  <div className="solicitud-rechazo">
                    <label>
                      ¿Por qué se rechaza? Esto es lo que verá la persona.
                      <textarea
                        value={motivo}
                        rows={2}
                        autoFocus
                        disabled={trabajando}
                        onChange={(evento) => setMotivo(evento.target.value)}
                        placeholder="La imagen no deja ver el valor. Vuelve a subirla, por favor."
                      />
                    </label>
                    <div className="solicitud-acciones">
                      <button
                        className="boton-peligro"
                        disabled={trabajando || !motivo.trim()}
                        onClick={() => decidir(inscripcion.id, 'rechazada', motivo)}
                      >
                        {trabajando ? 'Guardando...' : 'Confirmar rechazo'}
                      </button>
                      <button
                        className="boton-suave"
                        disabled={trabajando}
                        onClick={() => {
                          setRechazando(null)
                          setMotivo('')
                        }}
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="solicitud-acciones">
                    {inscripcion.estado !== 'aprobada' && (
                      <button
                        className="boton-primario"
                        disabled={trabajando}
                        onClick={() => decidir(inscripcion.id, 'aprobada')}
                      >
                        <Check size={15} /> {trabajando ? 'Guardando...' : 'Aprobar'}
                      </button>
                    )}
                    {inscripcion.estado !== 'rechazada' && (
                      <button
                        className="boton-suave"
                        disabled={trabajando}
                        onClick={() => setRechazando(inscripcion.id)}
                      >
                        <X size={15} /> Rechazar
                      </button>
                    )}
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
