import type { ContentKind } from '@/lib/content'

/** Debe coincidir con allowed_mime_types del bucket en 0002_storage.sql */
export const ALLOWED_MIME_TYPES: Record<ContentKind, string[]> = {
  audio: ['audio/mpeg', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/ogg', 'audio/wav', 'audio/webm'],
  video: ['video/mp4', 'video/quicktime', 'video/webm'],
}

export const ACCEPT_ATTRIBUTE = [...ALLOWED_MIME_TYPES.audio, ...ALLOWED_MIME_TYPES.video]
  .concat('.mp3', '.m4a', '.mp4', '.mov', '.wav', '.ogg')
  .join(',')

/** Portadas de los mensajes. Debe coincidir con el bucket en storage.sql */
export const IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif']

export const IMAGE_ACCEPT_ATTRIBUTE = IMAGE_MIME_TYPES.concat('.jpg', '.jpeg', '.png', '.webp').join(',')

/**
 * Tope aparte para las portadas: una foto de 5 MB ya es enorme para mostrarse
 * en una tarjeta, y el límite general de 50 MB es para el audio.
 */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024

export function isAllowedImage(mimeType: string) {
  return IMAGE_MIME_TYPES.includes(mimeType)
}

/**
 * Un .mp4 puede ser audio o video. El navegador reporta 'video/mp4' en ambos
 * casos, así que el tipo real lo decide la presencia de imagen — eso lo
 * detecta el navegador al leer los metadatos, no el MIME.
 */
export function kindFromMime(mimeType: string): ContentKind | null {
  if (ALLOWED_MIME_TYPES.audio.includes(mimeType)) return 'audio'
  if (ALLOWED_MIME_TYPES.video.includes(mimeType)) return 'video'
  return null
}

export function isAllowedMime(mimeType: string) {
  return kindFromMime(mimeType) !== null
}

/** Extensión conservada para que la URL final siga siendo legible. */
export function extensionOf(fileName: string) {
  const match = /\.([a-z0-9]{2,5})$/i.exec(fileName)
  return match ? match[1].toLowerCase() : 'bin'
}

/** Documentos descargables de la sección Recursos. */
export const DOCUMENT_MIME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]

export const DOCUMENT_ACCEPT_ATTRIBUTE = DOCUMENT_MIME_TYPES.concat('.pdf', '.doc', '.docx').join(',')

/** Un PDF de estudio no debería acercarse al tope del audio. */
export const MAX_DOCUMENT_BYTES = 20 * 1024 * 1024

export function isAllowedDocument(mimeType: string) {
  return DOCUMENT_MIME_TYPES.includes(mimeType)
}

/**
 * Comprobantes de pago.
 *
 * Se admite HEIC porque es lo que sale de un iPhone sin convertir, y PDF
 * porque es lo que descarga la app del banco. Si solo aceptáramos jpg/png,
 * media congregación tendría que aprender a convertir un archivo antes de
 * poder inscribirse.
 */
export const COMPROBANTE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'application/pdf',
]

export const COMPROBANTE_ACCEPT_ATTRIBUTE = COMPROBANTE_MIME_TYPES.concat(
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.heic',
  '.pdf',
).join(',')

/** Es la foto de un recibo; 10 MB sobra incluso para una captura sin comprimir. */
export const MAX_COMPROBANTE_BYTES = 10 * 1024 * 1024

export function isAllowedComprobante(mimeType: string) {
  return COMPROBANTE_MIME_TYPES.includes(mimeType)
}

// ─── Material de las clases de FORMA ──────────────────────────────────
//
// Lista más ancha que las otras porque una clase puede traer el video, el
// audio para quien va en bus, la guía en PDF y una imagen del esquema.
export const MATERIAL_MIME_TYPES = [
  'video/mp4',
  'video/quicktime',
  'video/webm',
  'audio/mpeg',
  'audio/mp4',
  'audio/x-m4a',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/jpeg',
  'image/png',
  'image/webp',
]

export const MATERIAL_ACCEPT_ATTRIBUTE = MATERIAL_MIME_TYPES.concat(
  '.mp4', '.mov', '.webm', '.mp3', '.m4a', '.pdf', '.doc', '.docx', '.jpg', '.jpeg', '.png',
).join(',')

/** 50 MB: el techo del plan gratuito de Supabase, no una decisión nuestra. */
export const MAX_MATERIAL_BYTES = 50 * 1024 * 1024

export function isAllowedMaterial(mimeType: string) {
  return MATERIAL_MIME_TYPES.includes(mimeType)
}

/** De qué tipo es un archivo, para no hacérselo elegir al administrador. */
export function tipoDeMaterial(mimeType: string) {
  if (mimeType.startsWith('video/')) return 'video' as const
  if (mimeType.startsWith('audio/')) return 'audio' as const
  if (mimeType.startsWith('image/')) return 'imagen' as const
  return 'pdf' as const
}
