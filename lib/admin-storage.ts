import 'server-only'
import { createStorageClient } from '@/lib/supabase-admin'
import { MEDIA_BUCKET } from '@/lib/storage'

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Borra del bucket las rutas que existan, ignorando los null.
 *
 * No lanza: si el archivo no se puede quitar queda huérfano, pero la fila ya
 * no está y preferimos eso a dejar contenido visible que nadie puede borrar.
 */
export async function borrarDelBucket(rutas: (string | null | undefined)[]) {
  const existentes = rutas.filter((ruta): ruta is string => Boolean(ruta))
  if (existentes.length === 0) return

  try {
    const { error } = await createStorageClient().storage.from(MEDIA_BUCKET).remove(existentes)
    if (error) throw error
  } catch (error) {
    console.error('[storage] archivos huérfanos:', existentes, (error as Error).message)
  }
}
