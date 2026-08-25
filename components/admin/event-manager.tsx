'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { CalendarDays, Eye, EyeOff, Plus, Repeat, Trash2 } from 'lucide-react'
import { describirRecurrencia, type EventItem } from '@/lib/events'
import EventDialog from './event-dialog'

export default function EventManager({ items }: { items: EventItem[] }) {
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

  const alternar = (evento: EventItem) =>
    mutar(evento.id, () =>
      fetch(`/api/admin/events/${evento.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: evento.status === 'published' ? 'draft' : 'published' }),
      }),
    )

  const borrar = (evento: EventItem) => {
    if (!window.confirm(`¿Borrar "${evento.title}"?\n\nEsta acción no se puede deshacer.`)) return
    mutar(evento.id, () => fetch(`/api/admin/events/${evento.id}`, { method: 'DELETE' }))
  }

  return (
    <>
      <div className="admin-title-row">
        <div>
          <h2>Eventos</h2>
          <p className="muted">Reuniones, conferencias y encuentros de la comunidad.</p>
        </div>
        <button className="button button-dark" onClick={() => setAbrir(true)}>
          <Plus size={16} /> Crear evento
        </button>
      </div>

      {error && <p className="form-error">{error}</p>}

      <div className="admin-table">
        <div className="table-head">
          <span>Evento</span>
          <span>Repetición</span>
          <span>Estado</span>
          <span>Próxima vez</span>
          <span />
        </div>

        {items.length === 0 ? (
          <div className="table-empty">
            Todavía no hay eventos. Usa &quot;Crear evento&quot; para anunciar el primero.
          </div>
        ) : (
          items.map((evento) => (
            <div className="table-row" key={evento.id}>
              <span className="table-content">
                <span
                  className="table-thumb"
                  style={evento.posterUrl ? { backgroundImage: `url(${evento.posterUrl})` } : undefined}
                >
                  {!evento.posterUrl && <CalendarDays size={16} />}
                </span>
                <span>
                  <strong>{evento.title}</strong>
                  <small>{[evento.event_type, evento.location].filter(Boolean).join(' · ') || '—'}</small>
                </span>
              </span>

              <span className="type-pill">
                {evento.recurrence !== 'once' && <Repeat size={11} style={{ marginRight: 5 }} />}
                {describirRecurrencia(evento)}
              </span>

              <span
                className={evento.status === 'published' ? 'status-pill' : 'status-pill is-draft'}
                title={evento.status === 'published' ? 'Publicado' : 'Borrador'}
              >
                {evento.status === 'published' ? 'Publicado' : 'Borrador'}
              </span>

              <span className="muted">
                {evento.next ? `${evento.next.full}${evento.next.time ? ` · ${evento.next.time}` : ''}` : '—'}
              </span>

              <span className="row-actions">
                <button
                  aria-label={evento.status === 'published' ? 'Despublicar' : 'Publicar'}
                  title={evento.status === 'published' ? 'Despublicar' : 'Publicar'}
                  disabled={pendiente === evento.id}
                  onClick={() => alternar(evento)}
                >
                  {evento.status === 'published' ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
                <button
                  aria-label="Borrar"
                  title="Borrar"
                  className="danger"
                  disabled={pendiente === evento.id}
                  onClick={() => borrar(evento)}
                >
                  <Trash2 size={15} />
                </button>
              </span>
            </div>
          ))
        )}
      </div>

      {abrir && <EventDialog onClose={() => setAbrir(false)} />}
    </>
  )
}
