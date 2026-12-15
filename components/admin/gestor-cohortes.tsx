'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Banknote, Pencil, TriangleAlert } from 'lucide-react'
import Marca from '@/components/marca'
import {
  ETIQUETA_COHORTE,
  formatearFechaSuelta,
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

      <details className="promo-ayuda">
        <summary>¿A qué promoción entra quien se inscribe hoy?</summary>
        <p>
          A la que tenga <strong>inscripciones abiertas</strong>. Si no hay, a la que esté{' '}
          <strong>en curso</strong>, y si tampoco, al borrador más reciente. Las cuatro escuelas se
          pueden elegir siempre, salvo que cierres su promoción.
        </p>
      </details>

      <div className="promos">
      {items.map((cohorte) => {
        const abierta = editando === cohorte.id
        const trabajando = ocupado === cohorte.id
        const sinPago = !cohorte.datos_pago.trim() && cohorte.estado !== 'cerrada'
        const inicio = formatearFechaSuelta(cohorte.fecha_inicio)
        const fin = formatearFechaSuelta(cohorte.fecha_fin)

        return (
          <article
            key={cohorte.id}
            className={`promo es-${cohorte.estado}${abierta ? ' es-editando' : ''}`}
            style={{ '--escuela': cohorte.escuela_color } as React.CSSProperties}
          >
            <header className="promo-cartel">
              <Marca forma="trazo-b" color="#161616" className="promo-trazo" />
              <Marca forma="salpicadura-a" color="#161616" className="promo-gotas" />
              <span className="promo-estado">{ETIQUETA_COHORTE[cohorte.estado]}</span>
              <h3>{cohorte.escuela_nombre}</h3>
            </header>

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
              <div className="promo-cuerpo">
                <p className="promo-nombre">{cohorte.nombre}</p>

                <dl className="promo-cifras">
                  <div>
                    <dt>Matrícula</dt>
                    <dd className={cohorte.precio_cop == null ? 'es-vacio' : ''}>
                      {formatearPesos(cohorte.precio_cop) ?? 'Sin precio'}
                    </dd>
                  </div>
                  <div>
                    <dt>Estudiantes</dt>
                    <dd>
                      {cohorte.inscritos ?? 0}
                      {cohorte.cupo != null && <small> de {cohorte.cupo}</small>}
                    </dd>
                  </div>
                </dl>

                <p className="promo-fechas">
                  {inicio ? `Empieza el ${inicio}` : 'Sin fecha de inicio'}
                  {fin && ` y termina el ${fin}`}
                </p>

                {sinPago ? (
                  <p className="promo-pago es-falta">
                    <TriangleAlert size={17} aria-hidden />
                    <span>
                      <strong>Faltan los datos para consignar</strong>
                      Quien se inscriba no sabrá a dónde pagar.
                    </span>
                  </p>
                ) : (
                  <p className="promo-pago">
                    <Banknote size={17} aria-hidden />
                    <span>
                      <strong>Dónde consignar</strong>
                      {cohorte.datos_pago.trim() || 'Sin datos'}
                    </span>
                  </p>
                )}

                <button
                  type="button"
                  className={`promo-boton${sinPago ? ' es-urgente' : ''}`}
                  aria-label={`${sinPago ? 'Completar datos de' : 'Editar'} ${cohorte.escuela_nombre}`}
                  onClick={() => abrir(cohorte)}
                >
                  <Pencil size={15} aria-hidden /> {sinPago ? 'Completar datos' : 'Editar promoción'}
                </button>
              </div>
            )}
          </article>
        )
      })}
      </div>
    </div>
  )
}
