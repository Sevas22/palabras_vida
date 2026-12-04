'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff, FileAudio, FileVideo, Plus, Search, Trash2 } from 'lucide-react'
import type { ContentItem } from '@/lib/content'
import type { Seccion } from '@/lib/secciones'
import { contentMeta, formatDate } from '@/lib/format'
import UploadDialog from './upload-dialog'

type Filter = 'todos' | 'audio' | 'video'

export default function ContentManager({
  items,
  secciones,
}: {
  items: ContentItem[]
  secciones: Seccion[]
}) {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('todos')
  const [uploadOpen, setUploadOpen] = useState(false)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return items.filter((item) => {
      if (filter !== 'todos' && item.kind !== filter) return false
      if (!needle) return true
      return (
        item.title.toLowerCase().includes(needle) ||
        item.description.toLowerCase().includes(needle)
      )
    })
  }, [items, query, filter])

  const mutate = async (id: string, request: () => Promise<Response>) => {
    setPendingId(id)
    setError(null)
    try {
      const response = await request()
      if (!response.ok) {
        const data = await response.json().catch(() => ({}))
        throw new Error(data.error ?? 'La operación falló.')
      }
      router.refresh()
    } catch (caught) {
      setError((caught as Error).message)
    } finally {
      setPendingId(null)
    }
  }

  const toggleStatus = (item: ContentItem) =>
    mutate(item.id, () =>
      fetch(`/api/admin/content/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: item.status === 'published' ? 'draft' : 'published' }),
      }),
    )

  /**
   * Cambia el programa al que pertenece una pieza.
   *
   * Va aquí, en la fila, y no dentro de un formulario de edición porque lo
   * normal es tener que recolocar varias de una sentada: todo el contenido
   * anterior a las subpáginas quedó sin asignar.
   */
  const cambiarSeccion = (item: ContentItem, seccionId: string) =>
    mutate(item.id, () =>
      fetch(`/api/admin/content/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ seccionId: seccionId || null }),
      }),
    )

  const remove = (item: ContentItem) => {
    const confirmed = window.confirm(
      `¿Borrar "${item.title}"?\n\nSe elimina también el archivo del almacenamiento. Esta acción no se puede deshacer.`,
    )
    if (!confirmed) return
    mutate(item.id, () => fetch(`/api/admin/content/${item.id}`, { method: 'DELETE' }))
  }

  return (
    <>
      <div className="admin-title-row">
        <div>
          <h2>Contenido</h2>
          <p className="muted">Gestiona y organiza el contenido de Palabras de Vida.</p>
        </div>
        <button className="button button-dark" onClick={() => setUploadOpen(true)}>
          <Plus size={16} /> Cargar contenido
        </button>
      </div>

      <div className="admin-toolbar">
        <div className="search-box">
          <Search size={16} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar contenido..."
            aria-label="Buscar contenido"
          />
        </div>
        <div className="filter-group" role="group" aria-label="Filtrar por tipo">
          {(['todos', 'audio', 'video'] as Filter[]).map((option) => (
            <button
              key={option}
              className={filter === option ? 'filter-button is-active' : 'filter-button'}
              onClick={() => setFilter(option)}
            >
              {option === 'todos' ? 'Todos' : option === 'audio' ? 'Audio' : 'Video'}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="form-error">{error}</p>}

      <div className="admin-table">
        <div className="table-head">
          <span>Contenido</span>
          <span>Tipo</span>
          <span>Estado</span>
          <span>Fecha</span>
          <span />
        </div>

        {visible.length === 0 ? (
          <div className="table-empty">
            {items.length === 0
              ? 'Todavía no has cargado contenido. Usa el botón "Cargar contenido" para subir el primer audio.'
              : 'Ningún contenido coincide con la búsqueda.'}
          </div>
        ) : (
          visible.map((item) => (
            <div className="table-row" key={item.id}>
              <span className="table-content">
                <span
                  className="table-thumb"
                  style={item.coverUrl ? { backgroundImage: `url(${item.coverUrl})` } : undefined}
                >
                  {!item.coverUrl &&
                    (item.kind === 'video' ? <FileVideo size={16} /> : <FileAudio size={16} />)}
                </span>
                <span>
                  <strong>{item.title}</strong>
                  <small className="fila-meta">
                    {contentMeta(item)}
                    <select
                      className="seccion-select"
                      aria-label={`Programa de ${item.title}`}
                      value={item.seccion_id ?? ''}
                      disabled={pendingId === item.id}
                      onChange={(event) => cambiarSeccion(item, event.target.value)}
                    >
                      <option value="">Sin programa</option>
                      {secciones.map((seccion) => (
                        <option key={seccion.id} value={seccion.id}>
                          {seccion.nombre}
                        </option>
                      ))}
                    </select>
                  </small>
                </span>
              </span>

              <span className="type-pill">{item.kind === 'video' ? 'Video' : 'Podcast'}</span>

              <span
                className={item.status === 'published' ? 'status-pill' : 'status-pill is-draft'}
                title={item.status === 'published' ? 'Publicado' : 'Borrador'}
              >
                {item.status === 'published' ? 'Publicado' : 'Borrador'}
              </span>

              <span className="muted">{formatDate(item.published_at ?? item.created_at)}</span>

              <span className="row-actions">
                <button
                  aria-label={item.status === 'published' ? 'Despublicar' : 'Publicar'}
                  title={item.status === 'published' ? 'Despublicar' : 'Publicar'}
                  disabled={pendingId === item.id}
                  onClick={() => toggleStatus(item)}
                >
                  {item.status === 'published' ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
                <button
                  aria-label="Borrar"
                  title="Borrar"
                  className="danger"
                  disabled={pendingId === item.id}
                  onClick={() => remove(item)}
                >
                  <Trash2 size={15} />
                </button>
              </span>
            </div>
          ))
        )}
      </div>

      {uploadOpen && <UploadDialog secciones={secciones} onClose={() => setUploadOpen(false)} />}
    </>
  )
}
