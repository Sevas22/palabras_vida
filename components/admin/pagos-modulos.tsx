'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, ExternalLink, Mail, X } from 'lucide-react'
import { formatearPesos } from '@/lib/inscripciones'
import type { PagoDeModulo } from '@/lib/queries'

/**
 * Los pagos de módulos sueltos, aparte de la bandeja de inscripciones.
 *
 * Aquí la pregunta no es si la persona entra a la escuela —ya entró— sino
 * si se le abre el módulo que pagó. Mezclarlo con las inscripciones haría
 * que el administrador tuviera que leer cada tarjeta para saber qué está
 * decidiendo.
 */
export default function PagosModulos({ items }: { items: PagoDeModulo[] }) {
  const router = useRouter()
  const [rechazando, setRechazando] = useState<string | null>(null)
  const [nota, setNota] = useState('')
  const [ocupado, setOcupado] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  if (items.length === 0) return null

  const decidir = async (id: string, estado: 'aprobado' | 'rechazado', razon?: string) => {
    setOcupado(id)
    setError(null)

    try {
      const respuesta = await fetch(`/api/admin/pago/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ estado, nota: razon }),
      })

      if (!respuesta.ok) {
        const datos = await respuesta.json().catch(() => ({}))
        setError(datos.error ?? 'No se pudo guardar el cambio.')
        return
      }

      setRechazando(null)
      setNota('')
      router.refresh()
    } catch {
      setError('No hay conexión con el servidor.')
    } finally {
      setOcupado(null)
    }
  }

  return (
    <section className="pagos-modulos">
      <h2 className="admin-subtitulo">
        Pagos de módulos <span className="pestana-aviso">{items.length}</span>
      </h2>
      <p className="admin-ayuda">
        Alumnos que terminaron un módulo y enviaron su pago. Mientras lo revisas ven «Estamos
        comprobando tu pago»; al aprobarlo se les abre el módulo siguiente.
      </p>

      {error && <p className="form-error">{error}</p>}

      <div className="bandeja-lista">
        {items.map((pago) => {
          const trabajando = ocupado === pago.id

          return (
            <article
              key={pago.id}
              className="solicitud"
              style={{ '--escuela': pago.escuela_color } as React.CSSProperties}
            >
              <div className="solicitud-cabeza">
                <div>
                  <h3>
                    <a href={`/admin/estudiantes/${pago.usuario_id}`}>{pago.usuario_nombre}</a>
                  </h3>
                  <p className="solicitud-escuela">
                    <span className="solicitud-punto" />
                    {pago.escuela_nombre} · Módulo {pago.modulo_numero}
                    {pago.modulo_nombre !== `Módulo ${pago.modulo_numero}` &&
                      `: ${pago.modulo_nombre}`}
                  </p>
                </div>
                <span className="chip es-pendiente">Por revisar</span>
              </div>

              <div className="solicitud-pago">
                <div className="solicitud-pago-datos">
                  <strong>{formatearPesos(pago.monto_cop ?? pago.modulo_precio)}</strong>
                  {pago.metodo && <span>{pago.metodo}</span>}
                  {pago.referencia && <span>Ref. {pago.referencia}</span>}
                  <span className="solicitud-sin-datos">
                    <Mail size={12} /> {pago.usuario_email}
                  </span>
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

              {rechazando === pago.id ? (
                <div className="solicitud-rechazo">
                  <label>
                    ¿Por qué se rechaza?
                    <textarea
                      rows={2}
                      value={nota}
                      autoFocus
                      disabled={trabajando}
                      onChange={(e) => setNota(e.target.value)}
                      placeholder="El valor no coincide con el del módulo."
                    />
                  </label>
                  <div className="solicitud-acciones">
                    <button
                      className="boton-peligro"
                      disabled={trabajando || !nota.trim()}
                      onClick={() => decidir(pago.id, 'rechazado', nota)}
                    >
                      {trabajando ? 'Guardando...' : 'Confirmar rechazo'}
                    </button>
                    <button
                      className="boton-suave"
                      disabled={trabajando}
                      onClick={() => {
                        setRechazando(null)
                        setNota('')
                      }}
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              ) : (
                <div className="solicitud-acciones">
                  <button
                    className="boton-primario"
                    disabled={trabajando}
                    onClick={() => decidir(pago.id, 'aprobado')}
                  >
                    <Check size={15} /> {trabajando ? 'Abriendo...' : 'Aprobar y abrir el siguiente'}
                  </button>
                  <button
                    className="boton-suave"
                    disabled={trabajando}
                    onClick={() => setRechazando(pago.id)}
                  >
                    <X size={15} /> Rechazar
                  </button>
                </div>
              )}
            </article>
          )
        })}
      </div>
    </section>
  )
}
