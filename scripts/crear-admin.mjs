/**
 * Crea el primer usuario administrador de FORMA.
 *
 *   pnpm crear-admin correo@ejemplo.com "Nombre Apellido"
 *
 * La contraseña se saca de la variable PASSWORD si está puesta; si no, se
 * genera una al azar y se imprime UNA sola vez. No se pasa como argumento a
 * propósito: los argumentos quedan en el historial del terminal y en la
 * lista de procesos, donde los puede leer cualquiera que entre después.
 *
 * Si el correo ya existe, actualiza su contraseña y lo asciende a admin, que
 * es justo lo que hace falta cuando alguien la olvida.
 */
import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import pg from 'pg'
import { sslPara } from './ca-supabase.mjs'

const ROOT = join(import.meta.dirname, '..')

function cargarEnvLocal() {
  const archivo = join(ROOT, '.env.local')
  if (!existsSync(archivo)) return

  for (const linea of readFileSync(archivo, 'utf8').split(/\r?\n/)) {
    const coincide = /^\s*([\w.-]+)\s*=\s*(.*)$/.exec(linea)
    if (!coincide || linea.trimStart().startsWith('#')) continue
    const [, clave, valor] = coincide
    if (process.env[clave] === undefined) {
      process.env[clave] = valor.trim().replace(/^["']|["']$/g, '')
    }
  }
}

cargarEnvLocal()

const [email, nombreCompleto] = process.argv.slice(2)

if (!email || !email.includes('@')) {
  console.error('Uso: pnpm crear-admin correo@ejemplo.com "Nombre Apellido"')
  process.exit(1)
}
if (!process.env.DATABASE_URL) {
  console.error('Falta DATABASE_URL. Ponla en .env.local o en el entorno.')
  process.exit(1)
}

// Mismo formato que lib/passwords.ts: pbkdf2$iteraciones$sal$hash
const ITERACIONES = 600_000

function aBase64(bytes) {
  return Buffer.from(bytes).toString('base64')
}

async function cifrar(password) {
  const sal = crypto.getRandomValues(new Uint8Array(16))
  const clave = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  )
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: sal, iterations: ITERACIONES, hash: 'SHA-256' },
    clave,
    256,
  )
  return `pbkdf2$${ITERACIONES}$${aBase64(sal)}$${aBase64(new Uint8Array(bits))}`
}

/** 24 caracteres al azar: larga de sobra y legible para dictarla una vez. */
function passwordAlAzar() {
  const alfabeto = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = crypto.getRandomValues(new Uint8Array(24))
  return [...bytes].map((byte) => alfabeto[byte % alfabeto.length]).join('')
}

const password = process.env.PASSWORD || passwordAlAzar()
const generada = !process.env.PASSWORD

if (password.length < 8) {
  console.error('La contraseña debe tener al menos 8 caracteres.')
  process.exit(1)
}

const url = new URL(process.env.DATABASE_URL)
url.searchParams.delete('sslmode')
url.searchParams.delete('channel_binding')

const cliente = new pg.Client({
  connectionString: url.toString(),
  ssl: sslPara(url.hostname, ROOT),
})
await cliente.connect()

try {
  const partes = (nombreCompleto ?? '').trim().split(/\s+/).filter(Boolean)
  const nombre = partes[0] || 'Administrador'
  const apellido = partes.slice(1).join(' ')

  const { rows } = await cliente.query(
    `insert into usuarios (nombre, apellido, email, password_hash, rol)
     values ($1, $2, $3, $4, 'admin')
     on conflict (email) do update
       set password_hash = excluded.password_hash,
           rol           = 'admin',
           activo        = true
     returning id, email, (xmax = 0) as creado`,
    [nombre, apellido, email.trim().toLowerCase(), await cifrar(password)],
  )

  const fila = rows[0]

  // Si se le cambia la contraseña, las sesiones viejas dejan de valer.
  await cliente.query('delete from sesiones where usuario_id = $1', [fila.id])

  console.log('')
  console.log(fila.creado ? '  ✓  Administrador creado' : '  ✓  Administrador actualizado')
  console.log(`     correo: ${fila.email}`)
  if (generada) {
    console.log(`     contraseña: ${password}`)
    console.log('')
    console.log('     Guárdala ahora: no se vuelve a mostrar.')
  } else {
    console.log('     contraseña: la que pusiste en PASSWORD')
  }
  console.log('')
  console.log('     Entra en /forma/entrar')
  console.log('')
} finally {
  await cliente.end()
}
