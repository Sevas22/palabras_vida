import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { usuarioActual } from '@/lib/sesion'
import { borrarDelBucket, UUID } from '@/lib/admin-storage'
import { BUCKET_PRIVADO } from '@/lib/storage'
import { isAllowedComprobante } from '@/lib/media'
import { getModulosParaUsuario } from '@/lib/queries'
import { puedePagar } from '@/lib/progreso'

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
 * Pagar un módulo TERMINADO.
 *
 * Solo se acepta cuando la persona completó todas sus clases y no tiene ya
 * un pago en revisión o aprobado de ese módulo. El pago nace 'pendiente': el
 * alumno ve «Estamos comprobando tu pago» hasta que el administrador lo
 * apruebe, y entonces se le abre el módulo siguiente.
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

  const limpiar = () => borrarDelBucket([comprobantePath], BUCKET_PRIVADO)

  // La misma regla que pinta el aula decide si se acepta el pago.
  const modulo = (await getModulosParaUsuario(usuario.id)).find((m) => m.id === moduloId)

  if (!modulo || !modulo.estado) {
    await limpiar()
    return NextResponse.json(
      { error: 'Ese módulo no es de una escuela en la que estés inscrito.' },
      { status: 403 },
    )
  }

  if (!puedePagar(modulo.estado)) {
    await limpiar()
    const mensaje =
      modulo.estado === 'pago_en_revision'
        ? 'Ya enviaste el pago de este módulo. Lo estamos comprobando.'
        : modulo.estado === 'pagado'
          ? 'Este módulo ya está pagado.'
          : 'Primero termina todas las clases del módulo.'
    return NextResponse.json({ error: mensaje }, { status: 409 })
  }

  try {
    const sql = db()

    const creado = await sql`
      insert into pagos (
        inscripcion_id, tipo, comprobante_path, comprobante_mime, comprobante_bytes,
        monto_cop, metodo, referencia, concepto, modulo_id
      )
      select
        i.id,
        'modulo',
        ${comprobantePath},
        ${body.comprobanteMime ?? null},
        ${body.comprobanteBytes ?? null},
        ${Number.isFinite(body.montoCop) ? Math.round(body.montoCop!) : modulo.precio_cop},
        ${body.metodo?.trim() || null},
        ${body.referencia?.trim() || null},
        ${`Módulo ${modulo.numero}`},
        ${moduloId}::uuid
      from inscripciones i
      join cohortes co on co.id = i.cohorte_id
      where i.usuario_id = ${usuario.id}::uuid
        and i.estado = 'aprobada'
        and co.escuela_id = ${modulo.escuela_id}::uuid
      limit 1
      returning id
    `

    if (creado.length === 0) {
      await limpiar()
      return NextResponse.json({ error: 'No encontramos tu inscripción.' }, { status: 409 })
    }

    return NextResponse.json({ ok: true, pagoId: creado[0].id }, { status: 201 })
  } catch (error) {
    await limpiar()
    const { code } = error as { code?: string }
    if (code === '23505') {
      return NextResponse.json(
        { error: 'Ya enviaste el pago de este módulo. Lo estamos comprobando.' },
        { status: 409 },
      )
    }
    console.error('[forma/pago-modulo] falló:', (error as Error).message)
    return NextResponse.json(
      { error: 'No se pudo registrar el pago. Inténtalo de nuevo.' },
      { status: 502 },
    )
  }
}
