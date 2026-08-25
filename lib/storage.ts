export const MEDIA_BUCKET = 'media'

/** Convierte una ruta del bucket en la URL pública que consume el reproductor. */
export function publicMediaUrl(storagePath: string) {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${MEDIA_BUCKET}/${storagePath}`
}
