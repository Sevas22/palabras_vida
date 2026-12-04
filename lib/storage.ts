/**
 * Los tres buckets del proyecto.
 *
 * Están separados porque guardan cosas de naturaleza distinta:
 *
 *   media    público  — prédicas, podcasts, portadas, recursos gratuitos.
 *                       Se sirve por CDN y se puede compartir: es el punto.
 *
 *   privado  cerrado  — comprobantes de pago. Fotos de 10 MB con el nombre
 *                       de una persona y un número de cuenta a la vista.
 *
 *   curso    cerrado  — el material de las clases de FORMA. Hasta 50 MB,
 *                       porque son videos y no recibos.
 *
 * Los dos cerrados solo salen por URL firmada que caduca, y solo después de
 * comprobar quién pregunta. Meter el curso en `media` sería regalarlo: una
 * URL pública se reenvía por WhatsApp una vez y ya no hay forma de recogerla.
 *
 * Y están aparte entre sí para no tener que subirle el límite al bucket de
 * los comprobantes: si fueran uno solo, cualquier fallo de validación
 * dejaría entrar un archivo de 50 MB por la puerta de los recibos.
 */
export const MEDIA_BUCKET = 'media'
export const BUCKET_PRIVADO = 'privado'
export const BUCKET_CURSO = 'curso'

/** URL pública de un archivo del bucket abierto. */
export function publicMediaUrl(storagePath: string) {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${MEDIA_BUCKET}/${storagePath}`
}
