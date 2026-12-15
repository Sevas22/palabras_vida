'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ChevronDown, ChevronUp, Eye, EyeOff, Pencil, Upload } from 'lucide-react'
import Marca from '@/components/marca'
import { formatearFechaSuelta, formatearPesos } from '@/lib/inscripciones'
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
      <div className="curso-escuelas" role="tablist" aria-label="Escuela">
        {escuelas.map((escuela) => (
          <button
            key={escuela.escuela_id}
            role="tab"
            aria-selected={escuelaId === escuela.escuela_id}
            style={{ '--escuela': escuela.escuela_color } as React.CSSProperties}
            onClick={() => {
              setEscuelaId(escuela.escuela_id)
              setAbierto(null)
              setEditando(null)
              setBorrador(null)
            }}
          >
            {escuela.escuela_nombre}
          </button>
        ))}
      </div>

      <details className="promo-ayuda">
        <summary>¿Qué ve el estudiante cuando publico?</summary>
        <p>
          Publicar no le abre el módulo a nadie: solo deja que se pueda ver. Una clase{' '}
          <strong>publicada</strong> la ve quien tenga ese módulo o esa clase abiertos. Lo que esté
          sin publicar no le aparece, aunque ya lo haya pagado.
        </p>
      </details>

      {error && <p className="form-error">{error}</p>}

      <div className="cursos">
        {suyos.map((modulo) => {
          const desplegado = abierto === modulo.id
          const enEdicion = editando === modulo.id
          const trabajando = ocupado === modulo.id
          const clases = modulo.clases ?? []
          const publicadas = clases.filter((c) => c.publicada).length
          const conMaterial = clases.filter((c) => (c.materiales_n ?? 0) > 0).length
          const sinNombre = modulo.nombre.trim() === `Módulo ${modulo.numero}`
          const alumnos = Number(modulo.alumnos_n ?? 0)

          return (
            <article
              key={modulo.id}
              className={`curso${modulo.publicado ? ' es-publicado' : ''}${desplegado ? ' es-abierto' : ''}`}
              style={{ '--escuela': modulo.escuela_color } as React.CSSProperties}
            >
              <header className="curso-cartel">
                <Marca
                  forma={modulo.numero % 2 ? 'trazo-b' : 'trazo-c'}
                  color={modulo.publicado ? '#161616' : 'var(--escuela)'}
                  className="curso-trazo"
                />
                <div className="curso-cartel-alto">
                  <span className="promo-estado">{modulo.publicado ? 'Publicado' : 'Sin publicar'}</span>
                  <span className="curso-numero">
                    <small>Módulo</small> {modulo.numero}
                  </span>
                </div>
                <h3 className={sinNombre ? 'es-vacio' : ''}>{sinNombre ? 'Sin nombre todavía' : modulo.nombre}</h3>
              </header>

              <div className="curso-cuerpo">
                <div className="curso-clases" role="group" aria-label={`Clases del módulo ${modulo.numero}`}>
                  {clases.map((clase) => {
                    const lleno = (clase.materiales_n ?? 0) > 0
                    const detalle = `Clase ${clase.numero}: ${clase.titulo}, ${lleno ? 'con contenido' : 'sin contenido'}`
                    return (
                      <Link
                        key={clase.id}
                        href={`/admin/catalogo/${clase.id}`}
                        className={lleno ? 'es-lleno' : ''}
                        title={detalle}
                        aria-label={detalle}
                      >
                        {clase.numero}
                      </Link>
                    )
                  })}
                </div>

                <dl className="curso-datos">
                  <div>
                    <dt>Con contenido</dt>
                    <dd>
                      {conMaterial} de {clases.length}
                    </dd>
                  </div>
                  <div>
                    <dt>Publicadas</dt>
                    <dd>
                      {publicadas} de {clases.length}
                    </dd>
                  </div>
                  <div>
                    <dt>Precio</dt>
                    <dd>{formatearPesos(modulo.precio_cop)}</dd>
                  </div>
                  <div>
                    <dt>Estudiantes</dt>
                    <dd>{alumnos}</dd>
                  </div>
                </dl>

                <div className="curso-acciones">
                  <button
                    type="button"
                    className="promo-boton es-urgente"
                    aria-expanded={desplegado}
                    onClick={() => setAbierto(desplegado ? null : modulo.id)}
                  >
                    {desplegado ? <ChevronUp size={16} aria-hidden /> : <ChevronDown size={16} aria-hidden />}
                    {desplegado ? 'Cerrar clases' : 'Ver clases'}
                  </button>
                  <button
                    type="button"
                    className="promo-boton"
                    disabled={trabajando}
                    onClick={() => guardar(modulo.id, { publicado: !modulo.publicado })}
                  >
                    {modulo.publicado ? <EyeOff size={15} aria-hidden /> : <Eye size={15} aria-hidden />}
                    {modulo.publicado ? 'Ocultar' : 'Publicar'}
                  </button>
                  <button
                    type="button"
                    className="promo-boton"
                    aria-expanded={enEdicion}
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
                    <Pencil size={15} aria-hidden /> Editar
                  </button>
                </div>
              </div>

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
                <ol className="curso-lista">
                  {clases.map((clase) => {
                    const n = clase.materiales_n ?? 0
                    return (
                      <li key={clase.id}>
                        <div className="curso-clase-alto">
                          <span className={`curso-clase-num${n > 0 ? ' es-lleno' : ''}`}>{clase.numero}</span>
                          <span className={`curso-clase-estado${clase.publicada ? ' es-publicada' : ''}`}>
                            {clase.publicada ? 'Publicada' : 'Sin publicar'}
                          </span>
                        </div>
                        <strong>{clase.titulo}</strong>
                        <small>
                          {n === 0 ? 'Sin contenido' : `${n} ${n === 1 ? 'material' : 'materiales'}`},{' '}
                          {clase.abre_en ? `se abre el ${formatearFechaSuelta(clase.abre_en)}` : `semana ${clase.semana}`}
                        </small>
                        <div className="curso-clase-acciones">
                          <Link href={`/admin/catalogo/${clase.id}`} className={`promo-boton${n === 0 ? ' es-urgente' : ''}`}>
                            {n === 0 ? <Upload size={15} aria-hidden /> : <Pencil size={15} aria-hidden />}
                            {n === 0 ? 'Cargar contenido' : 'Editar contenido'}
                          </Link>
                          <button
                            type="button"
                            className="promo-boton"
                            aria-label={`${clase.publicada ? 'Ocultar' : 'Publicar'} la clase ${clase.numero}`}
                            title={clase.publicada ? 'Ocultar la clase' : 'Publicar la clase'}
                            disabled={ocupado === clase.id}
                            onClick={() => publicarClase(clase.id, !clase.publicada)}
                          >
                            {clase.publicada ? <EyeOff size={16} aria-hidden /> : <Eye size={16} aria-hidden />}
                          </button>
                        </div>
                      </li>
                    )
                  })}
                </ol>
              )}
            </article>
          )
        })}
      </div>
    </div>
  )
}
