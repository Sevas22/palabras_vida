import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { guardiaAdmin } from '@/lib/guardia'
import { abrirSiguienteModulo } from '@/lib/acceso'
import { UUID } from '@/lib/admin-storage'

type Context = { params: Promise<{ id: string }> }

const ESTADOS = ['aprobado', 'rechazado', 'pendiente'] as const
type EstadoPago = (typeof ESTADOS)[number]

/**
 * Aprobar o rechazar el pago de un módulo.
 *
 * Los módulos se pagan al TERMINARLOS. Así que aprobar el pago del módulo N
 * no abre el N —ya lo estudió— sino el N+1. Rechazarlo retira lo que ese
 * pago hubiera abierto, y la persona vuelve a ver el botón de enviar su
 * comprobante con el motivo del rechazo.
 *
 * La matrícula no pasa por aquí: se decide junto con su inscripción en
 * /api/admin/inscripcion/[id].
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
      where i.id = p.inscripcion_id
        and p.id = ${id}::uuid
        and p.tipo = 'modulo'
      returning p.id, p.modulo_id, i.usuario_id
    `

    if (filas.length === 0) {
      return NextResponse.json({ error: 'Ese pago ya no existe.' }, { status: 404 })
    }

    const pago = filas[0]
    let abierto: number | null = null

    if (estado === 'aprobado' && pago.modulo_id) {
      abierto = await abrirSiguienteModulo(pago.usuario_id as string, pago.modulo_id as string, {
        pagoId: pago.id as string,
        otorgadoPor: usuario?.id ?? null,
      })
    }

    if (estado !== 'aprobado') {
      await sql`delete from accesos where via = 'pago' and pago_id = ${id}::uuid`
    }

    return NextResponse.json({ ok: true, estado, moduloAbierto: abierto })
  } catch (error) {
    console.error('[admin/pago] falló:', (error as Error).message)
    return NextResponse.json({ error: 'No se pudo guardar el cambio.' }, { status: 502 })
  }
}
