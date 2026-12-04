import 'server-only'
import { createStorageClient } from '@/lib/supabase-admin'
import { BUCKET_PRIVADO, MEDIA_BUCKET } from '@/lib/storage'

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Borra del bucket las rutas que existan, ignorando los null.
 *
 * No lanza: si el archivo no se puede quitar queda huérfano, pero la fila ya
 * no está y preferimos eso a dejar contenido visible que nadie puede borrar.
 */
export async function borrarDelBucket(
  rutas: (string | null | undefined)[],
  bucket: string = MEDIA_BUCKET,
) {
  const existentes = rutas.filter((ruta): ruta is string => Boolean(ruta))
  if (existentes.length === 0) return

  try {
    const { error } = await createStorageClient().storage.from(bucket).remove(existentes)
    if (error) throw error
  } catch (error) {
    console.error('[storage] archivos huérfanos:', bucket, existentes, (error as Error).message)
  }
}

/** Minutos que vive el enlace a un comprobante. */
const MINUTOS_COMPROBANTE = 10

/**
 * Enlace temporal a un archivo del bucket cerrado.
 *
 * Dura poco a propósito. El administrador abre el comprobante, lo mira y
 * decide; no hay motivo para que ese enlace siga sirviendo mañana si se le
 * queda una pestaña abierta o lo pega sin querer en un chat.
 *
 * Devuelve null en vez de lanzar: que no se pueda ver una imagen no debe
 * tumbar la pantalla entera de inscripciones.
 */
export async function urlFirmada(
  storagePath: string,
  segundos = MINUTOS_COMPROBANTE * 60,
  bucket: string = BUCKET_PRIVADO,
) {
  try {
    const { data, error } = await createStorageClient()
      .storage.from(bucket)
      .createSignedUrl(storagePath, segundos)

    if (error || !data) throw error ?? new Error('sin datos')
    return data.signedUrl
  } catch (error) {
    console.error('[storage] no se pudo firmar:', storagePath, (error as Error).message)
    return null
  }
}
