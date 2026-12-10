import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { guardiaAdmin } from '@/lib/guardia'
import { otorgarModulo, primerModuloDe } from '@/lib/acceso'
import { UUID } from '@/lib/admin-storage'
import type { EstadoInscripcion } from '@/lib/inscripciones'

type Context = { params: Promise<{ id: string }> }

const DESTINOS: EstadoInscripcion[] = ['aprobada', 'rechazada', 'pendiente', 'cancelada']

/** Qué le pasa al pago cuando la inscripción cambia de estado. */
const ESTADO_PAGO: Record<EstadoInscripcion, string> = {
  aprobada: 'aprobado',
  rechazada: 'rechazado',
  pendiente: 'pendiente',
  cancelada: 'pendiente',
}

/**
 * Aprobar o rechazar una inscripción.
 *
 * La inscripción y su pago se mueven juntos en una sola sentencia: dejar un
 * pago en 'pendiente' bajo una inscripción aprobada haría que la bandeja
 * contara mal y que nadie supiera cuál de los dos es la verdad.
 *
 * Aprobar no es solo cambiar una palabra en una fila: es lo que abre el
 * contenido. El comprobante de la inscripción es la matrícula, y al aprobarla
 * se le abre el módulo 1 de la escuela; los demás se abren al aprobar el pago
 * del módulo anterior, que se paga al terminarlo. Y al revés — si se rechaza
 * algo que ya estaba aprobado, el acceso se retira; si no, rechazar no
 * tendría ningún efecto sobre lo que la persona puede ver.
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

  let body: { estado?: string; motivo?: string; nota?: string }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Petición inválida.' }, { status: 400 })
  }

  const estado = body.estado as EstadoInscripcion
  if (!DESTINOS.includes(estado)) {
    return NextResponse.json({ error: 'Ese estado no existe.' }, { status: 400 })
  }

  const motivo = body.motivo?.trim() || null
  if (estado === 'rechazada' && !motivo) {
    // Un rechazo sin razón obliga a la persona a escribir para preguntar por
    // qué, y a quien administra a recordarlo. Mejor exigirlo una vez.
    return NextResponse.json(
      { error: 'Escribe por qué se rechaza: es lo que verá la persona.' },
      { status: 400 },
    )
  }

  try {
    const sql = db()

    const existe = await sql`
      select i.usuario_id, c.escuela_id
      from inscripciones i
      join cohortes c on c.id = i.cohorte_id
      where i.id = ${id}::uuid
      limit 1
    `
    if (existe.length === 0) {
      return NextResponse.json({ error: 'Esa inscripción ya no existe.' }, { status: 404 })
    }
    const usuarioId = existe[0].usuario_id as string
    const escuelaId = existe[0].escuela_id as string

    // revisada_por queda en null si se entró con la contraseña única del
    // panel: no hay usuario a quien atribuirlo. Ver lib/guardia.ts.
    await sql`
      with cambio as (
        update inscripciones
        set estado = ${estado},
            motivo_rechazo = ${estado === 'rechazada' ? motivo : null},
            nota_admin = coalesce(${body.nota?.trim() || null}, nota_admin),
            revisada_por = ${usuario?.id ?? null}::uuid,
            revisada_en = now(),
            updated_at = now()
        where id = ${id}::uuid
        returning id
      )
      update pagos
      set estado = ${ESTADO_PAGO[estado]},
          revisado_por = ${usuario?.id ?? null}::uuid,
          revisado_en = now(),
          updated_at = now()
      where inscripcion_id in (select id from cambio)
        and tipo = 'matricula'
      returning inscripcion_id
    `

    if (estado === 'aprobada') {
      const moduloUno = await primerModuloDe(escuelaId)
      if (moduloUno) {
        await otorgarModulo(usuarioId, moduloUno, {
          via: 'matricula',
          otorgadoPor: usuario?.id ?? null,
        })
      }
    } else {
      // Se retira solo lo que abrió la matrícula de esta escuela. Un módulo
      // pagado, regalado o entrado por código no se toca: no es de aquí.
      await sql`
        delete from accesos
        where usuario_id = ${usuarioId}::uuid
          and via = 'matricula'
          and modulo_id in (select id from modulos where escuela_id = ${escuelaId}::uuid)
      `
    }

    return NextResponse.json({ ok: true, estado })
  } catch (error) {
    console.error('[admin/inscripcion] falló:', (error as Error).message)
    return NextResponse.json({ error: 'No se pudo guardar el cambio.' }, { status: 502 })
  }
}
