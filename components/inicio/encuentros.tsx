import { ArrowUpRight, Clock3, MapPin, Repeat } from 'lucide-react'
import { describirRecurrencia, type EventItem } from '@/lib/events'
import TituloBanner from './titulo-banner'

/** Próximos encuentros. Sin ninguno anunciado, una sola línea y no un hueco. */
export default function Encuentros({ items }: { items: EventItem[] }) {
  return (
    <section id="eventos" className="inicio-encuentros">
      <div className="inicio-ancho">
        <header className="encuentros-banner">
          <TituloBanner className="tb-foto" lineas={[[{ t: 'Encuéntranos' }], [{ t: 'en', chico: true }, { t: 'persona', hueco: true }]]} />
          <p>Alabanza, Palabra y comunidad. Te esperamos.</p>
        </header>

        {items.length === 0 ? (
          <p className="encuentros-vacio">
            No hay encuentros anunciados por ahora. Los publicamos aquí apenas haya fecha.
          </p>
        ) : (
          <ul className="encuentros-lista">
            {items.map((e) => (
              <li key={e.id} className={`encuentro${e.next?.isToday ? ' es-hoy' : ''}`}>
                <div className="encuentro-fecha">
                  <strong>{e.next?.day ?? '--'}</strong>
                  <span>{e.next?.isToday ? 'Hoy' : e.next?.month.toLowerCase()}</span>
                </div>

                <div className="encuentro-cuerpo">
                  <h3>{e.title}</h3>
                  {e.description && <p>{e.description}</p>}
                  <div className="encuentro-datos">
                    {e.next?.time && (
                      <span>
                        <Clock3 size={14} /> {e.next.time}
                      </span>
                    )}
                    {e.location && (
                      <span>
                        <MapPin size={14} /> {e.location}
                      </span>
                    )}
                    {e.recurrence !== 'once' && (
                      <span>
                        <Repeat size={14} /> {describirRecurrencia(e)}
                      </span>
                    )}
                  </div>
                </div>

                {e.registration_url && (
                  <a className="inicio-boton inicio-boton-linea" href={e.registration_url} target="_blank" rel="noreferrer">
                    Inscribirme <ArrowUpRight size={15} />
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
