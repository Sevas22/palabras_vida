import 'server-only'

/**
 * Cifrado de contraseñas con PBKDF2 sobre Web Crypto.
 *
 * Sin dependencias a propósito: bcrypt y argon2 son binarios nativos que hay
 * que compilar por plataforma y dan problemas en serverless. PBKDF2 viene en
 * `crypto.subtle`, lo implementa OpenSSL por debajo —así que es rápido— y
 * está en la lista de algoritmos aceptados por OWASP.
 *
 * El formato guarda las iteraciones dentro del hash:
 *
 *     pbkdf2$600000$<sal en base64>$<hash en base64>
 *
 * Así, el día que haya que subirlas, las contraseñas viejas se siguen
 * verificando con las suyas y se rehacen al siguiente inicio de sesión.
 */

/** Recomendación de OWASP para PBKDF2-HMAC-SHA256. */
const ITERACIONES = 600_000
const BYTES_SAL = 16
const BYTES_CLAVE = 32

const codificador = new TextEncoder()

function aBase64(bytes: Uint8Array) {
  let binario = ''
  for (const byte of bytes) binario += String.fromCharCode(byte)
  return btoa(binario)
}

function desdeBase64(texto: string) {
  const binario = atob(texto)
  const bytes = new Uint8Array(binario.length)
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i)
  return bytes
}

async function derivar(password: string, sal: Uint8Array, iteraciones: number) {
  const clave = await crypto.subtle.importKey(
    'raw',
    codificador.encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  )

  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: sal, iterations: iteraciones, hash: 'SHA-256' },
    clave,
    BYTES_CLAVE * 8,
  )

  return new Uint8Array(bits)
}

/** Compara sin filtrar información por el tiempo que tarda. */
function igualEnTiempoConstante(a: Uint8Array, b: Uint8Array) {
  if (a.length !== b.length) return false
  let diferencia = 0
  for (let i = 0; i < a.length; i++) diferencia |= a[i] ^ b[i]
  return diferencia === 0
}

export async function cifrarPassword(password: string) {
  const sal = crypto.getRandomValues(new Uint8Array(BYTES_SAL))
  const hash = await derivar(password, sal, ITERACIONES)
  return `pbkdf2$${ITERACIONES}$${aBase64(sal)}$${aBase64(hash)}`
}

/**
 * Verifica contra el hash guardado. Nunca lanza: una fila corrupta o con un
 * formato que no reconocemos se trata como contraseña incorrecta, no como
 * un error 500 que delataría que ese usuario existe.
 */
export async function verificarPassword(password: string, almacenado: string) {
  const partes = almacenado.split('$')
  if (partes.length !== 4 || partes[0] !== 'pbkdf2') return false

  const iteraciones = Number(partes[1])
  if (!Number.isInteger(iteraciones) || iteraciones < 1_000) return false

  try {
    const sal = desdeBase64(partes[2])
    const esperado = desdeBase64(partes[3])
    const calculado = await derivar(password, sal, iteraciones)
    return igualEnTiempoConstante(calculado, esperado)
  } catch {
    return false
  }
}

/** true si el hash se generó con menos iteraciones de las que exigimos hoy. */
export function necesitaRecifrado(almacenado: string) {
  const iteraciones = Number(almacenado.split('$')[1])
  return !Number.isInteger(iteraciones) || iteraciones < ITERACIONES
}

// Las reglas viven en un módulo sin 'server-only' para que el formulario
// pueda avisar antes de enviar. Se reexportan para que el servidor siga
// pidiéndolas aquí y no haya dos sitios de donde sacarlas.
export { MINIMO_CARACTERES, problemaConPassword } from '@/lib/reglas-password'
