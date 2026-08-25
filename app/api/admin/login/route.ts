import { NextResponse } from 'next/server'
import { createSession, verifyPassword } from '@/lib/auth'

/**
 * Freno básico por IP contra fuerza bruta. Vive en memoria, así que en
 * serverless es por instancia — suficiente para un panel de una sola clave,
 * pero no lo confundas con un rate limiter real.
 */
const attempts = new Map<string, { count: number; resetAt: number }>()
const MAX_ATTEMPTS = 8
const WINDOW_MS = 10 * 60 * 1000

function tooManyAttempts(ip: string) {
  const now = Date.now()
  const record = attempts.get(ip)

  if (!record || record.resetAt < now) {
    attempts.set(ip, { count: 1, resetAt: now + WINDOW_MS })
    return false
  }

  record.count++
  return record.count > MAX_ATTEMPTS
}

export async function POST(request: Request) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'local'

  if (tooManyAttempts(ip)) {
    return NextResponse.json(
      { error: 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.' },
      { status: 429 },
    )
  }

  let password: unknown
  try {
    password = (await request.json())?.password
  } catch {
    return NextResponse.json({ error: 'Petición inválida.' }, { status: 400 })
  }

  if (typeof password !== 'string' || !password) {
    return NextResponse.json({ error: 'Escribe la contraseña.' }, { status: 400 })
  }

  if (!(await verifyPassword(password))) {
    return NextResponse.json({ error: 'Contraseña incorrecta.' }, { status: 401 })
  }

  attempts.delete(ip)
  await createSession()
  return NextResponse.json({ ok: true })
}
