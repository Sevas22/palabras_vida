'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Users } from 'lucide-react'
import {
  ETIQUETA_COHORTE,
  formatearPesos,
  type Cohorte,
  type EstadoCohorte,
} from '@/lib/inscripciones'

const ESTADOS: EstadoCohorte[] = ['borrador', 'inscripciones', 'en_curso', 'cerrada']

/** Lo que el administrador puede cambiar de una promoción. */
type Borrador = {
  nombre: string
  estado: EstadoCohorte
  precio: string
  cupo: string
  inicio: string
  fin: string
  datosPago: string
}

function aBorrador(cohorte: Cohorte): Borrador {
  return {
    nombre: cohorte.nombre,
    estado: cohorte.estado,
    precio: cohorte.precio_cop?.toString() ?? '',
    cupo: cohorte.cupo?.toString() ?? '',
    inicio: cohorte.fecha_inicio ?? '',
    fin: cohorte.fecha_fin ?? '',
    datosPago: cohorte.datos_pago,
  }
}

export default function GestorCohortes({ items }: { items: Cohorte[] }) {
  const router = useRouter()
  const [editando, setEditando] = useState<string | null>(null)
  const [borrador, setBorrador] = useState<Borrador | null>(null)
  const [ocupado, setOcupado] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const abrir = (cohorte: Cohorte) => {
    setEditando(cohorte.id)
    setBorrador(aBorrador(cohorte))
    setError(null)
  }

  const guardar = async (id: string) => {
    if (!borrador) return
    setOcupado(id)
    setError(null)

    try {
      const respuesta = await fetch(`/api/admin/cohorte/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre: borrador.nombre.trim() || undefined,
          estado: borrador.estado,
          // Vacío significa "sin precio" / "sin cupo", no "déjalo igual":
          // por eso va null explícito y no undefined.
          precioCop: borrador.precio.trim() ? Number(borrador.precio.replace(/[^\d]/g, '')) : null,
          cupo: borrador.cupo.trim() ? Number(borrador.cupo.replace(/[^\d]/g, '')) : null,
          fechaInicio: borrador.inicio || null,
          fechaFin: borrador.fin || null,
          datosPago: borrador.datosPago,
        }),
      })

      if (!respuesta.ok) {
        const datos = await respuesta.json().catch(() => ({}))
        setError(datos.error ?? 'No se pudo guardar.')
        setOcupado(null)
        return
      }

      setEditando(null)
      setBorrador(null)
      router.refresh()
    } catch {
      setError('No hay conexión con el servidor.')
    } finally {
      setOcupado(null)
    }
  }

  return (
    <div className="cohortes">
      {error && <p className="form-error">{error}</p>}

      <p className="admin-ayuda">
        Una promoción es un grupo que empieza en una fecha. Las cuatro escuelas se pueden elegir
        siempre, así que el estado no abre ni cierra la puerta: decide{' '}
        <strong>a cuál de las promociones de esa escuela entra</strong> la gente que se inscriba
        hoy. Manda la que esté en <strong>inscripciones abiertas</strong>; si no hay, la que esté{' '}
        <strong>en curso</strong>; y si tampoco, el borrador más reciente. Lo que sí hace falta
        son los datos para consignar que escribas aquí: sin ellos el alumno no sabe a dónde pagar.
      </p>

      {items.map((cohorte) => {
        const abierta = editando === cohorte.id
        const trabajando = ocupado === cohorte.id

        return (
          <article
            key={cohorte.id}
            className="cohorte"
            style={{ '--escuela': cohorte.escuela_color } as React.CSSProperties}
          >
            <div className="cohorte-cabeza">
              <div>
                <h3>
                  <span className="cohorte-punto" />
                  {cohorte.escuela_nombre}
                </h3>
                <p className="cohorte-meta">
                  {cohorte.nombre}
                  {cohorte.precio_cop != null && ` · ${formatearPesos(cohorte.precio_cop)}`}
                  {cohorte.cupo != null && ` · cupo ${cohorte.cupo}`}
                </p>
              </div>
              <div className="cohorte-cabeza-fin">
                <span className="chip-inscritos">
                  <Users size={13} /> {cohorte.inscritos ?? 0}
                </span>
                <span className={`chip es-${cohorte.estado}`}>{ETIQUETA_COHORTE[cohorte.estado]}</span>
              </div>
            </div>

            {abierta && borrador ? (
              <div className="cohorte-form">
                <label>
                  Nombre de la promoción
                  <input
                    value={borrador.nombre}
                    disabled={trabajando}
                    onChange={(e) => setBorrador({ ...borrador, nombre: e.target.value })}
                  />
                </label>

                <div className="cohorte-fila">
                  <label>
                    Estado
                    <select
                      value={borrador.estado}
                      disabled={trabajando}
                      onChange={(e) =>
                        setBorrador({ ...borrador, estado: e.target.value as EstadoCohorte })
                      }
                    >
                      {ESTADOS.map((estado) => (
                        <option key={estado} value={estado}>
                          {ETIQUETA_COHORTE[estado]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Precio en pesos
                    <input
                      inputMode="numeric"
                      value={borrador.precio}
                      disabled={trabajando}
                      placeholder="Vacío = gratis"
                      onChange={(e) => setBorrador({ ...borrador, precio: e.target.value })}
                    />
                  </label>
                  <label>
                    Cupo
                    <input
                      inputMode="numeric"
                      value={borrador.cupo}
                      disabled={trabajando}
                      placeholder="Vacío = sin límite"
                      onChange={(e) => setBorrador({ ...borrador, cupo: e.target.value })}
                    />
                  </label>
                </div>

                <div className="cohorte-fila">
                  <label>
                    Empieza
                    <input
                      type="date"
                      value={borrador.inicio}
                      disabled={trabajando}
                      onChange={(e) => setBorrador({ ...borrador, inicio: e.target.value })}
                    />
                  </label>
                  <label>
                    Termina
                    <input
                      type="date"
                      value={borrador.fin}
                      disabled={trabajando}
                      onChange={(e) => setBorrador({ ...borrador, fin: e.target.value })}
                    />
                  </label>
                </div>

                <label>
                  Dónde consignar
                  <textarea
                    rows={4}
                    value={borrador.datosPago}
                    disabled={trabajando}
                    placeholder={'Nequi 300 000 0000 a nombre de...\nBancolombia ahorros 000-000000-00'}
                    onChange={(e) => setBorrador({ ...borrador, datosPago: e.target.value })}
                  />
                </label>

                <div className="cohorte-acciones">
                  <button
                    className="boton-primario"
                    disabled={trabajando}
                    onClick={() => guardar(cohorte.id)}
                  >
                    {trabajando ? 'Guardando...' : 'Guardar'}
                  </button>
                  <button
                    className="boton-suave"
                    disabled={trabajando}
                    onClick={() => {
                      setEditando(null)
                      setBorrador(null)
                    }}
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            ) : (
              <div className="cohorte-acciones">
                <button className="boton-suave" onClick={() => abrir(cohorte)}>
                  Editar
                </button>
                {!cohorte.datos_pago && cohorte.estado === 'inscripciones' && (
                  <span className="cohorte-alerta">
                    Falta decir dónde consignar: la gente no sabrá a dónde pagar.
                  </span>
                )}
              </div>
            )}
          </article>
        )
      })}
    </div>
  )
}
