import { NextResponse } from 'next/server'
import { esAdministrador } from '@/lib/guardia'
import { db } from '@/lib/db'
import { slugify } from '@/lib/content'
import { isAllowedMime, kindFromMime } from '@/lib/media'

type CreatePayload = {
  title?: string
  description?: string
  kind?: 'audio' | 'video'
  storagePath?: string
  externalUrl?: string
  mimeType?: string
  sizeBytes?: number
  durationSeconds?: number
  thumbnailPath?: string
  episodeLabel?: string
  series?: string
  speaker?: string
  seccionId?: string
  publish?: boolean
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Postgres marca la violación de índice único con este código. */
function isDuplicateSlug(error: unknown) {
  const { code, message } = error as { code?: string; message?: string }
  return code === '23505' || /duplicate key|unique constraint/i.test(message ?? '')
}

export async function POST(request: Request) {
  if (!(await esAdministrador())) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 })
  }

  let body: CreatePayload
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Petición inválida.' }, { status: 400 })
  }

  const title = body.title?.trim()
  if (!title) {
    return NextResponse.json({ error: 'El título es obligatorio.' }, { status: 400 })
  }

  const externalUrl = body.externalUrl?.trim() || null
  if (!body.storagePath && !externalUrl) {
    return NextResponse.json({ error: 'Sube un archivo o pega un enlace externo.' }, { status: 400 })
  }

  if (externalUrl && !/^https?:\/\//i.test(externalUrl)) {
    return NextResponse.json(
      { error: 'El enlace externo debe empezar con http:// o https://' },
      { status: 400 },
    )
  }

  if (body.mimeType && !isAllowedMime(body.mimeType)) {
    return NextResponse.json({ error: 'Formato de archivo no permitido.' }, { status: 415 })
  }

  // La sección es opcional: se puede publicar sin asignar programa y
  // colocarlo después. Lo que no vale es un identificador con mala forma,
  // que acabaría en un error de Postgres en vez de un mensaje claro.
  const seccionId = body.seccionId?.trim() || null
  if (seccionId && !UUID.test(seccionId)) {
    return NextResponse.json({ error: 'La sección elegida no es válida.' }, { status: 400 })
  }

  const kind = body.kind ?? (body.mimeType ? kindFromMime(body.mimeType) : null) ?? 'audio'
  const status = body.publish === false ? 'draft' : 'published'
  const publishedAt = status === 'published' ? new Date().toISOString() : null
  const sql = db()

  // Dos episodios pueden llamarse igual; el slug no puede repetirse.
  for (let attempt = 0; attempt < 3; attempt++) {
    const base = slugify(title) || 'contenido'
    const slug = attempt === 0 ? base : `${base}-${crypto.randomUUID().slice(0, 6)}`

    try {
      const rows = await sql`
        insert into content (
          kind, title, slug, description, series, episode_label, speaker,
          storage_path, file_size_bytes, mime_type, duration_seconds,
          external_url, thumbnail_path, seccion_id, status, published_at
        ) values (
          ${kind},
          ${title},
          ${slug},
          ${body.description?.trim() ?? ''},
          ${body.series?.trim() || null},
          ${body.episodeLabel?.trim() || null},
          ${body.speaker?.trim() || null},
          ${body.storagePath ?? null},
          ${body.sizeBytes ?? null},
          ${body.mimeType ?? null},
          ${body.durationSeconds ? Math.round(body.durationSeconds) : null},
          ${externalUrl},
          ${body.thumbnailPath ?? null},
          ${seccionId}::uuid,
          ${status},
          ${publishedAt}
        )
        returning id, slug
      `
      return NextResponse.json({ ok: true, content: rows[0] }, { status: 201 })
    } catch (error) {
      if (!isDuplicateSlug(error)) {
        console.error('[content] insert falló:', (error as Error).message)
        return NextResponse.json({ error: 'No se pudo guardar el contenido.' }, { status: 502 })
      }
    }
  }

  return NextResponse.json(
    { error: 'No se pudo generar un enlace único. Cambia el título.' },
    { status: 409 },
  )
}
