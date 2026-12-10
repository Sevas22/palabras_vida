import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { usuarioActual } from '@/lib/sesion'
import { borrarDelBucket, UUID } from '@/lib/admin-storage'
import { BUCKET_PRIVADO } from '@/lib/storage'
import { isAllowedComprobante } from '@/lib/media'
import { buscarCupon, devolverCupon, gastarCupon } from '@/lib/cupones'

/** Solo rutas con la forma que genera /api/forma/comprobante-url. */
const RUTA_COMPROBANTE = /^comprobantes\/\d{4}\/[0-9a-f-]{36}\.[a-z0-9]{2,5}$/i

type Payload = {
  cohorteId?: string
  comprobantePath?: string
  comprobanteMime?: string
  comprobanteBytes?: number
  montoCop?: number
  metodo?: string
  referencia?: string
  /** Cupón de descuento sobre la matrícula, si la persona tiene uno. */
  cupon?: string
}

function esDuplicado(error: unknown) {
  const { code, message } = error as { code?: string; message?: string }
  return code === '23505' || /duplicate key|unique constraint/i.test(message ?? '')
}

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

  const { cohorteId, comprobantePath } = body

  if (!cohorteId || !UUID.test(cohorteId)) {
    return NextResponse.json({ error: 'Elige la escuela a la que te inscribes.' }, { status: 400 })
  }
  if (!comprobantePath || !RUTA_COMPROBANTE.test(comprobantePath)) {
    return NextResponse.json({ error: 'Sube el comprobante de pago.' }, { status: 400 })
  }
  if (body.comprobanteMime && !isAllowedComprobante(body.comprobanteMime)) {
    return NextResponse.json({ error: 'Ese tipo de archivo no sirve como comprobante.' }, { status: 415 })
  }

  // Fuera del try para poder devolver el uso si algo falla después de gastarlo.
  let cuponGastado: string | null = null

  try {
    const sql = db()

    // Se vuelve a mirar la cohorte en el servidor aunque la pantalla ya solo
    // ofrezca las abiertas: entre que se pintó la lista y se pulsó el botón
    // pueden haber cerrado las inscripciones o haberse llenado el cupo.
    const cohortes = await sql`
      select
        c.id, c.estado, c.cupo, c.escuela_id,
        (select count(*) from inscripciones i
          where i.cohorte_id = c.id and i.estado = 'aprobada') as inscritos
      from cohortes c
      where c.id = ${cohorteId}::uuid
      limit 1
    `

    if (cohortes.length === 0) {
      return NextResponse.json({ error: 'Esa escuela ya no existe.' }, { status: 404 })
    }

    const cohorte = cohortes[0]
    // Las cuatro escuelas se pueden elegir siempre (ver getCohortesParaInscribirse):
    // solo una promoción cerrada deja de recibir gente.
    if (cohorte.estado === 'cerrada') {
      await borrarDelBucket([comprobantePath], BUCKET_PRIVADO)
      return NextResponse.json(
        { error: 'Las inscripciones de esa escuela están cerradas.' },
        { status: 409 },
      )
    }

    const cupo = cohorte.cupo == null ? null : Number(cohorte.cupo)
    if (cupo != null && Number(cohorte.inscritos) >= cupo) {
      await borrarDelBucket([comprobantePath], BUCKET_PRIVADO)
      return NextResponse.json({ error: 'Esa escuela ya llenó el cupo.' }, { status: 409 })
    }

    // El cupón se valida contra ESTA promoción y se gasta antes de guardar:
    // si la inscripción no llega a guardarse, se devuelve el uso.
    let cupon: Awaited<ReturnType<typeof buscarCupon>> = null
    if (body.cupon?.trim()) {
      cupon = await buscarCupon(body.cupon)
      if (!cupon || cupon.cohorteId !== cohorteId) {
        await borrarDelBucket([comprobantePath], BUCKET_PRIVADO)
        return NextResponse.json(
          { error: cupon ? `Ese cupón es para ${cupon.escuelaNombre}.` : "Ese cupón no existe, ya se agotó o venció." },
          { status: 409 },
        )
      }
      if (!(await gastarCupon(cupon.id))) {
        await borrarDelBucket([comprobantePath], BUCKET_PRIVADO)
        return NextResponse.json({ error: "Ese cupón se acaba de agotar." }, { status: 409 })
      }
    }
    const cuponId = cupon?.id ?? null
    cuponGastado = cuponId
    const cuponPct = cupon?.descuentoPct ?? null

    // El comprobante de la inscripción es la MATRÍCULA. Los módulos se pagan
    // al terminarlos, desde el aula (ver /api/forma/pago-modulo).
    //
    // Las dos filas en una sola sentencia: si el pago fallara por separado
    // quedaría una inscripción sin comprobante, que el administrador vería
    // como una solicitud vacía sin saber qué pasó.
    //
    // El `on conflict` es lo que deja volver a intentarlo a quien rechazaron
    // por una foto borrosa: su fila revive como pendiente. Si la solicitud
    // sigue viva —pendiente o aprobada—, el `where` no deja tocarla y la
    // sentencia no devuelve nada, que es por donde sale el 409 de abajo.
    const filas = await sql`
      with nueva as (
        insert into inscripciones (usuario_id, cohorte_id, estado, via, codigo_id, descuento_pct)
        values (${usuario.id}::uuid, ${cohorteId}::uuid, 'pendiente', 'comprobante', ${cuponId}::uuid, ${cuponPct}::smallint)
        on conflict (usuario_id, cohorte_id) do update
          set estado = 'pendiente',
              via = 'comprobante',
              codigo_id = excluded.codigo_id,
              descuento_pct = excluded.descuento_pct,
              motivo_rechazo = null,
              revisada_por = null,
              revisada_en = null,
              updated_at = now()
          where inscripciones.estado in ('rechazada', 'cancelada')
        returning id
      )
      insert into pagos (
        inscripcion_id, comprobante_path, comprobante_mime, comprobante_bytes,
        monto_cop, metodo, referencia, concepto, tipo
      )
      select
        nueva.id,
        ${comprobantePath},
        ${body.comprobanteMime ?? null},
        ${body.comprobanteBytes ?? null},
        ${Number.isFinite(body.montoCop) ? Math.round(body.montoCop!) : null},
        ${body.metodo?.trim() || null},
        ${body.referencia?.trim() || null},
        ${cupon ? `Matrícula (cupón ${cupon.codigo}, -${cupon.descuentoPct}%)` : 'Matrícula'},
        'matricula'
      from nueva
      returning inscripcion_id
    `

    if (filas.length === 0) {
      if (cuponId) await devolverCupon(cuponId)
      await borrarDelBucket([comprobantePath], BUCKET_PRIVADO)
      return NextResponse.json(
        { error: 'Ya tienes una solicitud para esa escuela. Mírala en tu aula.' },
        { status: 409 },
      )
    }

    return NextResponse.json({ ok: true, inscripcionId: filas[0].inscripcion_id }, { status: 201 })
  } catch (error) {
    if (cuponGastado) await devolverCupon(cuponGastado).catch(() => {})
    if (esDuplicado(error)) {
      // El comprobante subido ya no tiene fila que lo represente.
      await borrarDelBucket([comprobantePath], BUCKET_PRIVADO)
      return NextResponse.json(
        { error: 'Ya tienes una solicitud para esa escuela. Mírala en tu aula.' },
        { status: 409 },
      )
    }

    console.error('[forma/inscripcion] falló:', (error as Error).message)
    await borrarDelBucket([comprobantePath], BUCKET_PRIVADO)
    return NextResponse.json(
      { error: 'No se pudo registrar la inscripción. Inténtalo de nuevo.' },
      { status: 502 },
    )
  }
}
