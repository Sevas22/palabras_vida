import { NextResponse } from 'next/server'
import { demasiadosIntentos, ipDe, limpiarIntentos } from '@/lib/freno'
import { crearSesion, limpiarSesionesVencidas } from '@/lib/sesion'
import { autenticar, registrarAcceso } from '@/lib/usuarios'

export async function POST(request: Request) {
  const ip = ipDe(request)

  if (demasiadosIntentos('entrar', ip)) {
    return NextResponse.json(
      { error: 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.' },
      { status: 429 },
    )
  }

  let email: unknown
  let password: unknown
  try {
    const body = await request.json()
    email = body?.email
    password = body?.password
  } catch {
    return NextResponse.json({ error: 'Petición inválida.' }, { status: 400 })
  }

  if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
    return NextResponse.json({ error: 'Escribe tu correo y tu contraseña.' }, { status: 400 })
  }

  try {
    const usuario = await autenticar(email, password)

    // Un solo mensaje para correo inexistente y contraseña equivocada: decir
    // cuál de los dos falló es regalar la lista de quién está inscrito.
    if (!usuario) {
      return NextResponse.json({ error: 'Correo o contraseña incorrectos.' }, { status: 401 })
    }

    limpiarIntentos('entrar', ip)
    await crearSesion(usuario.id, usuario.rol)
    await registrarAcceso(usuario.id)

    // Aprovechamos el viaje para barrer sesiones viejas y no montar un cron.
    await limpiarSesionesVencidas()

    return NextResponse.json({ ok: true, rol: usuario.rol })
  } catch (error) {
    console.error('[forma/entrar] falló:', (error as Error).message)
    return NextResponse.json(
      { error: 'No hay conexión con la base de datos. Inténtalo en un momento.' },
      { status: 502 },
    )
  }
}
