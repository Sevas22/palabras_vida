import { NextResponse } from 'next/server'
import { UUID } from '@/lib/admin-storage'
import { crearEnlace } from '@/lib/enlaces'
import { guardiaAdmin } from '@/lib/guardia'

/** Genera el enlace personal de un estudiante. El panel lo manda por WhatsApp. */
export async function POST(request: Request) {
  const { permitido, usuario } = await guardiaAdmin()
  if (!permitido) return NextResponse.json({ error: 'No autorizado.' }, { status: 401 })

  const cuerpo = await request.json().catch(() => null)
  const id = cuerpo?.usuarioId
  if (typeof id !== 'string' || !UUID.test(id)) {
    return NextResponse.json({ error: 'Petición inválida.' }, { status: 400 })
  }

  try {
    const enlace = await crearEnlace(id, usuario?.id ?? null)
    if (!enlace) {
      return NextResponse.json({ error: 'Esa cuenta no es de un estudiante activo.' }, { status: 404 })
    }
    return NextResponse.json(enlace, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('[admin/enlace] falló:', (error as Error).message)
    return NextResponse.json({ error: 'No se pudo crear el enlace.' }, { status: 502 })
  }
}
