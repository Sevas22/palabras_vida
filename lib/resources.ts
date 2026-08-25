import { publicMediaUrl } from '@/lib/storage'

export type ResourceKind = 'archivo' | 'enlace' | 'texto' | 'imagen'
export type ResourceStatus = 'draft' | 'published'

export type ResourceRow = {
  id: string
  kind: ResourceKind
  title: string
  slug: string
  description: string
  category: string | null
  storage_path: string | null
  file_size_bytes: number | null
  mime_type: string | null
  external_url: string | null
  body: string | null
  thumbnail_path: string | null
  featured: boolean
  download_count: number
  status: ResourceStatus
  published_at: string | null
  created_at: string
  updated_at: string
}

export type ResourceItem = ResourceRow & {
  /** Archivo o enlace listo para usar; null si el recurso es texto. */
  fileUrl: string | null
  coverUrl: string | null
  /** A dónde lleva pulsar la tarjeta. */
  href: string
  /** true si abre fuera del sitio. */
  isExternal: boolean
}

export const RESOURCE_LABELS: Record<ResourceKind, string> = {
  archivo: 'Documento',
  enlace: 'Enlace',
  texto: 'Lectura',
  imagen: 'Imagen',
}

/** Verbo del botón según lo que el visitante va a hacer con el recurso. */
export const RESOURCE_ACTIONS: Record<ResourceKind, string> = {
  archivo: 'Descargar',
  enlace: 'Abrir enlace',
  texto: 'Leer',
  imagen: 'Ver imagen',
}

export function toResourceItem(row: Record<string, unknown>): ResourceItem {
  const base = row as unknown as ResourceRow
  const storagePath = (row.storage_path as string | null) ?? null
  const thumbnailPath = (row.thumbnail_path as string | null) ?? null
  const externalUrl = (row.external_url as string | null) ?? null

  const fileUrl = storagePath ? publicMediaUrl(storagePath) : externalUrl

  return {
    ...base,
    file_size_bytes: row.file_size_bytes == null ? null : Number(row.file_size_bytes),
    published_at: toIso(row.published_at),
    created_at: toIso(row.created_at)!,
    updated_at: toIso(row.updated_at)!,
    fileUrl,
    coverUrl: thumbnailPath ? publicMediaUrl(thumbnailPath) : null,
    // El texto vive en una página del sitio; el resto apunta al archivo o
    // al enlace directamente.
    href: base.kind === 'texto' ? `/recursos/${base.slug}` : (fileUrl ?? '#'),
    isExternal: base.kind === 'enlace',
  }
}

function toIso(value: unknown): string | null {
  if (value == null) return null
  return value instanceof Date ? value.toISOString() : String(value)
}
