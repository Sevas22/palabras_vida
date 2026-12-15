import { NextResponse } from 'next/server'
import { demasiadosIntentos, ipDe } from '@/lib/freno'
import { problemaConPassword } from '@/lib/passwords'
import { crearSesion } from '@/lib/sesion'
import {
  crearUsuario,
  emailValido,
  esEmailDuplicado,
  normalizarEmail,
} from '@/lib/usuarios'

type Payload = {
  nombre?: string
  apellido?: string
  email?: string
  telefono?: string
  documento?: string
  password?: string
  aceptaDatos?: boolean
}

export async function POST(request: Request) {
  const ip = ipDe(request)

  // Más holgado que el inicio de sesión: aquí no se adivina nada, solo se
  // evita que alguien llene la tabla de cuentas falsas.
  if (demasiadosIntentos('registro', ip, 10, 60 * 60 * 1000)) {
    return NextResponse.json(
      { error: 'Demasiados registros desde esta conexión. Inténtalo más tarde.' },
      { status: 429 },
    )
  }

  let body: Payload
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Petición inválida.' }, { status: 400 })
  }

  const nombre = body.nombre?.trim()
  const email = body.email ? normalizarEmail(body.email) : ''
  const password = body.password ?? ''

  if (!nombre) {
    return NextResponse.json({ error: 'Escribe tu nombre.' }, { status: 400 })
  }
  if (!email || !emailValido(email)) {
    return NextResponse.json({ error: 'Escribe un correo válido.' }, { status: 400 })
  }

  const problema = problemaConPassword(password)
  if (problema) {
    return NextResponse.json({ error: problema }, { status: 400 })
  }

  // La escuela guarda cédulas y comprobantes de pago, así que el
  // consentimiento no es un trámite: es lo que exige la Ley 1581 de 2012
  // para poder tratar esos datos.
  if (body.aceptaDatos !== true) {
    return NextResponse.json(
      { error: 'Debes aceptar el tratamiento de datos para continuar.' },
      { status: 400 },
    )
  }

  try {
    const usuario = await crearUsuario({
      nombre,
      apellido: body.apellido,
      email,
      telefono: body.telefono,
      documento: body.documento,
      password,
      aceptaDatos: true,
      rol: 'estudiante',
    })

    await crearSesion(usuario.id, 'estudiante')
    return NextResponse.json({ ok: true }, { status: 201 })
  } catch (error) {
    if (esEmailDuplicado(error)) {
      return NextResponse.json(
        { error: 'Ya hay una cuenta con ese correo. Inicia sesión o recupera tu contraseña.' },
        { status: 409 },
      )
    }

    console.error('[forma/registro] falló:', (error as Error).message)
    return NextResponse.json(
      { error: 'No se pudo crear la cuenta. Inténtalo de nuevo en un momento.' },
      { status: 502 },
    )
  }
}
