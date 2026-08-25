import { ArrowUpRight, Clock3, MapPin, Repeat } from 'lucide-react'
import { describirRecurrencia, type EventItem } from '@/lib/events'

export default function EventsSection({ items }: { items: EventItem[] }) {
  return (
    <section id="eventos" className="events-section wrap">
      <div className="section-heading">
        <div>
          <p className="eyebrow">
            <span /> Próximamente
          </p>
          <h2>Encuéntranos en comunidad</h2>
        </div>
      </div>

      {items.length === 0 ? (
        <p className="empty-state">
          No hay encuentros anunciados por ahora. Vuelve pronto.
        </p>
      ) : (
        <div className="event-list">
          {items.map((evento) => (
            <article className="event-card" key={evento.id}>
              {evento.posterUrl && (
                <div
                  className="event-poster"
                  style={{ backgroundImage: `url(${evento.posterUrl})` }}
                  aria-hidden="true"
                />
              )}

              <div className="event-date">
                <strong>{evento.next?.day ?? '--'}</strong>
                <span>
                  {evento.next?.month ?? ''}
                  <br />
                  {evento.next?.year ?? ''}
                </span>
              </div>

              <div className="event-body">
                {evento.event_type && <p className="event-type">{evento.event_type}</p>}
                <h3>{evento.title}</h3>

                {evento.description && <p className="event-desc">{evento.description}</p>}

                <div className="event-meta">
                  {evento.next?.time && (
                    <span className="muted">
                      <Clock3 size={15} /> {evento.next.time}
                    </span>
                  )}
                  {evento.location && (
                    <span className="muted">
                      <MapPin size={15} /> {evento.location}
                    </span>
                  )}
                  {evento.recurrence !== 'once' && (
                    <span className="muted">
                      <Repeat size={15} /> {describirRecurrencia(evento)}
                    </span>
                  )}
                </div>
              </div>

              {evento.registration_url && (
                <a
                  className="button button-outline event-cta"
                  href={evento.registration_url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Inscribirme <ArrowUpRight size={15} />
                </a>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
