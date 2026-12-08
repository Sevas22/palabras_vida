'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Gift, IdCard, Mail, Phone, Search, X } from 'lucide-react'
import { ETIQUETA_INSCRIPCION } from '@/lib/inscripciones'
import type { ModuloElegible, Persona } from '@/lib/queries'

/**
 * Todas las personas que han creado su cuenta, estén inscritas o no.
 *
 * La bandeja de solicitudes solo enseña a quien ya subió un comprobante, así
 * que sin esta lista alguien podía registrarse y quedar invisible para el
 * administrador. Aquí aparece desde el momento en que crea la cuenta.
 */

/** La comunidad es de Bogotá; Vercel corre en UTC y movería las fechas. */
const ZONA = 'America/Bogota'

function fecha(iso: string | null) {
  if (!iso) return null
  return new Intl.DateTimeFormat('es-CO', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: ZONA,
  }).format(new Date(iso))
}

/** Dónde está cada persona, en una sola frase. */
function situacion(persona: Persona) {
  const n = persona.modulos.length
  if (n > 0) return `${n} módulo${n === 1 ? '' : 's'} abierto${n === 1 ? '' : 's'}`
  if (persona.escuelas.some((e) => e.estado === 'aprobada')) return 'Inscrita, sin módulos todavía'
  if (persona.escuelas.some((e) => e.estado === 'pendiente')) return 'Esperando revisión'
  if (persona.escuelas.length > 0) return 'Sin inscripción activa'
  return 'Solo creó la cuenta'
}

type Props = { items: Persona[]; modulos: ModuloElegible[] }

export default function ListaPersonas({ items, modulos }: Props) {
  const router = useRouter()

  const [busqueda, setBusqueda] = useState('')
  const [abriendo, setAbriendo] = useState<string | null>(null)
  const [elegido, setElegido] = useState('')
  const [nota, setNota] = useState('')
  const [ocupado, setOcupado] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  const visibles = useMemo(() => {
    const texto = busqueda.trim().toLowerCase()
    if (!texto) return items

    return items.filter((persona) =>
      [persona.nombre, persona.email, persona.documento ?? '', persona.telefono ?? '']
        .join(' ')
        .toLowerCase()
        .includes(texto),
    )
  }, [items, busqueda])

  /** El selector va agrupado por escuela: 40 módulos seguidos no se leen. */
  const porEscuela = useMemo(() => {
    const grupos = new Map<string, ModuloElegible[]>()
    for (const modulo of modulos) {
      grupos.set(modulo.escuela_nombre, [...(grupos.get(modulo.escuela_nombre) ?? []), modulo])
    }
    return [...grupos.entries()]
  }, [modulos])

  const sinInscripcion = items.filter((p) => p.escuelas.length === 0).length

  const pedir = async (metodo: 'POST' | 'DELETE', cuerpo: Record<string, unknown>, clave: string) => {
    setOcupado(clave)
    setError(null)
    setAviso(null)

    try {
      const respuesta = await fetch('/api/admin/acceso', {
        method: metodo,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cuerpo),
      })
      const datos = await respuesta.json().catch(() => ({}))

      if (!respuesta.ok) {
        setError(datos.error ?? 'No se pudo guardar el cambio.')
        return
      }

      if (datos.aviso) setAviso(datos.aviso)
      setAbriendo(null)
      setElegido('')
      setNota('')
      router.refresh()
    } catch {
      setError('No hay conexión con el servidor.')
    } finally {
      setOcupado(null)
    }
  }

  return (
    <section className="personas">
      <h2 className="admin-subtitulo">
        Personas registradas <span className="pestana-aviso">{items.length}</span>
      </h2>
      <p className="admin-ayuda">
        Todo el que crea su cuenta aparece aquí, aunque todavía no haya elegido escuela ni subido
        comprobante.
        {sinInscripcion > 0 && (
          <>
            {' '}
            Ahora mismo hay <strong>{sinInscripcion}</strong> que se quedaron en ese punto.
          </>
        )}{' '}
        Abrir un módulo a mano también mete a la persona en esa escuela.
      </p>

      {error && <p className="form-error">{error}</p>}
      {aviso && <p className="form-aviso">{aviso}</p>}

      {items.length > 8 && (
        <div className="search-box personas-buscar">
          <Search size={15} />
          <input
            value={busqueda}
            placeholder="Buscar por nombre, correo o cédula"
            onChange={(evento) => setBusqueda(evento.target.value)}
          />
        </div>
      )}

      {items.length === 0 ? (
        <p className="admin-vacio">
          Todavía no se ha registrado nadie. En cuanto alguien cree su cuenta en{' '}
          <code>/forma/registro</code>, aparecerá en esta lista.
        </p>
      ) : visibles.length === 0 ? (
        <p className="admin-vacio">Nadie coincide con «{busqueda}».</p>
      ) : (
        <div className="personas-lista">
          {visibles.map((persona) => {
            const dando = abriendo === persona.id
            const trabajando = ocupado === persona.id

            return (
              <article key={persona.id} className="persona">
                <div className="persona-cabeza">
                  <div>
                    <h3>
                      {persona.nombre}
                      {persona.rol !== 'estudiante' && (
                        <span className="chip es-rol">{persona.rol}</span>
                      )}
                      {!persona.activo && <span className="chip es-rechazada">Desactivada</span>}
                    </h3>
                    <p className="persona-situacion">{situacion(persona)}</p>
                  </div>

                  <div className="persona-escuelas">
                    {persona.escuelas.map((escuela, indice) => (
                      <span
                        key={`${escuela.nombre}-${indice}`}
                        className={`chip es-${escuela.estado}`}
                        style={{ '--escuela': escuela.color } as React.CSSProperties}
                      >
                        <span className="solicitud-punto" />
                        {escuela.nombre} · {ETIQUETA_INSCRIPCION[escuela.estado]}
                      </span>
                    ))}
                    <button
                      className="boton-suave"
                      disabled={trabajando}
                      onClick={() => {
                        setAbriendo(dando ? null : persona.id)
                        setElegido('')
                        setNota('')
                        setError(null)
                      }}
                    >
                      <Gift size={14} /> {dando ? 'Cancelar' : 'Abrir un módulo'}
                    </button>
                  </div>
                </div>

                {persona.modulos.length > 0 && (
                  <ul className="persona-modulos">
                    {persona.modulos.map((modulo) => (
                      <li
                        key={modulo.modulo_id}
                        style={{ '--escuela': modulo.escuela_color } as React.CSSProperties}
                      >
                        <span className="solicitud-punto" />
                        {modulo.escuela_nombre} · Módulo {modulo.numero}
                        {modulo.nombre !== `Módulo ${modulo.numero}` && `: ${modulo.nombre}`}
                        {modulo.via === 'regalo' ? (
                          <button
                            className="boton-icono"
                            title="Quitar este acceso"
                            disabled={ocupado === modulo.modulo_id}
                            onClick={() =>
                              pedir(
                                'DELETE',
                                { usuarioId: persona.id, moduloId: modulo.modulo_id },
                                modulo.modulo_id,
                              )
                            }
                          >
                            <X size={13} />
                          </button>
                        ) : (
                          <small>{modulo.via}</small>
                        )}
                      </li>
                    ))}
                  </ul>
                )}

                {dando && (
                  <div className="persona-dar">
                    <label>
                      Qué módulo se le abre
                      <select
                        value={elegido}
                        disabled={trabajando}
                        onChange={(evento) => setElegido(evento.target.value)}
                      >
                        <option value="">Elige un módulo...</option>
                        {porEscuela.map(([escuela, suyos]) => (
                          <optgroup key={escuela} label={escuela}>
                            {suyos.map((modulo) => (
                              <option key={modulo.id} value={modulo.id}>
                                Módulo {modulo.numero}
                                {modulo.nombre !== `Módulo ${modulo.numero}` && `: ${modulo.nombre}`}
                                {!modulo.publicado && ' (sin publicar)'}
                              </option>
                            ))}
                          </optgroup>
                        ))}
                      </select>
                    </label>
                    <label>
                      Por qué (queda guardado)
                      <input
                        value={nota}
                        disabled={trabajando}
                        placeholder="Becada por el liderazgo"
                        onChange={(evento) => setNota(evento.target.value)}
                      />
                    </label>
                    <div className="cohorte-acciones">
                      <button
                        className="boton-primario"
                        disabled={trabajando || !elegido}
                        onClick={() =>
                          pedir(
                            'POST',
                            { usuarioId: persona.id, moduloId: elegido, nota },
                            persona.id,
                          )
                        }
                      >
                        {trabajando ? 'Abriendo...' : 'Abrir el módulo'}
                      </button>
                    </div>
                  </div>
                )}

                <div className="persona-datos">
                  <span>
                    <Mail size={12} /> {persona.email}
                  </span>
                  {persona.telefono && (
                    <span>
                      <Phone size={12} /> {persona.telefono}
                    </span>
                  )}
                  {persona.documento && (
                    <span>
                      <IdCard size={12} /> {persona.documento}
                    </span>
                  )}
                  <span className="persona-fecha">
                    Se registró el {fecha(persona.creada_en)}
                    {persona.ultimo_acceso
                      ? ` · última entrada el ${fecha(persona.ultimo_acceso)}`
                      : ' · no ha vuelto a entrar'}
                  </span>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
