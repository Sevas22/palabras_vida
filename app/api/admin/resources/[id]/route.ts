import { NextResponse } from 'next/server'
import { esAdministrador } from '@/lib/guardia'
import { db } from '@/lib/db'
import { borrarDelBucket, UUID } from '@/lib/admin-storage'

type Context = { params: Promise<{ id: string }> }

export async function PATCH(request: Request, { params }: Context) {
  if (!(await esAdministrador())) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 })
  }

  const { id } = await params
  if (!UUID.test(id)) {
    return NextResponse.json({ error: 'Identificador inválido.' }, { status: 400 })
  }

  let body: { status?: 'draft' | 'published'; featured?: boolean }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Petición inválida.' }, { status: 400 })
  }

  const cambiaEstado = body.status === 'draft' || body.status === 'published'
  const cambiaDestacado = typeof body.featured === 'boolean'

  if (!cambiaEstado && !cambiaDestacado) {
    return NextResponse.json({ error: 'Nada que actualizar.' }, { status: 400 })
  }

  try {
    // coalesce deja intacto lo que no llega, para que un mismo endpoint
    // sirva tanto para publicar como para destacar.
    const rows = await db()`
      update resources set
        status       = coalesce(${cambiaEstado ? body.status : null}::text, status),
        published_at = case
                         when ${cambiaEstado}::boolean and ${body.status ?? null}::text = 'published' then now()
                         when ${cambiaEstado}::boolean then null
                         else published_at
                       end,
        featured     = coalesce(${cambiaDestacado ? body.featured : null}::boolean, featured)
      where id = ${id}::uuid
      returning id
    `
    if (rows.length === 0) {
      return NextResponse.json({ error: 'Ese recurso ya no existe.' }, { status: 404 })
    }
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('[resources] update falló:', (error as Error).message)
    return NextResponse.json({ error: 'No se pudo actualizar.' }, { status: 502 })
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  if (!(await esAdministrador())) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 })
  }

  const { id } = await params
  if (!UUID.test(id)) {
    return NextResponse.json({ error: 'Identificador inválido.' }, { status: 400 })
  }

  try {
    const rows = await db()`
      delete from resources where id = ${id}::uuid
      returning storage_path, thumbnail_path
    `
    if (rows.length === 0) {
      return NextResponse.json({ error: 'Ese recurso ya no existe.' }, { status: 404 })
    }
    await borrarDelBucket([
      rows[0].storage_path as string | null,
      rows[0].thumbnail_path as string | null,
    ])
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('[resources] delete falló:', (error as Error).message)
    return NextResponse.json({ error: 'No se pudo borrar.' }, { status: 502 })
  }
}
