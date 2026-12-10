import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { usuarioActual } from '@/lib/sesion'
import { puedeVerClase } from '@/lib/acceso'
import { UUID } from '@/lib/admin-storage'

/**
 * Marcar (o desmarcar) una clase como vista.
 *
 * Es lo que termina un módulo: con sus seis clases marcadas, al alumno le
 * aparece el pago del módulo. Por eso solo se puede marcar lo que de verdad
 * se puede ver — si no, bastaría con llamar a esta ruta seis veces para
 * saltarse las semanas.
 */
export async function POST(request: Request) {
  const usuario = await usuarioActual()
  if (!usuario) {
    return NextResponse.json({ error: 'Necesitas iniciar sesión.' }, { status: 401 })
  }

  let body: { claseId?: unknown; completada?: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Petición inválida.' }, { status: 400 })
  }

  const { claseId } = body
  if (typeof claseId !== 'string' || !UUID.test(claseId)) {
    return NextResponse.json({ error: 'Petición inválida.' }, { status: 400 })
  }
  const completada = body.completada !== false

  const veredicto = await puedeVerClase(usuario.id, claseId)
  if (!veredicto.permitido) {
    return NextResponse.json({ error: 'Esa clase todavía no está abierta para ti.' }, { status: 403 })
  }

  try {
    const sql = db()

    if (completada) {
      await sql`
        insert into progreso_clases (usuario_id, clase_id)
        values (${usuario.id}::uuid, ${claseId}::uuid)
        on conflict do nothing
      `
    } else {
      // Desmarcar no puede reabrir un módulo que ya se pagó: el pago queda,
      // solo cambia lo que la persona ve como hecho.
      await sql`
        delete from progreso_clases
        where usuario_id = ${usuario.id}::uuid and clase_id = ${claseId}::uuid
      `
    }

    return NextResponse.json({ ok: true, completada })
  } catch (error) {
    console.error('[forma/progreso] falló:', (error as Error).message)
    return NextResponse.json({ error: 'No se pudo guardar tu avance.' }, { status: 502 })
  }
}
