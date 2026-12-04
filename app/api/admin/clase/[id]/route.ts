import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { guardiaAdmin } from '@/lib/guardia'
import { UUID } from '@/lib/admin-storage'

type Context = { params: Promise<{ id: string }> }

const FECHA = /^\d{4}-\d{2}-\d{2}$/

/**
 * Editar una clase.
 *
 * `semana` es en qué semana del módulo sale, contada desde que la persona lo
 * paga. `abreEn` es la excepción: una fecha fija del calendario, para cuando
 * un grupo avanza junto. Mandar `abreEn: null` la quita y devuelve la clase
 * al ritmo por semanas, así que esa clave se mira por presencia y no por
 * valor.
 */
export async function PATCH(request: Request, { params }: Context) {
  if (!(await guardiaAdmin()).permitido) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 })
  }

  const { id } = await params
  if (!UUID.test(id)) {
    return NextResponse.json({ error: 'Identificador inválido.' }, { status: 400 })
  }

  let body: {
    titulo?: string
    descripcion?: string
    precioCop?: number
    publicada?: boolean
    semana?: number
    abreEn?: string | null
  }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Petición inválida.' }, { status: 400 })
  }

  if (body.semana != null && (!Number.isInteger(body.semana) || body.semana < 1 || body.semana > 52)) {
    return NextResponse.json({ error: 'La semana va de 1 a 52.' }, { status: 400 })
  }

  if (body.precioCop != null && (!Number.isFinite(body.precioCop) || body.precioCop < 0)) {
    return NextResponse.json({ error: 'El precio no puede ser negativo.' }, { status: 400 })
  }

  if (body.abreEn != null && !FECHA.test(body.abreEn)) {
    return NextResponse.json({ error: 'La fecha debe ser AAAA-MM-DD.' }, { status: 400 })
  }

  const tocaFecha = 'abreEn' in body

  try {
    const filas = await db()`
      update clases set
        titulo      = coalesce(${body.titulo?.trim() || null}, titulo),
        descripcion = coalesce(${body.descripcion?.trim() ?? null}, descripcion),
        precio_cop  = coalesce(${body.precioCop ?? null}::integer, precio_cop),
        publicada   = coalesce(${body.publicada ?? null}::boolean, publicada),
        semana      = coalesce(${body.semana ?? null}::smallint, semana),
        abre_en     = case when ${tocaFecha} then ${body.abreEn ?? null}::date else abre_en end,
        updated_at  = now()
      where id = ${id}::uuid
      returning id, publicada
    `

    if (filas.length === 0) {
      return NextResponse.json({ error: 'Esa clase ya no existe.' }, { status: 404 })
    }

    return NextResponse.json({ ok: true, publicada: filas[0].publicada })
  } catch (error) {
    console.error('[admin/clase] falló:', (error as Error).message)
    return NextResponse.json({ error: 'No se pudo guardar la clase.' }, { status: 502 })
  }
}
