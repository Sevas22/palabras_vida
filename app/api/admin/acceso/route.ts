import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { guardiaAdmin } from '@/lib/guardia'
import { otorgarModulo } from '@/lib/acceso'
import { UUID } from '@/lib/admin-storage'

/**
 * Abrir o cerrar un módulo a mano, sin pago y sin código.
 *
 * Para becados, líderes invitados y para arreglar casos que se torcieron.
 * Queda guardado como vía 'regalo' y con quién lo otorgó, así que el
 * historial sigue distinguiendo quién pagó de quién entró por decisión del
 * administrador.
 *
 * Abrir un módulo no basta para que el alumno lo vea: el aula solo muestra
 * los módulos de escuelas donde la persona tiene inscripción aprobada. Por
 * eso aquí se hacen las dos cosas, y no solo la que pidió el botón.
 */

type Cuerpo = { usuarioId?: unknown; moduloId?: unknown; nota?: unknown }

async function leer(request: Request): Promise<{ usuarioId: string; moduloId: string; nota: string | null } | null> {
  let cuerpo: Cuerpo
  try {
    cuerpo = await request.json()
  } catch {
    return null
  }

  const { usuarioId, moduloId, nota } = cuerpo
  if (typeof usuarioId !== 'string' || !UUID.test(usuarioId)) return null
  if (typeof moduloId !== 'string' || !UUID.test(moduloId)) return null

  const texto = typeof nota === 'string' ? nota.trim().slice(0, 300) : ''
  return { usuarioId, moduloId, nota: texto || null }
}

export async function POST(request: Request) {
  const { permitido, usuario } = await guardiaAdmin()
  if (!permitido) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 })
  }

  const datos = await leer(request)
  if (!datos) {
    return NextResponse.json({ error: 'Petición inválida.' }, { status: 400 })
  }

  const { usuarioId, moduloId, nota } = datos

  try {
    const sql = db()

    // La cohorte a la que se le mete: la que esté abierta o en curso y, si
    // ninguna lo está, la más reciente. Siempre hay al menos una por escuela.
    const filas = await sql`
      select
        m.numero    as modulo_numero,
        m.nombre    as modulo_nombre,
        m.publicado as modulo_publicado,
        e.nombre    as escuela_nombre,
        (
          select co.id from cohortes co
          where co.escuela_id = m.escuela_id
          order by
            case when co.estado in ('inscripciones', 'en_curso') then 0 else 1 end,
            co.created_at desc
          limit 1
        ) as cohorte_id
      from modulos m
      join escuelas e on e.id = m.escuela_id
      where m.id = ${moduloId}::uuid
    `

    if (filas.length === 0) {
      return NextResponse.json({ error: 'Ese módulo no existe.' }, { status: 404 })
    }

    const modulo = filas[0]
    const cohorteId = modulo.cohorte_id as string | null

    if (!cohorteId) {
      return NextResponse.json(
        { error: `${modulo.escuela_nombre} no tiene ninguna promoción creada todavía.` },
        { status: 409 },
      )
    }

    // Primero la inscripción, porque es la que hace visible la escuela; si
    // fallara después de abrir el módulo, el alumno tendría un acceso que no
    // puede ver por ningún lado.
    await sql`
      insert into inscripciones (usuario_id, cohorte_id, estado, via, revisada_en, nota_admin)
      values (${usuarioId}::uuid, ${cohorteId}::uuid, 'aprobada', 'regalo', now(), ${nota})
      on conflict (usuario_id, cohorte_id) do update
        set estado = 'aprobada',
            motivo_rechazo = null,
            revisada_en = now(),
            updated_at = now()
    `

    await otorgarModulo(usuarioId, moduloId, {
      via: 'regalo',
      otorgadoPor: usuario?.id ?? null,
      nota,
    })

    return NextResponse.json({
      ok: true,
      // El aula solo lista módulos publicados, así que sin esto el
      // administrador se quedaría esperando a que el alumno lo vea.
      aviso: modulo.modulo_publicado
        ? null
        : `El módulo ${modulo.modulo_numero} está sin publicar, así que todavía no le aparecerá. Publícalo en Cursos.`,
    })
  } catch (error) {
    console.error('[admin/acceso] no se pudo otorgar:', (error as Error).message)
    return NextResponse.json({ error: 'No se pudo abrir el módulo.' }, { status: 502 })
  }
}

/**
 * Quita un acceso dado a mano.
 *
 * Solo los de vía 'regalo': lo que abrió un pago se cierra rechazando ese
 * pago, que además le devuelve a la persona el motivo. La inscripción a la
 * escuela se queda como está, porque pertenecer a la escuela y tener un
 * módulo abierto son dos cosas distintas.
 */
export async function DELETE(request: Request) {
  if (!(await guardiaAdmin()).permitido) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 })
  }

  const datos = await leer(request)
  if (!datos) {
    return NextResponse.json({ error: 'Petición inválida.' }, { status: 400 })
  }

  try {
    const borradas = await db()`
      delete from accesos
      where usuario_id = ${datos.usuarioId}::uuid
        and modulo_id = ${datos.moduloId}::uuid
        and via = 'regalo'
      returning id
    `

    if (borradas.length === 0) {
      return NextResponse.json(
        { error: 'Ese acceso no se dio a mano. Para quitarlo, rechaza el pago que lo abrió.' },
        { status: 409 },
      )
    }

    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('[admin/acceso] no se pudo quitar:', (error as Error).message)
    return NextResponse.json({ error: 'No se pudo quitar el acceso.' }, { status: 502 })
  }
}
