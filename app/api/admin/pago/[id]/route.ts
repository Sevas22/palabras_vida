import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { guardiaAdmin } from '@/lib/guardia'
import { otorgarModulo } from '@/lib/acceso'
import { UUID } from '@/lib/admin-storage'

type Context = { params: Promise<{ id: string }> }

const ESTADOS = ['aprobado', 'rechazado', 'pendiente'] as const
type EstadoPago = (typeof ESTADOS)[number]

/**
 * Aprobar o rechazar el pago de un módulo suelto.
 *
 * Distinto de aprobar la inscripción: aquella decide si la persona es alumna
 * de la escuela, esto decide si se le abre un módulo concreto. Alguien
 * inscrito desde hace meses puede traer el pago del módulo 7 y no hay nada
 * que revisar sobre su matrícula.
 *
 * Aprobar abre el módulo; rechazar retira lo que ese pago hubiera abierto.
 */
export async function PATCH(request: Request, { params }: Context) {
  const { permitido, usuario } = await guardiaAdmin()
  if (!permitido) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 })
  }

  const { id } = await params
  if (!UUID.test(id)) {
    return NextResponse.json({ error: 'Identificador inválido.' }, { status: 400 })
  }

  let body: { estado?: string; nota?: string }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Petición inválida.' }, { status: 400 })
  }

  const estado = body.estado as EstadoPago
  if (!ESTADOS.includes(estado)) {
    return NextResponse.json({ error: 'Ese estado no existe.' }, { status: 400 })
  }

  const nota = body.nota?.trim() || null
  if (estado === 'rechazado' && !nota) {
    return NextResponse.json(
      { error: 'Escribe por qué se rechaza: es lo que verá la persona.' },
      { status: 400 },
    )
  }

  try {
    const sql = db()

    const filas = await sql`
      update pagos p
      set estado = ${estado},
          nota = coalesce(${nota}, p.nota),
          revisado_por = ${usuario?.id ?? null}::uuid,
          revisado_en = now(),
          updated_at = now()
      from inscripciones i
      where i.id = p.inscripcion_id and p.id = ${id}::uuid
      returning p.id, p.modulo_id, i.usuario_id
    `

    if (filas.length === 0) {
      return NextResponse.json({ error: 'Ese pago ya no existe.' }, { status: 404 })
    }

    const pago = filas[0]

    if (estado === 'aprobado' && pago.modulo_id) {
      await otorgarModulo(pago.usuario_id as string, pago.modulo_id as string, {
        via: 'pago',
        pagoId: pago.id as string,
        otorgadoPor: usuario?.id ?? null,
      })
    }

    if (estado !== 'aprobado') {
      await sql`delete from accesos where via = 'pago' and pago_id = ${id}::uuid`
    }

    return NextResponse.json({ ok: true, estado })
  } catch (error) {
    console.error('[admin/pago] falló:', (error as Error).message)
    return NextResponse.json({ error: 'No se pudo guardar el cambio.' }, { status: 502 })
  }
}
