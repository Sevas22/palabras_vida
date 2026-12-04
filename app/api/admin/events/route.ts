import { NextResponse } from 'next/server'
import { esAdministrador } from '@/lib/guardia'
import { db } from '@/lib/db'
import { slugify } from '@/lib/content'
import type { Recurrence } from '@/lib/events'

type Payload = {
  title?: string
  description?: string
  eventType?: string
  location?: string
  recurrence?: Recurrence
  startsAt?: string
  weekday?: number
  dayOfMonth?: number
  timeOfDay?: string
  registrationUrl?: string
  thumbnailPath?: string
  publish?: boolean
}

function isDuplicateSlug(error: unknown) {
  const { code, message } = error as { code?: string; message?: string }
  return code === '23505' || /duplicate key|unique constraint/i.test(message ?? '')
}

/**
 * Valida que la recurrencia traiga los datos que necesita.
 * La base tiene la misma restricción, pero atraparlo aquí permite dar un
 * mensaje en español en vez de un error de Postgres.
 */
function validar(body: Payload): string | null {
  const recurrence = body.recurrence ?? 'once'

  if (recurrence === 'once' && !body.startsAt) {
    return 'Elige la fecha y la hora del evento.'
  }
  if (recurrence === 'weekly') {
    if (body.weekday == null) return 'Elige el día de la semana.'
    if (!body.timeOfDay) return 'Elige la hora.'
  }
  if (recurrence === 'monthly') {
    if (body.dayOfMonth == null) return 'Elige el día del mes.'
    if (!body.timeOfDay) return 'Elige la hora.'
  }
  if (body.registrationUrl && !/^https?:\/\//i.test(body.registrationUrl)) {
    return 'El enlace de inscripción debe empezar con http:// o https://'
  }
  return null
}

export async function POST(request: Request) {
  if (!(await esAdministrador())) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 })
  }

  let body: Payload
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Petición inválida.' }, { status: 400 })
  }

  const title = body.title?.trim()
  if (!title) return NextResponse.json({ error: 'El título es obligatorio.' }, { status: 400 })

  const problema = validar(body)
  if (problema) return NextResponse.json({ error: problema }, { status: 400 })

  const recurrence = body.recurrence ?? 'once'
  const status = body.publish === false ? 'draft' : 'published'
  const sql = db()

  for (let intento = 0; intento < 3; intento++) {
    const base = slugify(title) || 'evento'
    const slug = intento === 0 ? base : `${base}-${crypto.randomUUID().slice(0, 6)}`

    try {
      const rows = await sql`
        insert into events (
          title, slug, description, event_type, location, recurrence,
          starts_at, weekday, day_of_month, time_of_day,
          registration_url, thumbnail_path, status, published_at
        ) values (
          ${title},
          ${slug},
          ${body.description?.trim() ?? ''},
          ${body.eventType?.trim() || null},
          ${body.location?.trim() || null},
          ${recurrence},
          ${recurrence === 'once' ? (body.startsAt ?? null) : null},
          ${recurrence === 'weekly' ? (body.weekday ?? null) : null},
          ${recurrence === 'monthly' ? (body.dayOfMonth ?? null) : null},
          ${recurrence === 'once' ? null : (body.timeOfDay ?? null)},
          ${body.registrationUrl?.trim() || null},
          ${body.thumbnailPath ?? null},
          ${status},
          ${status === 'published' ? new Date().toISOString() : null}
        )
        returning id, slug
      `
      return NextResponse.json({ ok: true, event: rows[0] }, { status: 201 })
    } catch (error) {
      if (!isDuplicateSlug(error)) {
        console.error('[events] insert falló:', (error as Error).message)
        return NextResponse.json({ error: 'No se pudo guardar el evento.' }, { status: 502 })
      }
    }
  }

  return NextResponse.json({ error: 'No se pudo generar un enlace único. Cambia el título.' }, { status: 409 })
}
