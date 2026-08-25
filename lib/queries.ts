import 'server-only'
import { db } from '@/lib/db'
import { toContentItem, type ContentItem, type ContentKind } from '@/lib/content'

export type AdminStats = {
  total: number
  thisMonth: number
  totalPlays: number
  publishedAudio: number
  lastPublishedAt: string | null
}

/**
 * Traduce el fallo de Postgres a algo accionable, y distingue entorno: en
 * Vercel no existe .env.local, así que mandar a revisarlo es un callejón.
 */
function describeDbError(message: string): string {
  const enVercel = Boolean(process.env.VERCEL)
  const donde = enVercel
    ? 'Vercel → Settings → Environment Variables. Ojo: Vercel solo aplica los cambios en un despliegue NUEVO, así que después hay que redesplegar (Deployments → ⋯ → Redeploy).'
    : 'el archivo .env.local.'

  if (/password authentication failed/i.test(message)) {
    return `La contraseña de DATABASE_URL no coincide con la de Neon. Revisa la cadena completa en ${donde}`
  }
  if (/does not exist|relation .* does not exist/i.test(message)) {
    return `Faltan las tablas. Ejecuta: pnpm db:migrate apuntando a esta base de datos.`
  }
  if (/fetch failed|ENOTFOUND|getaddrinfo/i.test(message)) {
    return `No se pudo contactar a Neon. Revisa el host de DATABASE_URL en ${donde}`
  }
  if (/Falta DATABASE_URL/i.test(message)) {
    return `DATABASE_URL no está configurada. Añádela en ${donde}`
  }

  return `${message}. Revisa la configuración en ${donde}`
}

export type AdminDashboard = {
  items: ContentItem[]
  stats: AdminStats
  /** Mensaje a mostrar si Neon todavía no responde. */
  connectionError: string | null
}

/**
 * Contenido publicado para el sitio público. Si la base de datos no está
 * disponible devuelve una lista vacía en lugar de tumbar la página — así el
 * sitio sigue en pie durante un corte.
 */
export async function getPublishedContent(kind?: ContentKind, limit = 12): Promise<ContentItem[]> {
  try {
    const filter = kind ?? null
    const rows = await db()`
      select *
      from content
      where status = 'published'
        and (${filter}::text is null or kind = ${filter}::text)
      order by published_at desc nulls last
      limit ${limit}
    `
    return rows.map(toContentItem)
  } catch (error) {
    console.error('[queries] no se pudo leer el contenido publicado:', (error as Error).message)
    return []
  }
}

/** El panel ve todo, incluidos los borradores. */
export async function getAdminDashboard(): Promise<AdminDashboard> {
  const empty: AdminStats = {
    total: 0,
    thisMonth: 0,
    totalPlays: 0,
    publishedAudio: 0,
    lastPublishedAt: null,
  }

  try {
    const sql = db()

    // Las estadísticas las calcula Postgres: traer todas las filas solo para
    // sumarlas en JS deja de funcionar cuando haya cientos de episodios.
    const [rows, stats] = await Promise.all([
      sql`select * from content order by created_at desc`,
      sql`
        select
          count(*)                                                          as total,
          count(*) filter (where created_at >= date_trunc('month', now()))  as this_month,
          coalesce(sum(play_count), 0)                                      as total_plays,
          count(*) filter (where kind = 'audio' and status = 'published')   as published_audio,
          max(published_at)                                                 as last_published_at
        from content
      `,
    ])

    const row = stats[0]

    return {
      items: rows.map(toContentItem),
      stats: {
        total: Number(row.total),
        thisMonth: Number(row.this_month),
        totalPlays: Number(row.total_plays),
        publishedAudio: Number(row.published_audio),
        // max(published_at) llega como Date desde el driver, no como string.
        lastPublishedAt: (row.last_published_at as Date | null)?.toISOString() ?? null,
      },
      connectionError: null,
    }
  } catch (error) {
    return { items: [], stats: empty, connectionError: describeDbError((error as Error).message) }
  }
}
