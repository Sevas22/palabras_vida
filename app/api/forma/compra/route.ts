import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { usuarioActual } from '@/lib/sesion'
import { borrarDelBucket, UUID } from '@/lib/admin-storage'
import { BUCKET_PRIVADO } from '@/lib/storage'
import { isAllowedComprobante } from '@/lib/media'

/** Solo rutas con la forma que genera /api/forma/comprobante-url. */
const RUTA_COMPROBANTE = /^comprobantes\/\d{4}\/[0-9a-f-]{36}\.[a-z0-9]{2,5}$/i

type Payload = {
  moduloId?: string
  comprobantePath?: string
  comprobanteMime?: string
  comprobanteBytes?: number
  montoCop?: number
  metodo?: string
  referencia?: string
}

/**
 * Comprar un módulo suelto, del 2 al 10.
 *
 * El primero no pasa por aquí: ese es el comprobante de la inscripción, y lo
 * crea /api/forma/inscripcion. Aquí entra quien ya es alumno y va a por el
 * siguiente.
 *
 * El pago nace 'pendiente' y no abre nada. Lo que abre el módulo es que el
 * administrador apruebe ese pago, en /api/admin/pago/[id].
 */
export async function POST(request: Request) {
  const usuario = await usuarioActual()
  if (!usuario) {
    return NextResponse.json({ error: 'Necesitas iniciar sesión.' }, { status: 401 })
  }

  let body: Payload
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Petición inválida.' }, { status: 400 })
  }

  const { moduloId, comprobantePath } = body

  if (!moduloId || !UUID.test(moduloId)) {
    return NextResponse.json({ error: 'Elige el módulo que vas a pagar.' }, { status: 400 })
  }
  if (!comprobantePath || !RUTA_COMPROBANTE.test(comprobantePath)) {
    return NextResponse.json({ error: 'Sube el comprobante de pago.' }, { status: 400 })
  }
  if (body.comprobanteMime && !isAllowedComprobante(body.comprobanteMime)) {
    return NextResponse.json({ error: 'Ese tipo de archivo no sirve como comprobante.' }, { status: 415 })
  }

  const limpiar = async () => borrarDelBucket([comprobantePath], BUCKET_PRIVADO)

  try {
    const sql = db()

    // Una sola consulta responde las tres preguntas que importan: que el
    // módulo exista y esté publicado, que la persona sea alumna de esa
    // escuela, y que no lo tenga ya —comprado o pendiente de revisión—.
    const filas = await sql`
      select
        m.id,
        m.numero,
        m.publicado,
        i.id as inscripcion_id,
        (select 1 from accesos a
          where a.usuario_id = ${usuario.id}::uuid and a.modulo_id = m.id) as ya_lo_tiene,
        (select 1 from pagos p
          join inscripciones i2 on i2.id = p.inscripcion_id
          where i2.usuario_id = ${usuario.id}::uuid
            and p.modulo_id = m.id
            and p.estado = 'pendiente') as ya_pago
      from modulos m
      join cohortes co on co.escuela_id = m.escuela_id
      join inscripciones i on i.cohorte_id = co.id
        and i.usuario_id = ${usuario.id}::uuid
        and i.estado = 'aprobada'
      where m.id = ${moduloId}::uuid
      limit 1
    `

    if (filas.length === 0) {
      await limpiar()
      return NextResponse.json(
        { error: 'Ese módulo no es de una escuela en la que estés inscrito.' },
        { status: 403 },
      )
    }

    const modulo = filas[0]

    if (!modulo.publicado) {
      await limpiar()
      return NextResponse.json({ error: 'Ese módulo todavía no está abierto.' }, { status: 409 })
    }
    if (modulo.ya_lo_tiene) {
      await limpiar()
      return NextResponse.json({ error: 'Ya tienes ese módulo abierto.' }, { status: 409 })
    }
    if (modulo.ya_pago) {
      await limpiar()
      return NextResponse.json(
        { error: 'Ya enviaste el pago de ese módulo. Está en revisión.' },
        { status: 409 },
      )
    }

    const creado = await sql`
      insert into pagos (
        inscripcion_id, comprobante_path, comprobante_mime, comprobante_bytes,
        monto_cop, metodo, referencia, concepto, modulo_id
      )
      values (
        ${modulo.inscripcion_id}::uuid,
        ${comprobantePath},
        ${body.comprobanteMime ?? null},
        ${body.comprobanteBytes ?? null},
        ${Number.isFinite(body.montoCop) ? Math.round(body.montoCop!) : null},
        ${body.metodo?.trim() || null},
        ${body.referencia?.trim() || null},
        ${`Módulo ${modulo.numero}`},
        ${moduloId}::uuid
      )
      returning id
    `

    return NextResponse.json({ ok: true, pagoId: creado[0].id }, { status: 201 })
  } catch (error) {
    console.error('[forma/compra] falló:', (error as Error).message)
    await limpiar()
    return NextResponse.json(
      { error: 'No se pudo registrar el pago. Inténtalo de nuevo.' },
      { status: 502 },
    )
  }
}
