import 'server-only'
import { db } from '@/lib/db'
import { cifrarPassword, verificarPassword } from '@/lib/passwords'
import type { Rol } from '@/lib/sesion'

export type Usuario = {
  id: string
  nombre: string
  apellido: string
  email: string
  telefono: string | null
  documento: string | null
  rol: Rol
  activo: boolean
  ultimo_acceso: string | null
  created_at: string
}

/**
 * El email se guarda siempre en minúsculas y sin espacios.
 *
 * Es lo único que hace falta para que el unique de la columna sirva de
 * verdad: si guardáramos tal cual, "Pastor@..." y "pastor@..." serían dos
 * cuentas distintas y el día que alguien escriba mal la mayúscula no podría
 * entrar.
 */
export function normalizarEmail(email: string) {
  return email.trim().toLowerCase()
}

/**
 * Validación deliberadamente laxa: comprobamos que tenga forma de correo y
 * ya. Las expresiones "completas" para RFC 5322 rechazan direcciones válidas
 * y no atrapan las inválidas que importan —que el buzón no exista—, cosa que
 * solo se sabe enviando un correo.
 */
export function emailValido(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)
}

export async function buscarPorEmail(email: string) {
  const filas = await db()`
    select * from usuarios where email = ${normalizarEmail(email)} limit 1
  `
  return filas.length > 0 ? (filas[0] as unknown as Usuario & { password_hash: string }) : null
}

export async function buscarPorId(id: string) {
  const filas = await db()`select * from usuarios where id = ${id}::uuid limit 1`
  return filas.length > 0 ? (filas[0] as unknown as Usuario) : null
}

export type DatosNuevoUsuario = {
  nombre: string
  apellido?: string
  email: string
  telefono?: string | null
  documento?: string | null
  password: string
  /** Autorizó el tratamiento de sus datos en este mismo paso. */
  aceptaDatos?: boolean
  rol?: Rol
}

/** Postgres marca la violación de índice único con este código. */
export function esEmailDuplicado(error: unknown) {
  const { code, message } = error as { code?: string; message?: string }
  return code === '23505' || /duplicate key|unique constraint/i.test(message ?? '')
}

export async function crearUsuario(datos: DatosNuevoUsuario): Promise<Usuario> {
  const filas = await db()`
    insert into usuarios (nombre, apellido, email, telefono, documento, password_hash, rol, acepta_datos_en)
    values (
      ${datos.nombre.trim()},
      ${datos.apellido?.trim() ?? ''},
      ${normalizarEmail(datos.email)},
      ${datos.telefono?.trim() || null},
      ${datos.documento?.trim() || null},
      ${await cifrarPassword(datos.password)},
      ${datos.rol ?? 'estudiante'},
      ${datos.aceptaDatos ? new Date().toISOString() : null}
    )
    returning id, nombre, apellido, email, telefono, documento, rol, activo, ultimo_acceso, created_at
  `
  return filas[0] as unknown as Usuario
}

/**
 * Comprueba las credenciales.
 *
 * Si el usuario no existe se verifica igual contra un hash de mentira. Sin
 * eso, responder al instante delataría qué correos están registrados y cuáles
 * no, que es justo lo primero que busca quien prueba contraseñas.
 */
const HASH_SEÑUELO =
  'pbkdf2$600000$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA='

export async function autenticar(email: string, password: string) {
  const usuario = await buscarPorEmail(email)

  if (!usuario) {
    await verificarPassword(password, HASH_SEÑUELO)
    return null
  }

  if (!(await verificarPassword(password, usuario.password_hash))) return null
  if (!usuario.activo) return null

  return usuario
}

/** Escuelas (slug) que la persona pidió en el formulario de Google, si vino de ahí. */
export async function escuelasPedidas(usuarioId: string): Promise<string[]> {
  const filas = await db()`select formulario->'escuelas' as escuelas from usuarios where id = ${usuarioId}::uuid`
  const escuelas = filas[0]?.escuelas
  return Array.isArray(escuelas) ? (escuelas as string[]) : []
}

export async function registrarAcceso(usuarioId: string) {
  try {
    await db()`update usuarios set ultimo_acceso = now() where id = ${usuarioId}::uuid`
  } catch {
    // Es estadística, no debe impedir entrar.
  }
}
