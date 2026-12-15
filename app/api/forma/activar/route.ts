import { NextResponse } from 'next/server'
import { leerEnlace, usarEnlace } from '@/lib/enlaces'
import { demasiadosIntentos, ipDe } from '@/lib/freno'
import { problemaConPassword } from '@/lib/passwords'
import { crearSesion } from '@/lib/sesion'
import { registrarAcceso } from '@/lib/usuarios'

const VENCIDO = 'Este enlace ya se usó o venció. Pide uno nuevo.'

export async function POST(request: Request) {
  // Holgado: en un salón, muchos activan su cuenta desde la misma conexión.
  if (demasiadosIntentos('activar', ipDe(request), 60)) {
    return NextResponse.json({ error: 'Demasiados intentos. Espera unos minutos.' }, { status: 429 })
  }

  const cuerpo = await request.json().catch(() => null)
  const { token, password, aceptaDatos } = cuerpo ?? {}
  if (typeof token !== 'string' || typeof password !== 'string') {
    return NextResponse.json({ error: 'Petición inválida.' }, { status: 400 })
  }

  const problema = problemaConPassword(password)
  if (problema) return NextResponse.json({ error: problema }, { status: 400 })

  try {
    const enlace = await leerEnlace(token)
    if (!enlace) return NextResponse.json({ error: VENCIDO }, { status: 410 })

    if (enlace.pideConsentimiento && aceptaDatos !== true) {
      return NextResponse.json(
        { error: 'Debes aceptar el tratamiento de datos para continuar.' },
        { status: 400 },
      )
    }

    const usuario = await usarEnlace(token, password)
    if (!usuario) return NextResponse.json({ error: VENCIDO }, { status: 410 })

    await crearSesion(usuario.id, usuario.rol)
    await registrarAcceso(usuario.id)
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('[forma/activar] falló:', (error as Error).message)
    return NextResponse.json({ error: 'No se pudo guardar. Inténtalo en un momento.' }, { status: 502 })
  }
}
