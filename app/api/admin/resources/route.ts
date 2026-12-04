import { NextResponse } from 'next/server'
import { esAdministrador } from '@/lib/guardia'
import { db } from '@/lib/db'
import { slugify } from '@/lib/content'
import type { ResourceKind } from '@/lib/resources'

type Payload = {
  kind?: ResourceKind
  title?: string
  description?: string
  category?: string
  storagePath?: string
  fileSizeBytes?: number
  mimeType?: string
  externalUrl?: string
  body?: string
  thumbnailPath?: string
  featured?: boolean
  publish?: boolean
}

function isDuplicateSlug(error: unknown) {
  const { code, message } = error as { code?: string; message?: string }
  return code === '23505' || /duplicate key|unique constraint/i.test(message ?? '')
}

/** Cada tipo de recurso necesita su propio dato; sin él no hay nada que mostrar. */
function validar(kind: ResourceKind, body: Payload): string | null {
  if (kind === 'archivo' && !body.storagePath) return 'Sube el documento.'
  if (kind === 'imagen' && !body.storagePath) return 'Sube la imagen.'
  if (kind === 'enlace') {
    if (!body.externalUrl?.trim()) return 'Pega el enlace.'
    if (!/^https?:\/\//i.test(body.externalUrl.trim())) {
      return 'El enlace debe empezar con http:// o https://'
    }
  }
  if (kind === 'texto' && !body.body?.trim()) return 'Escribe el contenido del recurso.'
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

  const kind = body.kind
  if (!kind || !['archivo', 'enlace', 'texto', 'imagen'].includes(kind)) {
    return NextResponse.json({ error: 'Elige el tipo de recurso.' }, { status: 400 })
  }

  const problema = validar(kind, body)
  if (problema) return NextResponse.json({ error: problema }, { status: 400 })

  const status = body.publish === false ? 'draft' : 'published'
  const sql = db()

  for (let intento = 0; intento < 3; intento++) {
    const base = slugify(title) || 'recurso'
    const slug = intento === 0 ? base : `${base}-${crypto.randomUUID().slice(0, 6)}`

    try {
      const rows = await sql`
        insert into resources (
          kind, title, slug, description, category,
          storage_path, file_size_bytes, mime_type,
          external_url, body, thumbnail_path, featured,
          status, published_at
        ) values (
          ${kind},
          ${title},
          ${slug},
          ${body.description?.trim() ?? ''},
          ${body.category?.trim() || null},
          ${body.storagePath ?? null},
          ${body.fileSizeBytes ?? null},
          ${body.mimeType ?? null},
          ${body.externalUrl?.trim() || null},
          ${body.body?.trim() || null},
          ${body.thumbnailPath ?? null},
          ${body.featured === true},
          ${status},
          ${status === 'published' ? new Date().toISOString() : null}
        )
        returning id, slug
      `
      return NextResponse.json({ ok: true, resource: rows[0] }, { status: 201 })
    } catch (error) {
      if (!isDuplicateSlug(error)) {
        console.error('[resources] insert falló:', (error as Error).message)
        return NextResponse.json({ error: 'No se pudo guardar el recurso.' }, { status: 502 })
      }
    }
  }

  return NextResponse.json({ error: 'No se pudo generar un enlace único. Cambia el título.' }, { status: 409 })
}
