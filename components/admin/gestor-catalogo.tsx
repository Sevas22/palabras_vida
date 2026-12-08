'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ChevronDown, ChevronRight, Eye, EyeOff, Users } from 'lucide-react'
import { formatearPesos } from '@/lib/inscripciones'
import type { Modulo } from '@/lib/catalogo'

type Props = { modulos: Modulo[] }

type Borrador = { nombre: string; descripcion: string; precio: string }

/**
 * El árbol del curso: 10 módulos por escuela, 6 clases por módulo.
 *
 * Todo llega de una sola vez desde el servidor —son 40 módulos y 240
 * clases, nada para una consulta— y aquí solo se decide qué está abierto.
 * Pedir las clases al desplegar cada módulo serían 40 viajes para recorrer
 * un árbol que ya cabía entero.
 */
export default function GestorCatalogo({ modulos }: Props) {
  const router = useRouter()

  const escuelas = [...new Map(modulos.map((m) => [m.escuela_id, m])).values()]
  const [escuelaId, setEscuelaId] = useState(escuelas[0]?.escuela_id ?? '')
  const [abierto, setAbierto] = useState<string | null>(null)
  const [editando, setEditando] = useState<string | null>(null)
  const [borrador, setBorrador] = useState<Borrador | null>(null)
  const [ocupado, setOcupado] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const suyos = modulos.filter((m) => m.escuela_id === escuelaId)

  const guardar = async (id: string, cambios: Record<string, unknown>) => {
    setOcupado(id)
    setError(null)

    try {
      const respuesta = await fetch(`/api/admin/modulo/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cambios),
      })

      if (!respuesta.ok) {
        const datos = await respuesta.json().catch(() => ({}))
        setError(datos.error ?? 'No se pudo guardar.')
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

  const publicarClase = async (id: string, publicada: boolean) => {
    setOcupado(id)
    setError(null)

    try {
      const respuesta = await fetch(`/api/admin/clase/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ publicada }),
      })
      if (!respuesta.ok) {
        const datos = await respuesta.json().catch(() => ({}))
        setError(datos.error ?? 'No se pudo guardar.')
        return
      }
      router.refresh()
    } catch {
      setError('No hay conexión con el servidor.')
    } finally {
      setOcupado(null)
    }
  }

  if (escuelas.length === 0) {
    return <p className="admin-vacio">No hay escuelas todavía.</p>
  }

  return (
    <div className="catalogo escuela-panel">
      <div className="admin-pestanas" role="tablist">
        {escuelas.map((escuela) => (
          <button
            key={escuela.escuela_id}
            role="tab"
            aria-selected={escuelaId === escuela.escuela_id}
            className={escuelaId === escuela.escuela_id ? 'active' : ''}
            onClick={() => {
              setEscuelaId(escuela.escuela_id)
              setAbierto(null)
            }}
          >
            {escuela.escuela_nombre}
          </button>
        ))}
      </div>

      <p className="admin-ayuda">
        Diez módulos de seis clases. Publicar no se lo da a nadie: solo deja que el módulo pueda
        abrirse. Una clase <strong>publicada</strong> la ve quien tenga ese módulo abierto, cuando
        le llegue su semana. Mientras algo esté sin publicar, el alumno no sabe ni que existe:
        puedes abrírselo igual, pero no le aparecerá hasta que lo publiques.
      </p>

      {error && <p className="form-error">{error}</p>}

      <div className="modulos-lista">
        {suyos.map((modulo) => {
          const desplegado = abierto === modulo.id
          const enEdicion = editando === modulo.id
          const trabajando = ocupado === modulo.id
          const clases = modulo.clases ?? []
          const publicadas = clases.filter((c) => c.publicada).length

          return (
            <article
              key={modulo.id}
              className={`modulo${modulo.publicado ? ' es-publicado' : ''}`}
              style={{ '--escuela': modulo.escuela_color } as React.CSSProperties}
            >
              <header className="modulo-cabeza">
                <button
                  className="modulo-desplegar"
                  onClick={() => setAbierto(desplegado ? null : modulo.id)}
                  aria-expanded={desplegado}
                >
                  {desplegado ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                  <span className="modulo-numero">{String(modulo.numero).padStart(2, '0')}</span>
                  <span className="modulo-nombre">
                    <strong>{modulo.nombre}</strong>
                    <small>
                      {publicadas} de {clases.length} clases publicadas ·{' '}
                      {formatearPesos(modulo.precio_cop)}
                    </small>
                  </span>
                </button>

                <div className="modulo-acciones">
                  {Number(modulo.alumnos_n ?? 0) > 0 && (
                    <span className="chip-inscritos">
                      <Users size={13} /> {String(modulo.alumnos_n)}
                    </span>
                  )}
                  <button
                    className={modulo.publicado ? 'boton-suave' : 'boton-primario'}
                    disabled={trabajando}
                    onClick={() => guardar(modulo.id, { publicado: !modulo.publicado })}
                  >
                    {modulo.publicado ? <EyeOff size={14} /> : <Eye size={14} />}
                    {modulo.publicado ? 'Ocultar' : 'Publicar'}
                  </button>
                  <button
                    className="boton-suave"
                    onClick={() => {
                      setEditando(enEdicion ? null : modulo.id)
                      setAbierto(modulo.id)
                      setBorrador({
                        nombre: modulo.nombre,
                        descripcion: modulo.descripcion,
                        precio: String(modulo.precio_cop),
                      })
                    }}
                  >
                    Editar
                  </button>
                </div>
              </header>

              {enEdicion && borrador && (
                <div className="modulo-form">
                  <label>
                    Nombre del módulo
                    <input
                      value={borrador.nombre}
                      disabled={trabajando}
                      onChange={(e) => setBorrador({ ...borrador, nombre: e.target.value })}
                    />
                  </label>
                  <label>
                    De qué trata
                    <textarea
                      rows={2}
                      value={borrador.descripcion}
                      disabled={trabajando}
                      onChange={(e) => setBorrador({ ...borrador, descripcion: e.target.value })}
                    />
                  </label>
                  <label>
                    Precio en pesos
                    <input
                      inputMode="numeric"
                      value={borrador.precio}
                      disabled={trabajando}
                      onChange={(e) => setBorrador({ ...borrador, precio: e.target.value })}
                    />
                  </label>
                  <div className="cohorte-acciones">
                    <button
                      className="boton-primario"
                      disabled={trabajando}
                      onClick={() =>
                        guardar(modulo.id, {
                          nombre: borrador.nombre,
                          descripcion: borrador.descripcion,
                          precioCop: Number(borrador.precio.replace(/[^\d]/g, '')) || 0,
                        })
                      }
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
              )}

              {desplegado && (
                <ol className="clases-lista">
                  {clases.map((clase) => (
                    <li key={clase.id} className={clase.publicada ? 'es-publicada' : ''}>
                      <span className="clase-numero">{clase.numero}</span>
                      <Link href={`/admin/catalogo/${clase.id}`} className="clase-nombre">
                        <strong>{clase.titulo}</strong>
                        <small>
                          Semana {clase.semana}
                          {clase.abre_en && ` · fija el ${clase.abre_en}`} ·{' '}
                          {clase.materiales_n ?? 0} material
                          {(clase.materiales_n ?? 0) === 1 ? '' : 'es'}
                        </small>
                      </Link>
                      <button
                        className="boton-icono"
                        title={clase.publicada ? 'Ocultar la clase' : 'Publicar la clase'}
                        disabled={ocupado === clase.id}
                        onClick={() => publicarClase(clase.id, !clase.publicada)}
                      >
                        {clase.publicada ? <Eye size={15} /> : <EyeOff size={15} />}
                      </button>
                    </li>
                  ))}
                </ol>
              )}
            </article>
          )
        })}
      </div>
    </div>
  )
}
