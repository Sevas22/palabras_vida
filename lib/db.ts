import 'server-only'
import { neon } from '@neondatabase/serverless'

/**
 * Fila cruda de Postgres. Los valores llegan sin tipar: bigint viene como
 * string, las fechas como Date. Cada consulta normaliza lo suyo.
 */
export type DbRow = Record<string, unknown>

/**
 * El tipo que expone el driver es una unión que cubre sus modos arrayMode y
 * fullResults. Nosotros usamos siempre el modo por defecto —filas como
 * objetos—, así que lo fijamos aquí en vez de desambiguar en cada consulta.
 */
type SqlTag = (strings: TemplateStringsArray, ...values: unknown[]) => Promise<DbRow[]>

let cached: SqlTag | null = null

/**
 * Conexión a Neon por HTTP: una petición por consulta, sin pool que mantener.
 * Es lo que conviene en serverless, donde cada invocación puede ser un proceso
 * nuevo y un pool tradicional agotaría las conexiones.
 */
export function db(): SqlTag {
  if (!process.env.DATABASE_URL) {
    throw new Error('Falta DATABASE_URL. Revisa .env.local (guíate por .env.example).')
  }
  cached ??= neon(process.env.DATABASE_URL) as unknown as SqlTag
  return cached
}
