import { NextResponse } from 'next/server'
import { esAdministrador } from '@/lib/guardia'
import { db } from '@/lib/db'
import { createStorageClient } from '@/lib/supabase-admin'
import { MEDIA_BUCKET } from '@/lib/storage'

type Context = { params: Promise<{ id: string }> }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Publicar / despublicar y editar los campos de texto. */
export async function PATCH(request: Request, { params }: Context) {
  if (!(await esAdministrador())) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 })
  }

  const { id } = await params
  if (!UUID.test(id)) {
    return NextResponse.json({ error: 'Identificador inválido.' }, { status: 400 })
  }

  let body: {
    status?: 'draft' | 'published'
    title?: string
    description?: string
    seccionId?: string | null
  }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Petición inválida.' }, { status: 400 })
  }

  const changesStatus = body.status === 'published' || body.status === 'draft'
  const title = typeof body.title === 'string' && body.title.trim() ? body.title.trim() : null
  const description = typeof body.description === 'string' ? body.description.trim() : null

  // Mandar seccionId en null significa "quítale el programa", que es
  // distinto de no mandarlo —"déjalo como está"—. Por eso se mira si la
  // clave viene, y no solo si trae valor.
  const cambiaSeccion = 'seccionId' in body
  const seccionId =
    typeof body.seccionId === 'string' && body.seccionId.trim() ? body.seccionId.trim() : null

  if (cambiaSeccion && seccionId && !UUID.test(seccionId)) {
    return NextResponse.json({ error: 'La sección elegida no es válida.' }, { status: 400 })
  }

  if (!changesStatus && !cambiaSeccion && title === null && description === null) {
    return NextResponse.json({ error: 'Nada que actualizar.' }, { status: 400 })
  }

  try {
    // coalesce deja intacto cada campo que llegue en null: un solo UPDATE
    // sirve para publicar, renombrar o ambas cosas a la vez.
    const rows = await db()`
      update content set
        status       = coalesce(${changesStatus ? body.status : null}::text, status),
        published_at = case
                         when ${changesStatus}::boolean and ${body.status ?? null}::text = 'published'
                           then now()
                         when ${changesStatus}::boolean
                           then null
                         else published_at
                       end,
        title        = coalesce(${title}::text, title),
        description  = coalesce(${description}::text, description),
        seccion_id   = case
                         when ${cambiaSeccion}::boolean then ${seccionId}::uuid
                         else seccion_id
                       end
      where id = ${id}::uuid
      returning id
    `

    if (rows.length === 0) {
      return NextResponse.json({ error: 'Ese contenido ya no existe.' }, { status: 404 })
    }
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('[content] update falló:', (error as Error).message)
    return NextResponse.json({ error: 'No se pudo actualizar.' }, { status: 502 })
  }
}

/** Borra la fila y, si el archivo vivía en nuestro bucket, también el archivo. */
export async function DELETE(_request: Request, { params }: Context) {
  if (!(await esAdministrador())) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 })
  }

  const { id } = await params
  if (!UUID.test(id)) {
    return NextResponse.json({ error: 'Identificador inválido.' }, { status: 400 })
  }

  let rutas: (string | null)[]
  try {
    const rows = await db()`delete from content where id = ${id}::uuid returning storage_path, thumbnail_path`
    if (rows.length === 0) {
      return NextResponse.json({ error: 'Ese contenido ya no existe.' }, { status: 404 })
    }
    rutas = [rows[0].storage_path as string | null, rows[0].thumbnail_path as string | null]
  } catch (error) {
    console.error('[content] delete falló:', (error as Error).message)
    return NextResponse.json({ error: 'No se pudo borrar.' }, { status: 502 })
  }

  // Si esto falla queda un archivo huérfano en el bucket, pero la fila ya no
  // está: preferimos eso a dejar contenido visible que no se puede borrar.
  const aBorrar = rutas.filter((ruta): ruta is string => Boolean(ruta))
  if (aBorrar.length > 0) {
    try {
      const { error } = await createStorageClient().storage.from(MEDIA_BUCKET).remove(aBorrar)
      if (error) throw error
    } catch (error) {
      console.error('[content] archivos huérfanos en storage:', aBorrar, (error as Error).message)
    }
  }

  return NextResponse.json({ ok: true })
}
