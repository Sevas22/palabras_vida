'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowUpRight, CheckCircle2, ImagePlus, X } from 'lucide-react'
import { IMAGE_ACCEPT_ATTRIBUTE, isAllowedImage, MAX_IMAGE_BYTES } from '@/lib/media'
import { formatBytes } from '@/lib/format'
import { limpiarHuerfanos, subirArchivo } from '@/lib/upload-client'
import type { Recurrence } from '@/lib/events'

type Stage = 'idle' | 'uploading' | 'saving' | 'done'

const DIAS = [
  { valor: 0, nombre: 'Domingo' },
  { valor: 1, nombre: 'Lunes' },
  { valor: 2, nombre: 'Martes' },
  { valor: 3, nombre: 'Miércoles' },
  { valor: 4, nombre: 'Jueves' },
  { valor: 5, nombre: 'Viernes' },
  { valor: 6, nombre: 'Sábado' },
]

const REPETICIONES: { valor: Recurrence; nombre: string; pista: string }[] = [
  { valor: 'once', nombre: 'Una vez', pista: 'Una fecha concreta' },
  { valor: 'weekly', nombre: 'Cada semana', pista: 'El mismo día cada semana' },
  { valor: 'monthly', nombre: 'Cada mes', pista: 'El mismo día cada mes' },
]

export default function EventDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter()

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [eventType, setEventType] = useState('')
  const [location, setLocation] = useState('')
  const [registrationUrl, setRegistrationUrl] = useState('')

  const [recurrence, setRecurrence] = useState<Recurrence>('once')
  const [startsAt, setStartsAt] = useState('')
  const [weekday, setWeekday] = useState(0)
  const [dayOfMonth, setDayOfMonth] = useState(1)
  const [timeOfDay, setTimeOfDay] = useState('10:00')

  const [poster, setPoster] = useState<File | null>(null)
  const [posterPreview, setPosterPreview] = useState<string | null>(null)

  const [stage, setStage] = useState<Stage>('idle')
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const busy = stage !== 'idle' && stage !== 'done'

  const aceptarAfiche = (candidato: File | undefined) => {
    if (!candidato) return
    setError(null)

    if (!isAllowedImage(candidato.type)) {
      setError('Ese archivo no es una imagen admitida. Usa jpg, png o webp.')
      return
    }
    if (candidato.size > MAX_IMAGE_BYTES) {
      setError(`El afiche pesa ${formatBytes(candidato.size)} y el máximo son ${formatBytes(MAX_IMAGE_BYTES)}.`)
      return
    }

    if (posterPreview) URL.revokeObjectURL(posterPreview)
    setPoster(candidato)
    setPosterPreview(URL.createObjectURL(candidato))
  }

  const submit = async () => {
    setError(null)
    let thumbnailPath: string | undefined

    try {
      if (poster) {
        setStage('uploading')
        setProgress(0)
        thumbnailPath = await subirArchivo(poster, 'poster', title, setProgress)
      }

      setStage('saving')
      const respuesta = await fetch('/api/admin/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description,
          eventType,
          location,
          recurrence,
          // datetime-local no lleva zona; el navegador del pastor está en la
          // misma que la comunidad, así que su interpretación es la correcta.
          startsAt: recurrence === 'once' && startsAt ? new Date(startsAt).toISOString() : undefined,
          weekday: recurrence === 'weekly' ? weekday : undefined,
          dayOfMonth: recurrence === 'monthly' ? dayOfMonth : undefined,
          timeOfDay: recurrence === 'once' ? undefined : timeOfDay,
          registrationUrl: registrationUrl.trim() || undefined,
          thumbnailPath,
          publish: true,
        }),
      })

      const datos = await respuesta.json()
      if (!respuesta.ok) throw new Error(datos.error ?? 'No se pudo guardar el evento.')

      setStage('done')
      router.refresh()
      setTimeout(onClose, 1200)
    } catch (caught) {
      await limpiarHuerfanos([thumbnailPath])
      setError((caught as Error).message)
      setStage('idle')
      setProgress(0)
    }
  }

  const fechaLista =
    recurrence === 'once' ? Boolean(startsAt) : Boolean(timeOfDay)

  return (
    <div className="upload-modal-backdrop" role="presentation" onClick={busy ? undefined : onClose}>
      <section
        className="upload-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-title"
        onClick={(event) => event.stopPropagation()}
      >
        <button className="modal-close" aria-label="Cerrar" onClick={onClose} disabled={busy}>
          <X />
        </button>

        <p className="eyebrow">
          <span /> Nuevo evento
        </p>
        <h2 id="event-title">Crear evento</h2>
        <p className="muted">Aparecerá en la sección Eventos del sitio.</p>

        <label className={`file-drop cover-drop ${posterPreview ? 'has-cover' : ''}`}>
          {posterPreview ? (
            <>
              <img src={posterPreview} alt="Vista previa del afiche" />
              <span>
                <strong>{poster?.name}</strong>
                <br />
                {formatBytes(poster?.size ?? 0)} · pulsa para cambiarlo
              </span>
            </>
          ) : (
            <>
              <ImagePlus size={20} />
              <span>Afiche del evento (opcional) — jpg, png o webp</span>
            </>
          )}
          <input
            type="file"
            accept={IMAGE_ACCEPT_ATTRIBUTE}
            disabled={busy}
            onChange={(event) => aceptarAfiche(event.target.files?.[0])}
          />
        </label>

        <label>
          Título
          <input
            value={title}
            disabled={busy}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Ej. Domingo de Palabra"
          />
        </label>

        <label>
          Tipo de evento
          <input
            value={eventType}
            disabled={busy}
            onChange={(event) => setEventType(event.target.value)}
            placeholder="Ej. Reunión presencial"
          />
        </label>

        <label>
          Descripción
          <textarea
            value={description}
            rows={3}
            disabled={busy}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="¿De qué se trata el encuentro?"
          />
        </label>

        <fieldset className="repeat-group">
          <legend>¿Cada cuánto se repite?</legend>
          <div className="repeat-options">
            {REPETICIONES.map(({ valor, nombre, pista }) => (
              <button
                key={valor}
                type="button"
                className={recurrence === valor ? 'repeat-option is-active' : 'repeat-option'}
                disabled={busy}
                onClick={() => setRecurrence(valor)}
              >
                <strong>{nombre}</strong>
                <small>{pista}</small>
              </button>
            ))}
          </div>
        </fieldset>

        {recurrence === 'once' && (
          <label>
            Fecha y hora
            <input
              type="datetime-local"
              value={startsAt}
              disabled={busy}
              onChange={(event) => setStartsAt(event.target.value)}
            />
          </label>
        )}

        {recurrence === 'weekly' && (
          <div className="field-row">
            <label>
              Día de la semana
              <select
                value={weekday}
                disabled={busy}
                onChange={(event) => setWeekday(Number(event.target.value))}
              >
                {DIAS.map((dia) => (
                  <option key={dia.valor} value={dia.valor}>
                    {dia.nombre}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Hora
              <input
                type="time"
                value={timeOfDay}
                disabled={busy}
                onChange={(event) => setTimeOfDay(event.target.value)}
              />
            </label>
          </div>
        )}

        {recurrence === 'monthly' && (
          <div className="field-row">
            <label>
              Día del mes
              <input
                type="number"
                min={1}
                max={31}
                value={dayOfMonth}
                disabled={busy}
                onChange={(event) => setDayOfMonth(Number(event.target.value))}
              />
            </label>
            <label>
              Hora
              <input
                type="time"
                value={timeOfDay}
                disabled={busy}
                onChange={(event) => setTimeOfDay(event.target.value)}
              />
            </label>
          </div>
        )}

        <label>
          Lugar
          <input
            value={location}
            disabled={busy}
            onChange={(event) => setLocation(event.target.value)}
            placeholder="Ej. Auditorio principal"
          />
        </label>

        <label>
          Enlace de inscripción (opcional)
          <input
            value={registrationUrl}
            disabled={busy}
            onChange={(event) => setRegistrationUrl(event.target.value)}
            placeholder="https://forms.gle/..."
          />
        </label>

        {stage === 'uploading' && (
          <div className="upload-progress">
            <div className="upload-progress-track">
              <span style={{ width: `${progress}%` }} />
            </div>
            <small>Subiendo el afiche... {progress}%</small>
          </div>
        )}

        {stage === 'saving' && <p className="muted">Guardando...</p>}
        {stage === 'done' && (
          <p className="form-success">
            <CheckCircle2 size={15} /> Evento publicado.
          </p>
        )}
        {error && <p className="form-error">{error}</p>}

        <button
          className="button button-dark full-button"
          disabled={busy || !title.trim() || !fechaLista}
          onClick={submit}
        >
          {busy ? 'Guardando...' : 'Publicar evento'} <ArrowUpRight size={15} />
        </button>
      </section>
    </div>
  )
}
