import { NextResponse } from 'next/server'
import { clasesDeUnaEscuela, nombreDeClases } from '@/lib/acceso'
import { UUID } from '@/lib/admin-storage'
import { db } from '@/lib/db'
import { guardiaAdmin } from '@/lib/guardia'

/**
 * Abrir clases sueltas a quien ya está en la escuela, dejando constancia del
 * pago. Es para el que paga por clases: cada vez que paga, se le abren más.
 *
 * El pago no lleva `modulo_id`: un pago aprobado con módulo significa "pagó
 * el módulo entero", y aquí solo pagó unas clases.
 */
export async function POST(request: Request) {
  const { permitido, usuario } = await guardiaAdmin()
  if (!permitido) return NextResponse.json({ error: 'No autorizado.' }, { status: 401 })

  const cuerpo = await request.json().catch(() => null)
  const usuarioId = cuerpo?.usuarioId
  if (typeof usuarioId !== 'string' || !UUID.test(usuarioId)) {
    return NextResponse.json({ error: 'Petición inválida.' }, { status: 400 })
  }
  const metodo = typeof cuerpo.metodo === 'string' ? cuerpo.metodo.trim().slice(0, 60) : ''
  const monto = Number.isFinite(cuerpo.montoCop) ? Math.max(0, Math.round(cuerpo.montoCop)) : null

  try {
    const clases = await clasesDeUnaEscuela(cuerpo.clases)
    if (!clases) return NextResponse.json({ error: 'Elige al menos una clase.' }, { status: 400 })

    const sql = db()
    const ids = clases.map((c) => c.id)

    // Sin `on conflict`: si alguna ya estaba abierta —un doble clic, dos
    // encargados a la vez— falla todo junto y no queda un pago repetido.
    const filas = await sql`
      with pago as (
        insert into pagos (inscripcion_id, tipo, concepto, monto_cop, metodo, estado, revisado_por, revisado_en)
        select i.id, 'modulo', ${nombreDeClases(clases)},
          ${monto ?? clases.reduce((s, c) => s + c.precio_cop, 0)}::int,
          ${metodo || 'Registrado por la escuela'}, 'aprobado', ${usuario?.id ?? null}::uuid, now()
        from inscripciones i
        join cohortes co on co.id = i.cohorte_id
        where i.usuario_id = ${usuarioId}::uuid and i.estado = 'aprobada'
          and co.escuela_id = ${clases[0].escuela_id}::uuid
        order by i.created_at desc
        limit 1
        returning id
      )
      insert into accesos (usuario_id, clase_id, via, pago_id, otorgado_por)
      select ${usuarioId}::uuid, c, 'pago', pago.id, ${usuario?.id ?? null}::uuid
      from pago, unnest(${ids}::uuid[]) as c
      returning id
    `
    if (filas.length === 0) {
      return NextResponse.json(
        { error: 'Esa persona no tiene una inscripción aprobada en esa escuela.' },
        { status: 409 },
      )
    }

    const ocultas = clases.filter((c) => !c.visible).map((c) => c.numero)
    return NextResponse.json({
      ok: true,
      aviso:
        ocultas.length > 0
          ? `Sin publicar todavía: clase ${ocultas.join(', ')}. La verá cuando la publiques.`
          : null,
    })
  } catch (error) {
    if ((error as { code?: string }).code === '23505') {
      return NextResponse.json(
        { error: 'Alguna de esas clases ya estaba abierta. Actualiza la página.' },
        { status: 409 },
      )
    }
    console.error('[admin/clases] falló:', (error as Error).message)
    return NextResponse.json({ error: 'No se pudieron abrir las clases.' }, { status: 502 })
  }
}

/** Cerrar una clase abierta por error. El pago queda en el historial. */
export async function DELETE(request: Request) {
  if (!(await guardiaAdmin()).permitido) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 })
  }
  const cuerpo = await request.json().catch(() => null)
  const { usuarioId, claseId } = cuerpo ?? {}
  if (typeof usuarioId !== 'string' || !UUID.test(usuarioId) || typeof claseId !== 'string' || !UUID.test(claseId)) {
    return NextResponse.json({ error: 'Petición inválida.' }, { status: 400 })
  }
  try {
    await db()`
      delete from accesos where usuario_id = ${usuarioId}::uuid and clase_id = ${claseId}::uuid
    `
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('[admin/clases] no se pudo cerrar:', (error as Error).message)
    return NextResponse.json({ error: 'No se pudo cerrar la clase.' }, { status: 502 })
  }
}
