/**
 * Importa a la plataforma las personas del formulario de inscripción.
 *
 *   node scripts/importar-inscritos.mjs <inscritos.json> [decisiones.json]             solo muestra el resumen
 *   node scripts/importar-inscritos.mjs <inscritos.json> [decisiones.json] --aplicar   guarda
 *
 * - Nadie recibe contraseña: la cuenta queda pendiente y se activa con su
 *   enlace personal (panel → Estudiantes → Accesos por enviar).
 * - Quien aparece como pagado o exento entra aprobado en las escuelas que pidió,
 *   con el módulo 1 abierto.
 * - Los demás quedan "en validación" en cada escuela que pidieron. El encargado
 *   revisa los comprobantes que llegaron por WhatsApp y aprueba en el panel.
 * - Se puede correr dos veces: no duplica ni pisa lo que la persona cambió.
 * - Todo va en una transacción: o entran todos o no entra nadie.
 *
 * `decisiones.json` corrige una fila del Excel: qué escuelas se dan por pagas.
 *   { "66": ["alcance"] }   las demás que pidió quedan en validación
 *
 * El resumen habla de filas y no de nombres: la salida de un terminal acaba
 * pegada en cualquier parte.
 */
import { existsSync, readFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { join } from 'node:path'
import pg from 'pg'
import { sslPara } from './ca-supabase.mjs'

const ROOT = join(import.meta.dirname, '..')
const SLUG = {
  Liderazgo: 'lideres',
  Predicadores: 'predicadores',
  'Líderes de Célula': 'lideres-celula',
  Alcance: 'alcance',
}

const env = join(ROOT, '.env.local')
if (!process.env.DATABASE_URL && existsSync(env)) {
  const linea = readFileSync(env, 'utf8').split(/\r?\n/).find((l) => /^\s*DATABASE_URL\s*=/.test(l))
  if (linea) process.env.DATABASE_URL = linea.replace(/^[^=]*=\s*/, '').trim().replace(/^["']|["']$/g, '')
}

const salir = (mensaje) => {
  console.error(`✗ ${mensaje}`)
  process.exit(1)
}

const aplicar = process.argv.includes('--aplicar')
const [archivo, archivoDecisiones] = process.argv.slice(2).filter((a) => !a.startsWith('--'))
if (!archivo) salir('Falta el archivo JSON de inscritos.')
if (!process.env.DATABASE_URL) salir('Falta DATABASE_URL.')
const decisiones = archivoDecisiones ? JSON.parse(readFileSync(archivoDecisiones, 'utf8')) : {}

/** "Ana María Pérez Gómez" → nombre "Ana María". El apellido nunca se pierde: va entero detrás. */
function partirNombre(completo) {
  if (!completo || /[(@]/.test(completo)) return { nombre: 'Estudiante', apellido: '', falta: true }
  const palabras = completo.split(' ')
  const corte = palabras.length >= 4 ? 2 : 1
  return { nombre: palabras.slice(0, corte).join(' '), apellido: palabras.slice(corte).join(' '), falta: palabras.length < 2 }
}

/** Qué matrículas entran aprobadas; el resto de lo que pidió queda en validación. */
function resolver(p, escuelas) {
  const estado = p['Pago (revisión 11 dic)']
  const via = estado === 'Exento' ? 'regalo' : 'comprobante'
  if (decisiones[p.fila]) return { abrir: decisiones[p.fila], via }
  if (estado === 'Sin soporte visto') return { abrir: [], via }
  // Pagó clases sueltas, no la matrícula: el archivo no dice de qué escuela.
  if (estado === 'Pagó 2 clases') return { abrir: [], via, duda: 'pagó 2 clases y no dice de qué escuela; queda en validación' }
  return {
    abrir: escuelas,
    via,
    duda: estado !== 'Exento' && escuelas.length > 1 ? `pagó y pidió ${escuelas.length} escuelas; se abren todas` : undefined,
  }
}

const avisos = []
const correos = new Set()
const personas = JSON.parse(readFileSync(archivo, 'utf8')).map((p) => {
  const email = p.Correo.toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) salir(`Fila ${p.fila}: correo inválido.`)
  if (correos.has(email)) salir(`Fila ${p.fila}: correo repetido en el archivo.`)
  correos.add(email)

  const escuelas = p.Escuelas.split(',').map((e) => SLUG[e.trim()] ?? salir(`Fila ${p.fila}: escuela desconocida.`))
  const nombre = partirNombre(p.Nombre)
  const pago = resolver(p, escuelas)
  if (pago.abrir.some((s) => !Object.values(SLUG).includes(s))) salir(`Fila ${p.fila}: decisión con escuela desconocida.`)

  if (nombre.falta) avisos.push(`Fila ${p.fila}: no escribió su nombre completo.`)
  if (!p['Celular (internacional)']) avisos.push(`Fila ${p.fila}: celular sin confirmar (${p['País']}).`)
  if (pago.duda) avisos.push(`Fila ${p.fila}: ${pago.duda} (${escuelas.join(', ')}).`)

  return {
    ...nombre, ...pago, email, fila: p.fila, escuelas,
    telefono: p['Celular (internacional)'] || p['Celular (como lo escribió)'],
    formulario: {
      escuelas,
      pais: p['País'],
      congregacion: p['Congregación'] || null,
      autorizacion: p['Autorización pastoral'] || null,
      pago: p['Pago (revisión 11 dic)'],
      inscrito_en: p['Primera inscripción'],
    },
  }
})

const url = new URL(process.env.DATABASE_URL)
url.searchParams.delete('sslmode')
url.searchParams.delete('channel_binding')
const local = ['localhost', '127.0.0.1'].includes(url.hostname)
const db = new pg.Client({ connectionString: url.toString(), ssl: local ? false : sslPara(url.hostname, ROOT) })
await db.connect()
console.log(`Base: ${local ? 'LOCAL de pruebas' : 'PRODUCCIÓN'}   Modo: ${aplicar ? 'GUARDAR' : 'solo resumen'}\n`)

const cuenta = { nuevas: 0, existentes: 0, aprobadas: 0, validacion: 0 }
try {
  await db.query('begin')

  const { rows: destinos } = await db.query(`
    select e.slug,
      (select c.id from cohortes c where c.escuela_id = e.id and c.estado <> 'cerrada'
        order by case c.estado when 'inscripciones' then 0 when 'en_curso' then 1 else 2 end, c.created_at desc
        limit 1) as cohorte,
      (select m.id from modulos m where m.escuela_id = e.id order by m.numero limit 1) as modulo
    from escuelas e`)
  const destino = new Map(destinos.map((d) => [d.slug, d]))

  for (const p of personas) {
    // Un hash al azar con el formato de siempre: ninguna clave lo abre.
    const hash = `pbkdf2$600000$${randomBytes(16).toString('base64')}$${randomBytes(32).toString('base64')}`
    const { rows: [u] } = await db.query(
      `insert into usuarios (nombre, apellido, email, telefono, password_hash, clave_pendiente, formulario)
       values ($1, $2, $3, $4, $5, true, $6::jsonb)
       on conflict (email) do update
         set telefono = coalesce(usuarios.telefono, excluded.telefono),
             formulario = excluded.formulario
       returning id, (xmax = 0) as nueva`,
      [p.nombre, p.apellido, p.email, p.telefono, hash, JSON.stringify(p.formulario)],
    )
    cuenta[u.nueva ? 'nuevas' : 'existentes']++

    for (const slug of new Set([...p.escuelas, ...p.abrir])) {
      const d = destino.get(slug)
      if (!d?.cohorte || !d?.modulo) throw new Error(`La escuela ${slug} no tiene promoción o módulos.`)
      const aprobada = p.abrir.includes(slug)
      const via = aprobada ? p.via : 'comprobante'
      const nota = `Formulario: ${p.formulario.pago}`

      const { rows: [i] } = await db.query(
        `insert into inscripciones (usuario_id, cohorte_id, estado, via, revisada_en, nota_admin)
         values ($1, $2, $3, $4, case when $3 = 'aprobada' then now() end, $5)
         on conflict (usuario_id, cohorte_id) do nothing returning id`,
        [u.id, d.cohorte, aprobada ? 'aprobada' : 'pendiente', via, nota],
      )
      // Ya estaba: puede que el encargado la haya decidido. No se toca.
      if (!i) continue
      cuenta[aprobada ? 'aprobadas' : 'validacion']++

      if (via === 'comprobante') {
        await db.query(
          `insert into pagos (inscripcion_id, concepto, tipo, estado, revisado_en, nota)
           values ($1, 'Matrícula', 'matricula', $2, case when $2 = 'aprobado' then now() end, $3)`,
          [i.id, aprobada ? 'aprobado' : 'pendiente', aprobada ? 'Soporte visto por WhatsApp, revisión del 11 de diciembre de 2026' : null],
        )
      }
      if (aprobada) {
        await db.query(
          `insert into accesos (usuario_id, modulo_id, via, nota) values ($1, $2, $3, $4)
           on conflict (usuario_id, modulo_id) where modulo_id is not null do nothing`,
          [u.id, d.modulo, via === 'regalo' ? 'regalo' : 'matricula', nota],
        )
      }
    }
  }

  await db.query(aplicar ? 'commit' : 'rollback')
} catch (error) {
  await db.query('rollback').catch(() => {})
  await db.end()
  salir(`No se guardó nada. ${error.message}`)
}
await db.end()

console.log(`Personas en el archivo:   ${personas.length}`)
console.log(`Cuentas nuevas:           ${cuenta.nuevas}`)
console.log(`Ya tenían cuenta:         ${cuenta.existentes}`)
console.log(`Con aula abierta:         ${personas.filter((p) => p.abrir.length > 0).length} personas`)
console.log(`En validación:            ${personas.filter((p) => p.abrir.length === 0).length} personas`)
console.log(`Matrículas aprobadas:     ${cuenta.aprobadas}`)
console.log(`Matrículas por validar:   ${cuenta.validacion}`)
if (avisos.length) console.log(`\nPor resolver (${avisos.length}):\n  ${avisos.join('\n  ')}`)
console.log(aplicar ? '\n✓ Guardado.' : '\nNo se guardó nada. Agrega --aplicar para guardar.')
