import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { guardiaAdmin } from '@/lib/guardia'
import { UUID } from '@/lib/admin-storage'

type Context = { params: Promise<{ id: string }> }

/**
 * Editar un módulo: nombre, descripción, precio y si está publicado.
 *
 * Lo que no venga en la petición se queda como estaba, con `coalesce`. Así
 * el botón de publicar manda solo esa clave y no pisa un nombre que alguien
 * estuviera escribiendo en otra pestaña.
 */
export async function PATCH(request: Request, { params }: Context) {
  if (!(await guardiaAdmin()).permitido) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 })
  }

  const { id } = await params
  if (!UUID.test(id)) {
    return NextResponse.json({ error: 'Identificador inválido.' }, { status: 400 })
  }

  let body: { nombre?: string; descripcion?: string; precioCop?: number; publicado?: boolean }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Petición inválida.' }, { status: 400 })
  }

  if (body.precioCop != null && (!Number.isFinite(body.precioCop) || body.precioCop < 0)) {
    return NextResponse.json({ error: 'El precio no puede ser negativo.' }, { status: 400 })
  }

  try {
    const filas = await db()`
      update modulos set
        nombre      = coalesce(${body.nombre?.trim() || null}, nombre),
        descripcion = coalesce(${body.descripcion?.trim() ?? null}, descripcion),
        precio_cop  = coalesce(${body.precioCop ?? null}::integer, precio_cop),
        publicado   = coalesce(${body.publicado ?? null}::boolean, publicado),
        updated_at  = now()
      where id = ${id}::uuid
      returning id, publicado
    `

    if (filas.length === 0) {
      return NextResponse.json({ error: 'Ese módulo ya no existe.' }, { status: 404 })
    }

    return NextResponse.json({ ok: true, publicado: filas[0].publicado })
  } catch (error) {
    console.error('[admin/modulo] falló:', (error as Error).message)
    return NextResponse.json({ error: 'No se pudo guardar el módulo.' }, { status: 502 })
  }
}
