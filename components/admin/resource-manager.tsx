'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff, FileText, ImageIcon, Link2, Plus, Star, Trash2, Type } from 'lucide-react'
import { RESOURCE_LABELS, type ResourceItem, type ResourceKind } from '@/lib/resources'
import { formatBytes, formatDate } from '@/lib/format'
import ResourceDialog from './resource-dialog'

const ICONOS: Record<ResourceKind, typeof FileText> = {
  archivo: FileText,
  enlace: Link2,
  texto: Type,
  imagen: ImageIcon,
}

export default function ResourceManager({ items }: { items: ResourceItem[] }) {
  const router = useRouter()
  const [abrir, setAbrir] = useState(false)
  const [pendiente, setPendiente] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const mutar = async (id: string, peticion: () => Promise<Response>) => {
    setPendiente(id)
    setError(null)
    try {
      const respuesta = await peticion()
      if (!respuesta.ok) {
        const datos = await respuesta.json().catch(() => ({}))
        throw new Error(datos.error ?? 'La operación falló.')
      }
      router.refresh()
    } catch (caught) {
      setError((caught as Error).message)
    } finally {
      setPendiente(null)
    }
  }

  const parchear = (recurso: ResourceItem, cambio: object) =>
    mutar(recurso.id, () =>
      fetch(`/api/admin/resources/${recurso.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cambio),
      }),
    )

  const borrar = (recurso: ResourceItem) => {
    if (!window.confirm(`¿Borrar "${recurso.title}"?\n\nEsta acción no se puede deshacer.`)) return
    mutar(recurso.id, () => fetch(`/api/admin/resources/${recurso.id}`, { method: 'DELETE' }))
  }

  return (
    <>
      <div className="admin-title-row">
        <div>
          <h2>Recursos</h2>
          <p className="muted">Documentos, enlaces, lecturas e imágenes para la comunidad.</p>
        </div>
        <button className="button button-dark" onClick={() => setAbrir(true)}>
          <Plus size={16} /> Añadir recurso
        </button>
      </div>

      {error && <p className="form-error">{error}</p>}

      <div className="admin-table">
        <div className="table-head">
          <span>Recurso</span>
          <span>Tipo</span>
          <span>Estado</span>
          <span>Fecha</span>
          <span />
        </div>

        {items.length === 0 ? (
          <div className="table-empty">
            Todavía no hay recursos. Usa &quot;Añadir recurso&quot; para publicar el primero.
          </div>
        ) : (
          items.map((recurso) => {
            const Icono = ICONOS[recurso.kind]
            return (
              <div className="table-row" key={recurso.id}>
                <span className="table-content">
                  <span
                    className="table-thumb"
                    style={recurso.coverUrl ? { backgroundImage: `url(${recurso.coverUrl})` } : undefined}
                  >
                    {!recurso.coverUrl && <Icono size={16} />}
                  </span>
                  <span>
                    <strong>{recurso.title}</strong>
                    <small>
                      {[recurso.category, formatBytes(recurso.file_size_bytes)]
                        .filter(Boolean)
                        .join(' · ') || recurso.description.slice(0, 50) || '—'}
                    </small>
                  </span>
                </span>

                <span className="type-pill">{RESOURCE_LABELS[recurso.kind]}</span>

                <span
                  className={recurso.status === 'published' ? 'status-pill' : 'status-pill is-draft'}
                  title={recurso.status === 'published' ? 'Publicado' : 'Borrador'}
                >
                  {recurso.status === 'published' ? 'Publicado' : 'Borrador'}
                </span>

                <span className="muted">{formatDate(recurso.published_at ?? recurso.created_at)}</span>

                <span className="row-actions">
                  <button
                    aria-label={recurso.featured ? 'Quitar de destacados' : 'Destacar'}
                    title={recurso.featured ? 'Quitar de destacados' : 'Destacar'}
                    className={recurso.featured ? 'is-on' : ''}
                    disabled={pendiente === recurso.id}
                    onClick={() => parchear(recurso, { featured: !recurso.featured })}
                  >
                    <Star size={15} fill={recurso.featured ? 'currentColor' : 'none'} />
                  </button>
                  <button
                    aria-label={recurso.status === 'published' ? 'Despublicar' : 'Publicar'}
                    title={recurso.status === 'published' ? 'Despublicar' : 'Publicar'}
                    disabled={pendiente === recurso.id}
                    onClick={() =>
                      parchear(recurso, {
                        status: recurso.status === 'published' ? 'draft' : 'published',
                      })
                    }
                  >
                    {recurso.status === 'published' ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                  <button
                    aria-label="Borrar"
                    title="Borrar"
                    className="danger"
                    disabled={pendiente === recurso.id}
                    onClick={() => borrar(recurso)}
                  >
                    <Trash2 size={15} />
                  </button>
                </span>
              </div>
            )
          })
        )}
      </div>

      {abrir && <ResourceDialog onClose={() => setAbrir(false)} />}
    </>
  )
}
