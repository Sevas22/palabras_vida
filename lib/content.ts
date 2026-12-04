import { publicMediaUrl } from '@/lib/storage'

export type ContentKind = 'audio' | 'video'
export type ContentStatus = 'draft' | 'published'

export type ContentRow = {
  id: string
  kind: ContentKind
  title: string
  slug: string
  description: string
  series: string | null
  episode_label: string | null
  speaker: string | null
  storage_path: string | null
  file_size_bytes: number | null
  mime_type: string | null
  duration_seconds: number | null
  external_url: string | null
  thumbnail_url: string | null
  thumbnail_path: string | null
  /** A qué subpágina pertenece. null = todavía sin asignar. */
  seccion_id: string | null
  status: ContentStatus
  featured: boolean
  play_count: number
  published_at: string | null
  created_at: string
  updated_at: string
}

/** Lo que consumen los componentes: la fila más la URL ya resuelta. */
export type ContentItem = ContentRow & {
  mediaUrl: string | null
  /** Portada resuelta: la subida al bucket, o una externa, o nada. */
  coverUrl: string | null
}

/**
 * Normaliza una fila cruda de Postgres.
 *
 * Ojo con file_size_bytes: es bigint, y el driver lo devuelve como string
 * porque no cabe garantizado en un number de JS. Los tamaños de archivo aquí
 * son de megabytes, así que convertir es seguro.
 */
export function toContentItem(row: Record<string, unknown>): ContentItem {
  const storagePath = (row.storage_path as string | null) ?? null
  const externalUrl = (row.external_url as string | null) ?? null
  const thumbnailPath = (row.thumbnail_path as string | null) ?? null

  return {
    ...(row as unknown as ContentRow),
    file_size_bytes: row.file_size_bytes == null ? null : Number(row.file_size_bytes),
    // timestamptz llega como Date; el resto de la app espera ISO strings.
    published_at: toIso(row.published_at),
    created_at: toIso(row.created_at)!,
    updated_at: toIso(row.updated_at)!,
    mediaUrl: storagePath ? publicMediaUrl(storagePath) : externalUrl,
    coverUrl: thumbnailPath
      ? publicMediaUrl(thumbnailPath)
      : ((row.thumbnail_url as string | null) ?? null),
  }
}

function toIso(value: unknown): string | null {
  if (value == null) return null
  return value instanceof Date ? value.toISOString() : String(value)
}

/** Convierte un título en slug: "¿Vuelve a empezar?" → "vuelve-a-empezar" */
export function slugify(title: string) {
  return title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
}

export function maxUploadBytes() {
  const megabytes = Number(process.env.NEXT_PUBLIC_MAX_UPLOAD_MB ?? 50)
  return (Number.isFinite(megabytes) ? megabytes : 50) * 1024 * 1024
}
