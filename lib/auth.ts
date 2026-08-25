import 'server-only'
import { cookies } from 'next/headers'

const COOKIE_NAME = 'pdv_admin'
const SESSION_HOURS = 8

const encoder = new TextEncoder()

function base64url(bytes: ArrayBuffer | Uint8Array) {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  let binary = ''
  for (const byte of view) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function requireSecret() {
  const secret = process.env.ADMIN_SESSION_SECRET
  if (!secret || secret.length < 32) {
    throw new Error(
      'ADMIN_SESSION_SECRET debe tener al menos 32 caracteres. Genera uno con: openssl rand -base64 32',
    )
  }
  return secret
}

async function sign(payload: string) {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(requireSecret()),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  return base64url(await crypto.subtle.sign('HMAC', key, encoder.encode(payload)))
}

/** Compara sin filtrar información por el tiempo que tarda. */
async function equalsConstantTime(a: string, b: string) {
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(a)),
    crypto.subtle.digest('SHA-256', encoder.encode(b)),
  ])
  const viewA = new Uint8Array(hashA)
  const viewB = new Uint8Array(hashB)
  let diff = 0
  for (let i = 0; i < viewA.length; i++) diff |= viewA[i] ^ viewB[i]
  return diff === 0
}

export async function verifyPassword(candidate: string) {
  const expected = process.env.ADMIN_PASSWORD
  if (!expected) {
    throw new Error('ADMIN_PASSWORD no está configurada. Revisa .env.local.')
  }
  return equalsConstantTime(candidate, expected)
}

export async function createSession() {
  const expiresAt = Date.now() + SESSION_HOURS * 60 * 60 * 1000
  const payload = String(expiresAt)
  const token = `${payload}.${await sign(payload)}`

  const store = await cookies()
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_HOURS * 60 * 60,
  })
}

export async function destroySession() {
  const store = await cookies()
  store.delete(COOKIE_NAME)
}

/** true solo si la cookie existe, tiene firma válida y no ha expirado. */
export async function hasValidSession() {
  const token = (await cookies()).get(COOKIE_NAME)?.value
  if (!token) return false

  const separator = token.lastIndexOf('.')
  if (separator === -1) return false

  const payload = token.slice(0, separator)
  const signature = token.slice(separator + 1)

  if (!(await equalsConstantTime(signature, await sign(payload)))) return false

  const expiresAt = Number(payload)
  return Number.isFinite(expiresAt) && expiresAt > Date.now()
}
