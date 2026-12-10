import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { guardiaAdmin } from '@/lib/guardia'
import { abrirSiguienteModulo } from '@/lib/acceso'
import { UUID } from '@/lib/admin-storage'

type Cuerpo = {
  usuarioId?: unknown
  moduloId?: unknown
  metodo?: unknown
  montoCop?: unknown
  nota?: unknown
}

/**
 * Registrar a mano el pago de un módulo: el que pagó en efectivo en la
 * iglesia, la beca, el que consignó y mandó el recibo por WhatsApp.
 *
 * Queda como un pago aprobado sin comprobante —para que el historial diga
 * quién pagó qué y cómo— y abre el módulo siguiente igual que aprobar un
 * comprobante subido desde el aula.
 */
export async function POST(request: Request) {
  const { permitido, usuario } = await guardiaAdmin()
  if (!permitido) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 })
  }

  let cuerpo: Cuerpo
  try {
    cuerpo = await request.json()
  } catch {
    return NextResponse.json({ error: 'Petición inválida.' }, { status: 400 })
  }

  const { usuarioId, moduloId } = cuerpo
  if (typeof usuarioId !== 'string' || !UUID.test(usuarioId)) {
    return NextResponse.json({ error: 'Petición inválida.' }, { status: 400 })
  }
  if (typeof moduloId !== 'string' || !UUID.test(moduloId)) {
    return NextResponse.json({ error: 'Petición inválida.' }, { status: 400 })
  }

  const metodo = typeof cuerpo.metodo === 'string' ? cuerpo.metodo.trim().slice(0, 60) : ''
  const nota = typeof cuerpo.nota === 'string' ? cuerpo.nota.trim().slice(0, 300) : ''
  const monto =
    typeof cuerpo.montoCop === 'number' && Number.isFinite(cuerpo.montoCop)
      ? Math.max(0, Math.round(cuerpo.montoCop))
      : null

  try {
    const sql = db()

    const filas = await sql`
      select m.numero, m.precio_cop, i.id as inscripcion_id,
        exists (
          select 1 from pagos p
          where p.inscripcion_id = i.id
            and p.modulo_id = m.id
            and p.estado <> 'rechazado'
        ) as ya_hay_pago
      from modulos m
      join cohortes co on co.escuela_id = m.escuela_id
      join inscripciones i on i.cohorte_id = co.id
        and i.usuario_id = ${usuarioId}::uuid
        and i.estado = 'aprobada'
      where m.id = ${moduloId}::uuid
      limit 1
    `

    if (filas.length === 0) {
      return NextResponse.json(
        { error: 'Esa persona no tiene una inscripción aprobada en esa escuela.' },
        { status: 409 },
      )
    }

    const fila = filas[0]
    if (fila.ya_hay_pago) {
      return NextResponse.json(
        { error: 'Ese módulo ya tiene un pago en revisión o aprobado. Revísalo en la lista de pagos.' },
        { status: 409 },
      )
    }

    const creado = await sql`
      insert into pagos (
        inscripcion_id, tipo, modulo_id, concepto, monto_cop, metodo, nota,
        estado, revisado_por, revisado_en
      )
      values (
        ${fila.inscripcion_id}::uuid,
        'modulo',
        ${moduloId}::uuid,
        ${`Módulo ${fila.numero}`},
        ${monto ?? Number(fila.precio_cop)},
        ${metodo || 'Registrado por la escuela'},
        ${nota || null},
        'aprobado',
        ${usuario?.id ?? null}::uuid,
        now()
      )
      returning id
    `

    const abierto = await abrirSiguienteModulo(usuarioId, moduloId, {
      pagoId: creado[0].id as string,
      otorgadoPor: usuario?.id ?? null,
    })

    return NextResponse.json({ ok: true, moduloAbierto: abierto }, { status: 201 })
  } catch (error) {
    console.error('[admin/pago-manual] falló:', (error as Error).message)
    return NextResponse.json({ error: 'No se pudo registrar el pago.' }, { status: 502 })
  }
}
