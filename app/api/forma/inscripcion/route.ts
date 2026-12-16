import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { usuarioActual } from '@/lib/sesion'
import { borrarDelBucket, UUID } from '@/lib/admin-storage'
import { BUCKET_PRIVADO } from '@/lib/storage'
import { isAllowedComprobante } from '@/lib/media'
import { buscarCupon, devolverCupon, gastarCupon } from '@/lib/cupones'
import { formatearPesos } from '@/lib/inscripciones'

/** Solo rutas con la forma que genera /api/forma/comprobante-url. */
const RUTA_COMPROBANTE = /^comprobantes\/\d{4}\/[0-9a-f-]{36}\.[a-z0-9]{2,5}$/i

type Payload = {
  /** Una o varias escuelas, pagadas con el mismo comprobante. */
  cohorteIds?: string[]
  /** Como llegaba antes: lo siguen mandando las pestañas que quedaron abiertas. */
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

  const { comprobantePath } = body
  const pedidas: unknown[] = Array.isArray(body.cohorteIds) ? body.cohorteIds : [body.cohorteId]
  const cohorteIds = [...new Set(pedidas)].filter(
    (id): id is string => typeof id === 'string' && UUID.test(id),
  )

  if (cohorteIds.length === 0 || cohorteIds.length !== new Set(pedidas).size || cohorteIds.length > 20) {
    return NextResponse.json({ error: 'Elige al menos una escuela.' }, { status: 400 })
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

    const rechazar = async (error: string, status = 409) => {
      await borrarDelBucket([comprobantePath], BUCKET_PRIVADO)
      return NextResponse.json({ error }, { status })
    }

    // Se vuelven a mirar las cohortes en el servidor aunque la pantalla ya solo
    // ofrezca las abiertas: entre que se pintó la lista y se pulsó el botón
    // pueden haber cerrado las inscripciones o haberse llenado el cupo.
    //
    // O entran todas o no entra ninguna: el comprobante es uno solo, y dejar
    // media solicitud obligaría a la persona a adivinar cuál faltó.
    const cohortes = await sql`
      select
        c.id, c.estado, c.cupo, e.nombre as escuela,
        (select count(*) from inscripciones i
          where i.cohorte_id = c.id and i.estado = 'aprobada') as inscritos,
        exists (select 1 from inscripciones i
          where i.cohorte_id = c.id and i.usuario_id = ${usuario.id}::uuid
            and i.estado in ('pendiente', 'aprobada')) as ya_pedida
      from cohortes c
      join escuelas e on e.id = c.escuela_id
      where c.id = any(${cohorteIds}::uuid[])
      order by e.orden
    `

    if (cohortes.length !== cohorteIds.length) {
      return rechazar('Una de esas escuelas ya no existe. Recarga la página.', 404)
    }

    for (const cohorte of cohortes) {
      // Las cuatro escuelas se pueden elegir siempre (ver getCohortesParaInscribirse):
      // solo una promoción cerrada deja de recibir gente.
      if (cohorte.estado === 'cerrada') {
        return rechazar(`Las inscripciones de ${cohorte.escuela} están cerradas.`)
      }
      if (cohorte.ya_pedida) {
        return rechazar(`Ya tienes una solicitud para ${cohorte.escuela}. Mírala en tu aula.`)
      }
      if (cohorte.cupo != null && Number(cohorte.inscritos) >= Number(cohorte.cupo)) {
        return rechazar(`${cohorte.escuela} ya llenó el cupo.`)
      }
    }

    // El cupón vale para UNA promoción, que tiene que estar entre las elegidas.
    // Se gasta antes de guardar: si la inscripción no llega a guardarse, se
    // devuelve el uso.
    let cupon: Awaited<ReturnType<typeof buscarCupon>> = null
    if (body.cupon?.trim()) {
      cupon = await buscarCupon(body.cupon)
      if (!cupon) return rechazar('Ese cupón no existe, ya se agotó o venció.')
      if (!cohorteIds.includes(cupon.cohorteId)) {
        return rechazar(`Ese cupón es para ${cupon.escuelaNombre}.`)
      }
      if (!(await gastarCupon(cupon.id))) return rechazar('Ese cupón se acaba de agotar.')
    }
    const cuponId = cupon?.id ?? null
    cuponGastado = cuponId
    const cuponPct = cupon?.descuentoPct ?? null
    const cuponCohorte = cupon?.cohorteId ?? null

    const monto = Number.isFinite(body.montoCop) ? Math.round(body.montoCop!) : null
    const varias = cohortes.length > 1
    // Con varias escuelas lo que la persona escribe es el TOTAL. Ponerlo en cada
    // pago lo contaría varias veces, así que va en el concepto y no en el monto.
    const concepto = varias
      ? `Matrícula, un solo pago${monto ? ` de ${formatearPesos(monto)}` : ''} por ${cohortes.map((c) => c.escuela).join(', ')}`
      : 'Matrícula'
    const notaCupon = cupon ? ` (cupón ${cupon.codigo}, -${cupon.descuentoPct}%)` : ''

    // El comprobante de la inscripción es la MATRÍCULA. Los módulos se pagan
    // al terminarlos, desde el aula (ver /api/forma/pago-modulo).
    //
    // Inscripciones y pagos en una sola sentencia: si el pago fallara por separado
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
        select ${usuario.id}::uuid, elegida.id, 'pendiente', 'comprobante',
          case when elegida.id = ${cuponCohorte}::uuid then ${cuponId}::uuid end,
          case when elegida.id = ${cuponCohorte}::uuid then ${cuponPct}::smallint end
        from unnest(${cohorteIds}::uuid[]) as elegida(id)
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
        returning id, cohorte_id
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
        ${varias ? null : monto}::int,
        ${body.metodo?.trim() || null},
        ${body.referencia?.trim() || null},
        ${concepto}::text || case when nueva.cohorte_id = ${cuponCohorte}::uuid then ${notaCupon}::text else '' end,
        'matricula'
      from nueva
      returning inscripcion_id, (select cohorte_id from nueva where nueva.id = inscripcion_id) as cohorte_id
    `

    if (filas.length === 0) {
      if (cuponId) await devolverCupon(cuponId)
      await borrarDelBucket([comprobantePath], BUCKET_PRIVADO)
      return NextResponse.json(
        { error: 'Ya tienes una solicitud para esa escuela. Mírala en tu aula.' },
        { status: 409 },
      )
    }

    // Otra pestaña se adelantó justo con la escuela del cupón: el uso no sirvió.
    if (cuponId && !filas.some((f) => f.cohorte_id === cuponCohorte)) await devolverCupon(cuponId)

    return NextResponse.json({ ok: true, inscripciones: filas.map((f) => f.inscripcion_id) }, { status: 201 })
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
