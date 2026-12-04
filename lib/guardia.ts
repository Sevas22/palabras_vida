import 'server-only'
import { hasValidSession } from '@/lib/auth'
import { usuarioActual, type UsuarioSesion } from '@/lib/sesion'

/**
 * ¿Quien pregunta puede administrar?
 *
 * Hay dos puertas abiertas a la vez, y es a propósito:
 *
 *   1. La contraseña única del panel de siempre (lib/auth.ts). Es como entra
 *      el pastor hoy y no se le puede quitar sin dejarlo fuera.
 *   2. Un usuario real con rol 'admin' (lib/sesion.ts), que es a donde va
 *      todo esto.
 *
 * Cuando el administrador tenga su usuario real se retira la primera y esta
 * función se queda con una sola rama. Mientras tanto, cualquier pantalla
 * nueva pregunta aquí y funciona con las dos.
 *
 * `usuario` viene en null cuando se entró por la contraseña única: no hay a
 * quién atribuir la revisión. Por eso `revisada_por` admite null en la base.
 */
export type Guardia = { permitido: boolean; usuario: UsuarioSesion | null }

export async function guardiaAdmin(): Promise<Guardia> {
  const usuario = await usuarioActual()
  if (usuario?.rol === 'admin') return { permitido: true, usuario }

  if (await hasValidSession()) return { permitido: true, usuario: null }

  return { permitido: false, usuario: null }
}

export async function esAdministrador() {
  return (await guardiaAdmin()).permitido
}
