'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ChevronRight, Search } from 'lucide-react'
import type { ResumenEstudiante } from '@/lib/queries'

type Filtro = 'todos' | 'revisar' | 'activos' | 'sin-escuela'

const FILTROS: { clave: Filtro; titulo: string }[] = [
  { clave: 'todos', titulo: 'Todos' },
  { clave: 'revisar', titulo: 'Por revisar' },
  { clave: 'activos', titulo: 'Estudiando' },
  { clave: 'sin-escuela', titulo: 'Sin inscribirse' },
]

function hace(iso: string | null) {
  if (!iso) return 'Nunca'
  const dias = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)
  if (dias <= 0) return 'Hoy'
  if (dias === 1) return 'Ayer'
  if (dias < 30) return `Hace ${dias} días`
  return new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }).format(
    new Date(iso),
  )
}

/**
 * La lista de alumnos con búsqueda y filtros.
 *
 * Los datos ya vienen del servidor: filtrar aquí es instantáneo y no expone
 * nada que el administrador no tuviera ya en pantalla.
 */
export default function ListaEstudiantes({ items }: { items: ResumenEstudiante[] }) {
  const [texto, setTexto] = useState('')
  const [filtro, setFiltro] = useState<Filtro>(() =>
    items.some((e) => e.porRevisar > 0) ? 'revisar' : 'todos',
  )

  const visibles = useMemo(() => {
    const busca = texto.trim().toLowerCase()
    return items.filter((e) => {
      if (filtro === 'revisar' && e.porRevisar === 0) return false
      if (filtro === 'activos' && !e.escuelas.some((s) => s.estado === 'aprobada')) return false
      if (filtro === 'sin-escuela' && e.escuelas.length > 0) return false
      if (!busca) return true
      return [e.nombre, e.email, e.telefono ?? ''].some((v) => v.toLowerCase().includes(busca))
    })
  }, [items, texto, filtro])

  const cuenta = (clave: Filtro) =>
    clave === 'todos'
      ? items.length
      : clave === 'revisar'
        ? items.filter((e) => e.porRevisar > 0).length
        : clave === 'activos'
          ? items.filter((e) => e.escuelas.some((s) => s.estado === 'aprobada')).length
          : items.filter((e) => e.escuelas.length === 0).length

  return (
    <section className="est-lista">
      <div className="est-barra">
        <label className="est-buscar">
          <Search size={15} />
          <input
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Buscar por nombre, correo o teléfono"
          />
        </label>
        <div className="est-filtros">
          {FILTROS.map(({ clave, titulo }) => (
            <button
              key={clave}
              className={filtro === clave ? 'activo' : ''}
              onClick={() => setFiltro(clave)}
            >
              {titulo} <span>{cuenta(clave)}</span>
            </button>
          ))}
        </div>
      </div>

      {visibles.length === 0 ? (
        <p className="admin-vacio">
          {items.length === 0 ? 'Todavía no se ha registrado nadie.' : 'Nadie coincide con ese filtro.'}
        </p>
      ) : (
        <div className="est-tabla" role="table">
          <div className="est-fila es-cabeza" role="row">
            <span>Estudiante</span>
            <span>Escuela</span>
            <span>Va en</span>
            <span>Clases</span>
            <span>Último acceso</span>
            <span />
          </div>
          {visibles.map((e) => (
            <Link key={e.id} href={`/admin/estudiantes/${e.id}`} className="est-fila" role="row">
              <span className="est-persona">
                <span className="est-avatar">
                  {e.nombre
                    .split(' ')
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((p) => p[0]?.toUpperCase())
                    .join('')}
                </span>
                <span>
                  <strong>{e.nombre}</strong>
                  <small>{e.email}</small>
                </span>
              </span>
              <span className="est-escuelas">
                {e.escuelas.length === 0 ? (
                  <small className="est-tenue">Sin inscribirse</small>
                ) : (
                  e.escuelas.map((s) => (
                    <span
                      key={s.nombre}
                      className={`est-escuela es-${s.estado}`}
                      style={{ '--escuela': s.color } as React.CSSProperties}
                    >
                      {s.nombre}
                    </span>
                  ))
                )}
              </span>
              <span>{e.moduloActual ? `Módulo ${e.moduloActual.numero}` : '—'}</span>
              <span>{e.clasesHechas}</span>
              <span className="est-tenue">{hace(e.ultimo_acceso)}</span>
              <span className="est-ir">
                {e.porRevisar > 0 && <span className="pestana-aviso">{e.porRevisar} por revisar</span>}
                <ChevronRight size={16} />
              </span>
            </Link>
          ))}
        </div>
      )}
    </section>
  )
}
