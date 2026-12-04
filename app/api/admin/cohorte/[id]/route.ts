import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { guardiaAdmin } from '@/lib/guardia'
import { UUID } from '@/lib/admin-storage'
import type { EstadoCohorte } from '@/lib/inscripciones'

type Context = { params: Promise<{ id: string }> }

const ESTADOS: EstadoCohorte[] = ['borrador', 'inscripciones', 'en_curso', 'cerrada']
const FECHA = /^\d{4}-\d{2}-\d{2}$/

type Payload = {
  nombre?: string
  descripcion?: string
  estado?: string
  precioCop?: number | null
  cupo?: number | null
  datosPago?: string
  fechaInicio?: string | null
  fechaFin?: string | null
}

/**
 * Editar una promoción: precio, cupo, fechas, dónde consignar y si está
 * abierta.
 *
 * Todos los campos van en la misma sentencia con `coalesce(valor, columna)`:
 * lo que no venga en la petición se queda como estaba. Así el formulario
 * puede mandar solo el estado cuando el administrador pulsa "abrir
 * inscripciones" sin tener que reenviar el resto y pisar algo sin querer.
 *
 * Las excepciones son cupo, precio y fechas, donde null es un valor con
 * significado propio —"sin cupo", "gratis", "sin fecha"—. Para esos se mira
 * si la clave viene en el cuerpo, no si trae valor.
 */
export async function PATCH(request: Request, { params }: Context) {
  if (!(await guardiaAdmin()).permitido) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 })
  }

  const { id } = await params
  if (!UUID.test(id)) {
    return NextResponse.json({ error: 'Identificador inválido.' }, { status: 400 })
  }

  let body: Payload
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Petición inválida.' }, { status: 400 })
  }

  if (body.estado !== undefined && !ESTADOS.includes(body.estado as EstadoCohorte)) {
    return NextResponse.json({ error: 'Ese estado no existe.' }, { status: 400 })
  }

  for (const [clave, valor] of [
    ['fechaInicio', body.fechaInicio],
    ['fechaFin', body.fechaFin],
  ] as const) {
    if (valor != null && !FECHA.test(valor)) {
      return NextResponse.json({ error: `La ${clave} debe ser AAAA-MM-DD.` }, { status: 400 })
    }
  }

  if (body.precioCop != null && (!Number.isFinite(body.precioCop) || body.precioCop < 0)) {
    return NextResponse.json({ error: 'El precio no puede ser negativo.' }, { status: 400 })
  }

  if (body.cupo != null && (!Number.isInteger(body.cupo) || body.cupo < 1)) {
    return NextResponse.json({ error: 'El cupo tiene que ser al menos 1.' }, { status: 400 })
  }

  const tocaPrecio = 'precioCop' in body
  const tocaCupo = 'cupo' in body
  const tocaInicio = 'fechaInicio' in body
  const tocaFin = 'fechaFin' in body

  try {
    const filas = await db()`
      update cohortes set
        nombre      = coalesce(${body.nombre?.trim() || null}, nombre),
        descripcion = coalesce(${body.descripcion?.trim() ?? null}, descripcion),
        estado      = coalesce(${body.estado ?? null}, estado),
        datos_pago  = coalesce(${body.datosPago?.trim() ?? null}, datos_pago),
        precio_cop  = case when ${tocaPrecio} then ${body.precioCop ?? null}::integer else precio_cop end,
        cupo        = case when ${tocaCupo} then ${body.cupo ?? null}::smallint else cupo end,
        fecha_inicio = case when ${tocaInicio} then ${body.fechaInicio ?? null}::date else fecha_inicio end,
        fecha_fin    = case when ${tocaFin} then ${body.fechaFin ?? null}::date else fecha_fin end,
        updated_at  = now()
      where id = ${id}::uuid
      returning id, estado
    `

    if (filas.length === 0) {
      return NextResponse.json({ error: 'Esa promoción ya no existe.' }, { status: 404 })
    }

    return NextResponse.json({ ok: true, estado: filas[0].estado })
  } catch (error) {
    console.error('[admin/cohorte] falló:', (error as Error).message)
    return NextResponse.json({ error: 'No se pudo guardar la promoción.' }, { status: 502 })
  }
}
