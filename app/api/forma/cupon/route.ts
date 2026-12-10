import { NextResponse } from 'next/server'
import { demasiadosIntentos, ipDe } from '@/lib/freno'
import { usuarioActual } from '@/lib/sesion'
import { buscarCupon } from '@/lib/cupones'

/**
 * Comprobar un cupón antes de pagar, para mostrarle a la persona cuánto le
 * queda la matrícula. No lo gasta.
 *
 * Lleva freno por IP: sin él, un cupón corto se podría adivinar probando.
 */
export async function POST(request: Request) {
  const usuario = await usuarioActual()
  if (!usuario) {
    return NextResponse.json({ error: 'Necesitas iniciar sesión.' }, { status: 401 })
  }

  if (demasiadosIntentos('cupon', ipDe(request), 15, 15 * 60 * 1000)) {
    return NextResponse.json({ error: 'Demasiados intentos. Espera unos minutos.' }, { status: 429 })
  }

  let codigo: unknown
  try {
    codigo = (await request.json())?.codigo
  } catch {
    return NextResponse.json({ error: 'Petición inválida.' }, { status: 400 })
  }

  if (typeof codigo !== 'string' || !codigo.trim()) {
    return NextResponse.json({ error: 'Escribe el cupón.' }, { status: 400 })
  }

  try {
    const cupon = await buscarCupon(codigo)
    if (!cupon) {
      return NextResponse.json({ error: 'Ese cupón no existe, ya se agotó o venció.' }, { status: 404 })
    }

    return NextResponse.json({
      codigo: cupon.codigo,
      descuentoPct: cupon.descuentoPct,
      cohorteId: cupon.cohorteId,
      escuelaNombre: cupon.escuelaNombre,
    })
  } catch (error) {
    console.error('[forma/cupon] falló:', (error as Error).message)
    return NextResponse.json({ error: 'No se pudo comprobar el cupón.' }, { status: 502 })
  }
}
