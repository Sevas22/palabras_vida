import type { ContentKind } from '@/lib/content'

/** Debe coincidir con allowed_mime_types del bucket en 0002_storage.sql */
export const ALLOWED_MIME_TYPES: Record<ContentKind, string[]> = {
  audio: ['audio/mpeg', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/ogg', 'audio/wav', 'audio/webm'],
  video: ['video/mp4', 'video/quicktime', 'video/webm'],
}

export const ACCEPT_ATTRIBUTE = [...ALLOWED_MIME_TYPES.audio, ...ALLOWED_MIME_TYPES.video]
  .concat('.mp3', '.m4a', '.mp4', '.mov', '.wav', '.ogg')
  .join(',')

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
