import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { guardiaAdmin } from '@/lib/guardia'
import { UUID } from '@/lib/admin-storage'

type Context = { params: Promise<{ id: string }> }

/**
 * Pasar una inscripción a otra escuela.
 *
 * Para quien marcó la escuela equivocada. Se mueve la misma inscripción, con
 * su estado y su comprobante, en vez de revocar una y crear otra: revocar le
 * mostraría a la persona un rechazo que nunca existió y perdería su pago.
 *
 * Lo que ya tenía abierto se abre igual en la escuela nueva (mismo módulo,
 * misma clase y misma fecha) y se cierra en la anterior.
 */
export async function PATCH(request: Request, { params }: Context) {
  if (!(await guardiaAdmin()).permitido) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 })
  }

  const { id } = await params
  const cuerpo = await request.json().catch(() => null)
  const slug = cuerpo?.escuela
  if (!UUID.test(id) || typeof slug !== 'string' || !slug) {
    return NextResponse.json({ error: 'Petición inválida.' }, { status: 400 })
  }

  try {
    const sql = db()

    const [actual] = await sql`
      select i.usuario_id, i.cohorte_id, e.id as escuela_id, e.nombre, e.slug,
        exists (
          select 1 from pagos p where p.inscripcion_id = i.id and p.tipo <> 'matricula'
        ) as con_pagos
      from inscripciones i
      join cohortes c on c.id = i.cohorte_id
      join escuelas e on e.id = c.escuela_id
      where i.id = ${id}::uuid
    `
    if (!actual) return NextResponse.json({ error: 'Esa inscripción ya no existe.' }, { status: 404 })
    if (actual.slug === slug) {
      return NextResponse.json({ error: `Ya está en ${actual.nombre}.` }, { status: 409 })
    }
    if (actual.con_pagos) {
      // Esos pagos son de módulos concretos de esta escuela: moverlos
      // cambiaría lo que dice el historial que se pagó.
      return NextResponse.json(
        { error: `Ya tiene pagos de módulos o clases en ${actual.nombre}, así que no se puede mover.` },
        { status: 409 },
      )
    }

    // La promoción abierta o en curso; si no hay, la más reciente.
    const [destino] = await sql`
      select e.id as escuela_id, e.nombre, co.id as cohorte_id,
        exists (
          select 1 from inscripciones i join cohortes c on c.id = i.cohorte_id
          where i.usuario_id = ${actual.usuario_id}::uuid and c.escuela_id = e.id
        ) as ya_inscrito
      from escuelas e
      join cohortes co on co.escuela_id = e.id
      where e.slug = ${slug}
      order by case when co.estado in ('inscripciones', 'en_curso') then 0 else 1 end, co.created_at desc
      limit 1
    `
    if (!destino) {
      return NextResponse.json({ error: 'Esa escuela no existe o no tiene promociones.' }, { status: 404 })
    }
    if (destino.ya_inscrito) {
      return NextResponse.json(
        { error: `Ya tiene una inscripción en ${destino.nombre}. Apruébala allí y revoca esta.` },
        { status: 409 },
      )
    }

    const nota = `Pasó de ${actual.nombre} a ${destino.nombre}.`

    // Una sola sentencia: o cambia todo, o nada.
    const movidas = await sql`
      with movida as (
        update inscripciones
        set cohorte_id = ${destino.cohorte_id}::uuid,
            nota_admin = concat_ws(' ', nullif(nota_admin, ''), ${nota}::text),
            updated_at = now()
        where id = ${id}::uuid and cohorte_id = ${actual.cohorte_id}::uuid
        returning usuario_id
      ),
      viejos as (
        select a.*, coalesce(m.numero, mc.numero) as modulo_numero, c.numero as clase_numero
        from accesos a
        join movida on movida.usuario_id = a.usuario_id
        left join modulos m on m.id = a.modulo_id
        left join clases c on c.id = a.clase_id
        left join modulos mc on mc.id = c.modulo_id
        where coalesce(m.escuela_id, mc.escuela_id) = ${actual.escuela_id}::uuid
      ),
      nuevos as (
        insert into accesos (usuario_id, modulo_id, clase_id, via, pago_id, otorgado_por, nota, created_at)
        select v.usuario_id,
          case when v.clase_id is null then m.id end,
          c.id, v.via, v.pago_id, v.otorgado_por, v.nota, v.created_at
        from viejos v
        join modulos m on m.escuela_id = ${destino.escuela_id}::uuid and m.numero = v.modulo_numero
        left join clases c on c.modulo_id = m.id and c.numero = v.clase_numero
        where v.clase_id is null or c.id is not null
        on conflict do nothing
      ),
      -- Lo pedido en el formulario también: es lo que el sitio le sugiere.
      pedido as (
        update usuarios u
        set formulario = jsonb_set(u.formulario::jsonb, '{escuelas}', (
          select jsonb_agg(distinct case when s = ${actual.slug}::text then ${slug}::text else s end)
          from jsonb_array_elements_text(u.formulario::jsonb -> 'escuelas') s
        ))
        from movida
        where u.id = movida.usuario_id and u.formulario::jsonb -> 'escuelas' ? ${actual.slug}::text
      ),
      cerrados as (
        delete from accesos where id in (select id from viejos)
      )
      select usuario_id from movida
    `
    if (movidas.length === 0) {
      return NextResponse.json({ error: 'La inscripción cambió mientras tanto. Recarga la página.' }, { status: 409 })
    }

    return NextResponse.json({ ok: true, escuela: destino.nombre })
  } catch (error) {
    console.error('[admin/inscripcion/escuela] falló:', (error as Error).message)
    return NextResponse.json({ error: 'No se pudo cambiar la escuela.' }, { status: 502 })
  }
}
