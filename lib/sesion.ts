import 'server-only'
import { cache } from 'react'
import { cookies, headers } from 'next/headers'
import { db } from '@/lib/db'

/**
 * Sesiones de los usuarios de FORMA.
 *
 * Son filas en la base y no una cookie firmada sin estado, a diferencia del
 * acceso del panel antiguo (lib/auth.ts). La razón es el dinero: en un curso
 * pago hay que poder cerrar una sesión concreta —una cuenta compartida, un
 * computador prestado, un reembolso— y con una cookie autocontenida no hay
 * forma de revocar nada hasta que caduque sola.
 *
 * En la tabla se guarda el HASH del token, nunca el token. Si alguien llega a
 * leer `sesiones` no se lleva accesos vivos, igual que con las contraseñas.
 */

const COOKIE = 'pdv_sesion'

export type Rol = 'admin' | 'profesor' | 'estudiante'

/** Un administrador que deja la sesión abierta es mucho más caro que un estudiante. */
const HORAS_SEGUN_ROL: Record<Rol, number> = {
  admin: 12,
  profesor: 12,
  estudiante: 24 * 30,
}

export type UsuarioSesion = {
  id: string
  nombre: string
  apellido: string
  email: string
  rol: Rol
}

const codificador = new TextEncoder()

export async function hashDelToken(token: string) {
  const bits = await crypto.subtle.digest('SHA-256', codificador.encode(token))
  let binario = ''
  for (const byte of new Uint8Array(bits)) binario += String.fromCharCode(byte)
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function tokenNuevo() {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  let binario = ''
  for (const byte of bytes) binario += String.fromCharCode(byte)
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export async function crearSesion(usuarioId: string, rol: Rol) {
  const token = tokenNuevo()
  const horas = HORAS_SEGUN_ROL[rol] ?? 24
  const expiraEn = new Date(Date.now() + horas * 60 * 60 * 1000)

  const cabeceras = await headers()
  const ip = cabeceras.get('x-forwarded-for')?.split(',')[0].trim() ?? null
  const agente = cabeceras.get('user-agent')?.slice(0, 300) ?? null

  await db()`
    insert into sesiones (usuario_id, token_hash, expira_en, ip, agente)
    values (${usuarioId}::uuid, ${await hashDelToken(token)}, ${expiraEn.toISOString()}, ${ip}, ${agente})
  `

  const galletas = await cookies()
  galletas.set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: horas * 60 * 60,
  })
}

/**
 * El usuario de la petición actual, o null.
 *
 * Va envuelto en cache() de React porque un árbol de Server Components lo
 * pregunta varias veces —el layout, la página, un componente suelto— y sin
 * esto cada pregunta sería un viaje a Neon.
 */
export const usuarioActual = cache(async (): Promise<UsuarioSesion | null> => {
  const token = (await cookies()).get(COOKIE)?.value
  if (!token) return null

  try {
    const filas = await db()`
      select u.id, u.nombre, u.apellido, u.email, u.rol
      from sesiones s
      join usuarios u on u.id = s.usuario_id
      where s.token_hash = ${await hashDelToken(token)}
        and s.expira_en > now()
        and u.activo
      limit 1
    `
    if (filas.length === 0) return null

    const fila = filas[0]
    return {
      id: fila.id as string,
      nombre: fila.nombre as string,
      apellido: fila.apellido as string,
      email: fila.email as string,
      rol: fila.rol as Rol,
    }
  } catch (error) {
    // Un corte de base no debe parecer "sesión cerrada" en los registros.
    console.error('[sesion] no se pudo leer la sesión:', (error as Error).message)
    return null
  }
})

/** Igual que usuarioActual pero exigiendo un rol concreto. */
export async function usuarioConRol(...roles: Rol[]) {
  const usuario = await usuarioActual()
  return usuario && roles.includes(usuario.rol) ? usuario : null
}

export async function cerrarSesion() {
  const galletas = await cookies()
  const token = galletas.get(COOKIE)?.value

  if (token) {
    try {
      await db()`delete from sesiones where token_hash = ${await hashDelToken(token)}`
    } catch (error) {
      // La cookie se borra igual: para el usuario la sesión queda cerrada.
      console.error('[sesion] no se pudo borrar la fila:', (error as Error).message)
    }
  }

  galletas.delete(COOKIE)
}

/** Cierra todas las sesiones de un usuario. Se usa al cambiar la contraseña. */
export async function cerrarTodasLasSesiones(usuarioId: string) {
  await db()`delete from sesiones where usuario_id = ${usuarioId}::uuid`
}

/**
 * Borra las sesiones caducadas. Se llama de vez en cuando desde el inicio de
 * sesión en lugar de montar un cron: la tabla crece despacio y una pasada
 * ocasional la mantiene corta sin infraestructura extra.
 */
export async function limpiarSesionesVencidas() {
  try {
    await db()`delete from sesiones where expira_en < now() - interval '7 days'`
  } catch {
    // Es mantenimiento: si falla, no debe tumbar un inicio de sesión válido.
  }
}
