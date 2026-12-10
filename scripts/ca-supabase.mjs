import { readFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * La raíz pública de Supabase, para que los scripts verifiquen el certificado
 * igual que lo hace la aplicación.
 *
 * El certificado vive en un solo sitio, lib/supabase-ca.ts, y aquí se lee de
 * ahí en vez de copiarlo. La aplicación lo necesita como constante —en Vercel
 * solo se publican los archivos que el rastreo de dependencias alcanza, y un
 * .crt suelto se quedaría fuera—, y tener el mismo certificado escrito en tres
 * archivos es justo como se termina actualizando solo uno.
 *
 * Se guarda como cadena JSON, así que basta con recortarla y parsearla.
 */
export function caDeSupabase(raiz) {
  const fuente = readFileSync(join(raiz, 'lib', 'supabase-ca.ts'), 'utf8')
  const encontrado = /CA_SUPABASE\s*=\s*("(?:[^"\\]|\\.)*")/.exec(fuente)

  if (!encontrado) {
    throw new Error('No pude leer el certificado de lib/supabase-ca.ts.')
  }

  return JSON.parse(encontrado[1])
}

/** Supabase firma con su propia CA; cualquier otro Postgres usa las de Node. */
export function sslPara(hostname, raiz) {
  // Una base de desarrollo en este mismo equipo no lleva TLS.
  if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(hostname)) return false
  const esSupabase = /\.supabase\.(com|co)$/i.test(hostname)
  return esSupabase
    ? { rejectUnauthorized: true, ca: caDeSupabase(raiz) }
    : { rejectUnauthorized: true }
}
