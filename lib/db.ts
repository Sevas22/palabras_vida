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

/**
 * Errores que garantizan que la consulta NUNCA llegó a Postgres.
 *
 * Neon en plan gratuito suspende el cómputo tras unos minutos sin uso, y al
 * despertar su pooler puede devolver "password authentication failed" aunque
 * la contraseña sea correcta. Reintentar lo resuelve.
 *
 * La lista es corta a propósito: solo entra lo que con certeza no se ejecutó.
 * Un "connection terminated" a media consulta es ambiguo —el INSERT pudo haber
 * pasado— y reintentarlo duplicaría contenido.
 */
const NUNCA_LLEGO = /password authentication failed|fetch failed|ECONNREFUSED|ENOTFOUND|getaddrinfo|Connection refused/i

const INTENTOS = 3

function conReintentos(tag: SqlTag): SqlTag {
  return async (strings, ...values) => {
    let ultimo: unknown

    for (let intento = 0; intento < INTENTOS; intento++) {
      try {
        return await tag(strings, ...values)
      } catch (error) {
        ultimo = error
        if (!NUNCA_LLEGO.test((error as Error).message)) throw error

        // 300 ms, 600 ms: suficiente para que el cómputo termine de despertar.
        if (intento < INTENTOS - 1) {
          await new Promise((listo) => setTimeout(listo, 300 * 2 ** intento))
        }
      }
    }

    throw ultimo
  }
}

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
  cached ??= conReintentos(neon(process.env.DATABASE_URL) as unknown as SqlTag)
  return cached
}
