/**
 * Aplica las migraciones de db/migrations contra Neon.
 *
 * Ejecutar con:  pnpm db:migrate
 *
 * Lleva registro en la tabla schema_migrations, así que es seguro correrlo
 * varias veces: solo aplica lo que falte. Cada archivo corre dentro de una
 * transacción — si algo falla, no queda a medias.
 */
import { readdir, readFile } from 'node:fs/promises'
import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import pg from 'pg'
import { sslPara } from './ca-supabase.mjs'

const ROOT = join(import.meta.dirname, '..')
const MIGRATIONS_DIR = join(ROOT, 'db', 'neon', 'migrations')

/**
 * Carga .env.local si existe y la variable no viene ya del entorno.
 * Node 20 no trae --env-file-if-exists, y en Vercel o CI no hay archivo:
 * las variables llegan del entorno. Esto cubre los dos casos.
 */
function loadLocalEnv() {
  const file = join(ROOT, '.env.local')
  if (!existsSync(file)) return

  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = /^\s*([\w.-]+)\s*=\s*(.*)$/.exec(line)
    if (!match || line.trimStart().startsWith('#')) continue

    const [, key, rawValue] = match
    if (process.env[key] !== undefined) continue

    process.env[key] = rawValue.trim().replace(/^["']|["']$/g, '')
  }
}

loadLocalEnv()

if (!process.env.DATABASE_URL) {
  console.error('Falta DATABASE_URL. Ponla en .env.local o en el entorno.')
  process.exit(1)
}

// sslmode/channel_binding en la URL disparan un aviso de deprecación en pg.
// Pasamos TLS explícito: mismo nivel de verificación, sin el ruido.
const url = new URL(process.env.DATABASE_URL)
url.searchParams.delete('sslmode')
url.searchParams.delete('channel_binding')

const client = new pg.Client({
  connectionString: url.toString(),
  ssl: sslPara(url.hostname, ROOT),
})
await client.connect()

try {
  await client.query(`
    create table if not exists schema_migrations (
      name        text primary key,
      applied_at  timestamptz not null default now()
    )
  `)

  const { rows } = await client.query('select name from schema_migrations')
  const applied = new Set(rows.map((row) => row.name))

  const files = (await readdir(MIGRATIONS_DIR)).filter((name) => name.endsWith('.sql')).sort()

  let ran = 0
  for (const file of files) {
    if (applied.has(file)) {
      console.log(`  ·  ${file} (ya aplicada)`)
      continue
    }

    const sql = await readFile(join(MIGRATIONS_DIR, file), 'utf8')

    await client.query('begin')
    try {
      await client.query(sql)
      await client.query('insert into schema_migrations (name) values ($1)', [file])
      await client.query('commit')
      console.log(`  ✓  ${file}`)
      ran++
    } catch (error) {
      await client.query('rollback')
      console.error(`  ✗  ${file}: ${error.message}`)
      process.exit(1)
    }
  }

  console.log(ran === 0 ? '\nBase de datos ya estaba al día.' : `\n${ran} migración(es) aplicada(s).`)
} finally {
  await client.end()
}
