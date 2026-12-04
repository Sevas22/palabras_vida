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

  let body: { status?: 'draft' | 'published' }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Petición inválida.' }, { status: 400 })
  }

  if (body.status !== 'draft' && body.status !== 'published') {
    return NextResponse.json({ error: 'Nada que actualizar.' }, { status: 400 })
  }

  try {
    const rows = await db()`
      update events
      set status = ${body.status},
          published_at = ${body.status === 'published' ? new Date().toISOString() : null}
      where id = ${id}::uuid
      returning id
    `
    if (rows.length === 0) {
      return NextResponse.json({ error: 'Ese evento ya no existe.' }, { status: 404 })
    }
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('[events] update falló:', (error as Error).message)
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
    const rows = await db()`delete from events where id = ${id}::uuid returning thumbnail_path`
    if (rows.length === 0) {
      return NextResponse.json({ error: 'Ese evento ya no existe.' }, { status: 404 })
    }
    await borrarDelBucket([rows[0].thumbnail_path as string | null])
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('[events] delete falló:', (error as Error).message)
    return NextResponse.json({ error: 'No se pudo borrar.' }, { status: 502 })
  }
}
