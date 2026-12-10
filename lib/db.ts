import 'server-only'
import { Pool } from 'pg'
import { CA_SUPABASE } from '@/lib/supabase-ca'

/**
 * Fila cruda de Postgres. Los valores llegan sin tipar: bigint viene como
 * string, las fechas como Date. Cada consulta normaliza lo suyo.
 */
export type DbRow = Record<string, unknown>

/**
 * La interfaz que ve el resto del proyecto: una etiqueta de plantilla que
 * devuelve filas como objetos. Se mantuvo igual al cambiar de Neon a Supabase
 * para que ninguna de las consultas tuviera que tocarse.
 */
type SqlTag = (strings: TemplateStringsArray, ...values: unknown[]) => Promise<DbRow[]>

/**
 * Errores que garantizan que la consulta NUNCA llegó a Postgres.
 *
 * Reintentar lo resuelve cuando el pooler estaba despertando o la red parpadeó.
 * La lista es corta a propósito: solo entra lo que con certeza no se ejecutó.
 * Un "connection terminated" a media consulta es ambiguo —el INSERT pudo haber
 * pasado— y reintentarlo duplicaría contenido.
 */
const NUNCA_LLEGO =
  /password authentication failed|fetch failed|ECONNREFUSED|ENOTFOUND|getaddrinfo|Connection refused|Connection terminated due to connection timeout|timeout exceeded when trying to connect/i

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

        // 300 ms, 600 ms: suficiente para que el pooler termine de despertar.
        if (intento < INTENTOS - 1) {
          await new Promise((listo) => setTimeout(listo, 300 * 2 ** intento))
        }
      }
    }

    throw ultimo
  }
}

/**
 * `sql`select ... where id = ${id}`` → { text: 'select ... where id = $1' }.
 *
 * Los valores NUNCA se pegan al texto: viajan aparte como parámetros, que es
 * lo que hace imposible la inyección. Por eso en el resto del proyecto los
 * fragmentos de SQL se escriben a mano y solo los datos van interpolados.
 */
function aConsulta(strings: TemplateStringsArray, values: unknown[]) {
  let texto = strings[0]
  for (let i = 0; i < values.length; i++) texto += `$${i + 1}${strings[i + 1]}`
  return { text: texto, values }
}

/**
 * El pool vive en globalThis y no en un módulo.
 *
 * En desarrollo, Next recarga los módulos en caliente con cada cambio; si el
 * pool viviera en el módulo, cada recarga abriría uno nuevo y dejaría el
 * anterior con sus conexiones colgando hasta agotar el cupo de Postgres.
 */
const guardado = globalThis as unknown as { __poolPalabras?: Pool }

function crearPool() {
  // El pooler de Supabase rechaza estos dos parámetros en la cadena; la capa
  // TLS se configura abajo, no por querystring.
  const url = new URL(process.env.DATABASE_URL!)
  url.searchParams.delete('sslmode')
  url.searchParams.delete('channel_binding')

  // Supabase firma su certificado con una autoridad propia, así que hay que
  // darle esa raíz para poder verificarlo; sin ella Node corta la conexión con
  // SELF_SIGNED_CERT_IN_CHAIN. Contra cualquier otro Postgres se usan las
  // autoridades que ya trae Node. En ningún caso se desactiva la verificación:
  // por ahí viaja la contraseña de la base.
  const esSupabase = /\.supabase\.(com|co)$/i.test(url.hostname)

  // Una base de desarrollo en este mismo equipo no lleva TLS: la contraseña
  // nunca sale de la máquina.
  const esLocal = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(url.hostname)

  return new Pool({
    connectionString: url.toString(),
    ssl: esLocal
      ? false
      : esSupabase
        ? { rejectUnauthorized: true, ca: CA_SUPABASE }
        : { rejectUnauthorized: true },
    // En serverless cada invocación puede ser un proceso nuevo, así que el
    // pool se mantiene pequeño: lo que se busca es reutilizar la conexión
    // dentro de una misma invocación, no sostener un pool grande.
    max: 3,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
  })
}

let cached: SqlTag | null = null

/**
 * Conexión a Postgres (Supabase) a través del pooler.
 *
 * Importante: se usan consultas sin nombre a propósito. El pooler en modo
 * transacción no soporta sentencias preparadas, y `pg` solo las prepara si se
 * le pasa un `name`, así que aquí nunca se pasa.
 */
export function db(): SqlTag {
  if (!process.env.DATABASE_URL) {
    throw new Error('Falta DATABASE_URL. Revisa .env.local (guíate por .env.example).')
  }

  if (!cached) {
    guardado.__poolPalabras ??= crearPool()
    const pool = guardado.__poolPalabras

    cached = conReintentos(async (strings, ...values) => {
      const { text, values: parametros } = aConsulta(strings, values)
      const resultado = await pool.query(text, parametros)
      return resultado.rows as DbRow[]
    })
  }

  return cached
}
