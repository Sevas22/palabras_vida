'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Check, ExternalLink, MessageCircle, Search, X } from 'lucide-react'
import { formatearPesos, type EstadoInscripcion, type Inscripcion } from '@/lib/inscripciones'
import type { ModuloParaAbrir } from '@/lib/catalogo'
import { numeroWhatsapp } from '@/lib/telefono'
import ElegirApertura, {
  aperturaInicial,
  cuerpoDeApertura,
  faltaElegir,
  textoAprobar,
  type Apertura,
} from './elegir-apertura'

const POR_TANDA = 18

/** Para buscar "maria" y encontrar "María". */
const sinTildes = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

const soloDigitos = (v: string) => v.replace(/\D/g, '')

function fechaCorta(iso: string) {
  return new Intl.DateTimeFormat('es-CO', {
    day: 'numeric',
    month: 'long',
    timeZone: 'America/Bogota',
  }).format(new Date(iso))
}

function iniciales(nombre: string) {
  const partes = nombre.trim().split(/\s+/).filter(Boolean)
  return ((partes[0]?.[0] ?? '?') + (partes[1]?.[0] ?? '')).toUpperCase()
}

/** En una línea, qué se sabe del pago antes de abrir la solicitud. */
function resumenDePago(i: Inscripcion) {
  if (i.via === 'codigo') return 'Entró con código de acceso'
  if (i.pagos?.some((p) => p.comprobante_path)) return 'Con comprobante'
  return i.nota_admin?.replace(/^Formulario:\s*/i, '') || 'Sin comprobante'
}

type Persona = { id: string; solicitudes: Inscripcion[] }

/**
 * Las matrículas que esperan decisión, una ficha por persona.
 *
 * Quien pidió tres escuelas aparece una sola vez, con las tres dentro. Cada
 * escuela se decide por separado, y solo se despliega la que se está
 * revisando: el resto queda en una línea.
 */
export default function BandejaInscripciones({
  items,
  modulos = [],
}: {
  items: Inscripcion[]
  /** Para elegir entre el módulo completo o clases sueltas al aprobar. */
  modulos?: ModuloParaAbrir[]
}) {
  const router = useRouter()
  const [escuela, setEscuela] = useState<string | null>(null)
  const [texto, setTexto] = useState('')
  const [limite, setLimite] = useState(POR_TANDA)
  const [abierta, setAbierta] = useState<string | null>(null)
  const [rechazando, setRechazando] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [aperturas, setAperturas] = useState<Record<string, Apertura>>({})
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  const escuelas = [...new Map(items.map((i) => [i.escuela_slug, i])).values()].sort((a, b) =>
    (a.escuela_nombre ?? '').localeCompare(b.escuela_nombre ?? ''),
  )
  // Si se aprobó la última de una escuela, su filtro desaparece con ella.
  const filtro = escuelas.some((e) => e.escuela_slug === escuela) ? escuela : null

  const porPersona = new Map<string, Persona>()
  for (const i of items) {
    const persona = porPersona.get(i.usuario_id) ?? { id: i.usuario_id, solicitudes: [] }
    persona.solicitudes.push(i)
    porPersona.set(i.usuario_id, persona)
  }

  const busca = sinTildes(texto.trim())
  const digitos = soloDigitos(texto)
  const encontradas = [...porPersona.values()].filter(({ solicitudes }) => {
    const [yo] = solicitudes
    if (filtro && !solicitudes.some((s) => s.escuela_slug === filtro)) return false
    if (!busca) return true
    return (
      [yo.usuario_nombre, yo.usuario_email].some((v) => sinTildes(v ?? '').includes(busca)) ||
      (digitos.length >= 3 && soloDigitos(yo.usuario_telefono ?? '').includes(digitos))
    )
  })
  const visibles = encontradas.slice(0, limite)

  const abrir = (id: string | null) => {
    setAbierta(id)
    setRechazando(false)
    setMotivo('')
    setError(null)
  }

  const decidir = async (
    solicitud: Inscripcion,
    estado: EstadoInscripcion,
    razon?: string,
    apertura?: Apertura,
  ) => {
    setOcupado(true)
    setError(null)
    setAviso(null)

    try {
      const respuesta = await fetch(`/api/admin/inscripcion/${solicitud.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ estado, motivo: razon, ...(apertura && cuerpoDeApertura(apertura)) }),
      })

      if (!respuesta.ok) {
        const datos = await respuesta.json().catch(() => ({}))
        setError(datos.error ?? 'No se pudo guardar el cambio.')
        return
      }

      abrir(null)
      setAviso(
        `${solicitud.usuario_nombre}: ${solicitud.escuela_nombre} ${estado === 'aprobada' ? 'aprobada' : 'rechazada'}.`,
      )
      router.refresh()
    } catch {
      setError('No hay conexión con el servidor.')
    } finally {
      setOcupado(false)
    }
  }

  return (
    <div className="revision">
      <div className="revision-barra">
        <label className="est-buscar">
          <Search size={16} aria-hidden />
          <input
            value={texto}
            onChange={(e) => {
              setTexto(e.target.value)
              setLimite(POR_TANDA)
            }}
            aria-label="Buscar por nombre, correo o celular"
            placeholder="Buscar por nombre, correo o celular"
          />
        </label>

        <div className="curso-escuelas" role="group" aria-label="Filtrar por escuela">
          <button
            type="button"
            aria-pressed={filtro === null}
            style={{ '--escuela': '#161616' } as React.CSSProperties}
            className="es-todas"
            onClick={() => setEscuela(null)}
          >
            Todas <span>{porPersona.size}</span>
          </button>
          {escuelas.map((e) => (
            <button
              key={e.escuela_slug}
              type="button"
              aria-pressed={filtro === e.escuela_slug}
              style={{ '--escuela': e.escuela_color } as React.CSSProperties}
              onClick={() => {
                setEscuela(e.escuela_slug ?? null)
                setLimite(POR_TANDA)
              }}
            >
              {e.escuela_nombre}{' '}
              <span>{items.filter((i) => i.escuela_slug === e.escuela_slug).length}</span>
            </button>
          ))}
        </div>
      </div>

      <p className="revision-aviso" role="status">
        {aviso && (
          <>
            <Check size={16} aria-hidden /> {aviso}
          </>
        )}
      </p>

      {visibles.length === 0 ? (
        <p className="fichas-vacio">Nadie coincide con esa búsqueda.</p>
      ) : (
        <div className="revision-fichas">
          {visibles.map(({ id, solicitudes }) => {
            const [yo] = solicitudes
            const nombre = yo.usuario_nombre || 'Sin nombre'
            const whatsapp = numeroWhatsapp(yo.usuario_telefono ?? '')
            const s = solicitudes.find((x) => x.id === abierta)
            const pago = s?.pagos?.[0]
            const suyos = modulos.filter((m) => m.escuela_slug === s?.escuela_slug)
            const apertura = (s && aperturas[s.id]) ?? aperturaInicial(suyos)

            return (
              <article
                key={id}
                className={`revision-ficha${s ? ' es-activa' : ''}`}
                style={{ '--escuela': s?.escuela_color } as React.CSSProperties}
              >
                <header>
                  <span className="revision-iniciales" aria-hidden>
                    {iniciales(nombre)}
                  </span>
                  <div className="revision-quien">
                    <h4>
                      <Link href={`/admin/estudiantes/${id}`}>{nombre}</Link>
                    </h4>
                    <p>
                      {yo.usuario_telefono || yo.usuario_email}
                    </p>
                  </div>
                  {whatsapp && (
                    <a
                      className="revision-whatsapp"
                      href={`https://wa.me/${whatsapp}`}
                      target="_blank"
                      rel="noreferrer"
                      title="Abrir su chat de WhatsApp"
                      aria-label={`Abrir el chat de WhatsApp de ${nombre}`}
                    >
                      <MessageCircle size={19} aria-hidden />
                    </a>
                  )}
                </header>

                <ul className={solicitudes.length === 3 ? 'son-tres' : ''}>
                  {solicitudes.map((x) => (
                    <li key={x.id} style={{ '--escuela': x.escuela_color } as React.CSSProperties}>
                      <button
                        type="button"
                        className="revision-escuela"
                        aria-expanded={abierta === x.id}
                        disabled={ocupado}
                        onClick={() => abrir(abierta === x.id ? null : x.id)}
                      >
                        <strong>{x.escuela_nombre}</strong>
                        <small>{resumenDePago(x)}</small>
                      </button>
                    </li>
                  ))}
                </ul>

                {s && (
                  <div className="revision-detalle">
                    <div className="revision-titulo">
                      <h5>{s.escuela_nombre}</h5>
                      <button type="button" disabled={ocupado} onClick={() => abrir(null)} aria-label="Cerrar">
                        <X size={18} aria-hidden />
                      </button>
                    </div>
                    <p className="revision-pago">
                      {s.via === 'codigo' ? (
                        'Entró con un código de acceso. No hay comprobante que revisar.'
                      ) : pago?.comprobante_path ? (
                        <>
                          <span>
                            {[
                              // Un comprobante para varias escuelas: el total va en el concepto.
                              pago.concepto.includes('un solo pago') && pago.concepto.replace(/^Matrícula, un/, 'Un'),
                              pago.monto_cop != null && formatearPesos(pago.monto_cop),
                              pago.metodo,
                              pago.referencia && `referencia ${pago.referencia}`,
                            ]
                              .filter(Boolean)
                              .join(', ') || 'No escribió los datos del pago.'}
                          </span>
                          <a href={`/api/admin/comprobante/${pago.id}`} target="_blank" rel="noreferrer">
                            Ver comprobante <ExternalLink size={14} aria-hidden />
                          </a>
                        </>
                      ) : (
                        'Busca su comprobante en WhatsApp antes de aprobar.'
                      )}
                    </p>

                    <p className="revision-meta">
                      Solicitó el {fechaCorta(s.created_at)}
                      {s.cupon &&
                        `, con el cupón ${s.cupon} (${s.descuento_pct === 100 ? 'gratis' : `${s.descuento_pct}% de descuento`})`}
                      {s.usuario_documento && `. Cédula ${s.usuario_documento}`}
                    </p>

                    {error && (
                      <p className="form-error" role="alert">
                        {error}
                      </p>
                    )}

                    {rechazando ? (
                      <>
                        <label className="revision-motivo">
                          ¿Por qué se rechaza? La persona verá este mensaje.
                          <textarea
                            value={motivo}
                            rows={3}
                            autoFocus
                            disabled={ocupado}
                            onChange={(e) => setMotivo(e.target.value)}
                            placeholder="La imagen no deja ver el valor. Vuelve a subirla, por favor."
                          />
                        </label>
                        <div className="revision-acciones">
                          <button
                            type="button"
                            className="promo-boton es-peligro"
                            disabled={ocupado || !motivo.trim()}
                            onClick={() => decidir(s, 'rechazada', motivo)}
                          >
                            {ocupado ? 'Guardando...' : 'Confirmar rechazo'}
                          </button>
                          <button
                            type="button"
                            className="promo-boton"
                            disabled={ocupado}
                            onClick={() => {
                              setRechazando(false)
                              setMotivo('')
                            }}
                          >
                            Cancelar
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <ElegirApertura
                          modulos={suyos}
                          valor={apertura}
                          ocupado={ocupado}
                          onCambiar={(a) => setAperturas((v) => ({ ...v, [s.id]: a }))}
                        />
                        <div className="revision-acciones">
                          <button
                            type="button"
                            className="promo-boton es-urgente"
                            disabled={ocupado || faltaElegir(apertura)}
                            onClick={() => decidir(s, 'aprobada', undefined, apertura)}
                          >
                            <Check size={16} aria-hidden />
                            {ocupado ? 'Guardando...' : textoAprobar(apertura, suyos)}
                          </button>
                          <button
                            type="button"
                            className="promo-boton"
                            disabled={ocupado}
                            onClick={() => setRechazando(true)}
                          >
                            <X size={16} aria-hidden /> Rechazar
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}

      {encontradas.length > limite && (
        <button type="button" className="promo-boton revision-mas" onClick={() => setLimite(limite + POR_TANDA)}>
          Ver más personas ({encontradas.length - limite})
        </button>
      )}
    </div>
  )
}
