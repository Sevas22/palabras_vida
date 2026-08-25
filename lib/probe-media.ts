import type { ContentKind } from '@/lib/content'

export type MediaProbe = { durationSeconds: number | null; kind: ContentKind }

/**
 * Lee los metadatos del archivo en el navegador, sin subirlo.
 *
 * Importante para este proyecto: un .mp4 exportado desde una grabadora suele
 * ser SOLO audio, pero el navegador lo reporta como 'video/mp4'. La única
 * forma de saberlo es cargarlo y mirar si trae imagen (videoWidth > 0).
 */
export function probeMedia(file: File): Promise<MediaProbe> {
  return new Promise((resolve) => {
    const looksLikeVideo = file.type.startsWith('video/')
    const element = document.createElement(looksLikeVideo ? 'video' : 'audio')
    const objectUrl = URL.createObjectURL(file)

    const finish = (probe: MediaProbe) => {
      URL.revokeObjectURL(objectUrl)
      element.removeAttribute('src')
      resolve(probe)
    }

    element.preload = 'metadata'

    element.onloadedmetadata = () => {
      const duration = Number.isFinite(element.duration) && element.duration > 0
        ? Math.round(element.duration)
        : null

      const hasPicture = looksLikeVideo && (element as HTMLVideoElement).videoWidth > 0
      finish({ durationSeconds: duration, kind: hasPicture ? 'video' : 'audio' })
    }

    // Si el navegador no puede leerlo, seguimos: el servidor valida igual.
    element.onerror = () => finish({ durationSeconds: null, kind: looksLikeVideo ? 'video' : 'audio' })

    element.src = objectUrl
  })
}
