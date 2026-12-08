/**
 * Revisa que el almacenamiento de Supabase esté listo, sin tener que subir
 * un archivo de verdad para enterarse.
 *
 * Existe porque el fallo real llega tarde y disfrazado: quien se inscribe ve
 * "no pudimos guardar tu comprobante" y el motivo técnico se queda en el
 * registro del servidor. Esto lo pregunta de frente, antes de que le pase a
 * nadie.
 *
 *   node scripts/revisar-supabase.mjs
 *
 * No escribe nada: solo pregunta y cuenta lo que encuentra.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

/** Los tres buckets que el proyecto da por hechos. */
const BUCKETS = [
  { nombre: 'media', publico: true, para: 'prédicas, portadas y recursos gratuitos' },
  { nombre: 'privado', publico: false, para: 'los comprobantes de pago' },
  { nombre: 'curso', publico: false, para: 'el material de las clases de FORMA' },
]

function leerEnv() {
  const env = {}
  let crudo
  try {
    crudo = readFileSync(join(ROOT, '.env.local'), 'utf8')
  } catch {
    return env
  }
  for (const linea of crudo.split('\n')) {
    const encontrado = /^([A-Z0-9_]+)\s*=\s*(.*)$/.exec(linea.trim())
    if (encontrado) env[encontrado[1]] = encontrado[2].replace(/^["']|["']$/g, '')
  }
  return env
}

function salir(mensaje) {
  console.error(`\n✗ ${mensaje}\n`)
  process.exit(1)
}

const env = { ...leerEnv(), ...process.env }
const url = env.NEXT_PUBLIC_SUPABASE_URL
const clave = env.SUPABASE_SERVICE_ROLE_KEY

if (!url) salir('Falta NEXT_PUBLIC_SUPABASE_URL en .env.local.')
if (!clave) salir('Falta SUPABASE_SERVICE_ROLE_KEY en .env.local.')

const ref = /^https:\/\/([a-z0-9]+)\.supabase\.(co|com)/i.exec(url)?.[1] ?? '(dominio propio)'
console.log(`\nProyecto:  ${ref}`)
console.log(`URL:       ${url}`)
console.log(`Clave:     ${clave.slice(0, 10)}… (${clave.length} caracteres)`)

if (/^sb_publishable_/.test(clave)) {
  salir(
    'Esa es la clave PUBLICABLE y no puede escribir en los buckets.\n' +
      '  Necesitas la secreta: Project Settings → API Keys → "Secret keys".',
  )
}

const cabeceras = { apikey: clave, Authorization: `Bearer ${clave}` }

let respuesta
try {
  respuesta = await fetch(`${url}/storage/v1/bucket`, { headers: cabeceras })
} catch (fallo) {
  salir(`No se pudo contactar a Supabase: ${fallo.message}`)
}

const cuerpo = await respuesta.text()

if (!respuesta.ok) {
  let mensaje = cuerpo.slice(0, 200)
  try {
    mensaje = JSON.parse(cuerpo).message ?? mensaje
  } catch {
    /* el cuerpo no era JSON; se muestra tal cual */
  }

  // "Invalid Compact JWS" es Storage intentando leer la clave como un JWT.
  // Dice poco por sí solo y manda a buscar el fallo donde no está.
  if (/invalid compact jws|invalid api key/i.test(mensaje)) {
    salir(
      `Supabase no reconoce esa clave en el proyecto ${ref} (${mensaje}).\n` +
        '  Suele ser la clave de otro proyecto, o quedarse corta al copiarla.\n' +
        `  Cópiala entera desde Project Settings → API Keys → "Secret keys" del proyecto ${ref}.`,
    )
  }

  salir(`Supabase respondió ${respuesta.status}: ${mensaje}`)
}

console.log('\n✓ La clave sirve.\n')

const encontrados = new Map(JSON.parse(cuerpo).map((bucket) => [bucket.name, bucket]))
let faltan = 0

for (const { nombre, publico, para } of BUCKETS) {
  const bucket = encontrados.get(nombre)

  if (!bucket) {
    console.log(`  ✗ ${nombre.padEnd(8)} no existe — ahí van ${para}`)
    faltan++
    continue
  }

  // Un bucket privado abierto al público es peor que uno que falta: los
  // comprobantes llevan el nombre de la persona y un número de cuenta.
  if (bucket.public !== publico) {
    console.log(
      `  ! ${nombre.padEnd(8)} está ${bucket.public ? 'PÚBLICO' : 'privado'} y debería estar ${publico ? 'público' : 'PRIVADO'}`,
    )
    faltan++
    continue
  }

  console.log(`  ✓ ${nombre.padEnd(8)} ${bucket.public ? 'público ' : 'privado '} — ${para}`)
}

if (faltan > 0) {
  salir(
    `Faltan ${faltan} bucket(s) por arreglar.\n` +
      '  Ejecuta db/supabase/storage.sql en el SQL Editor de Supabase.',
  )
}

console.log('\n✓ Los tres buckets están como deben. Las subidas deberían funcionar.\n')
