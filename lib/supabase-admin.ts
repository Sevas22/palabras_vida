import 'server-only'
import { createClient } from '@supabase/supabase-js'

/**
 * Cliente de Supabase usado ÚNICAMENTE para el almacenamiento de archivos.
 * La base de datos es Neon; Supabase aquí solo guarda los mp4.
 *
 * La clave service_role da acceso total al bucket, así que este módulo lleva
 * 'server-only': el build falla si alguien lo importa desde el navegador.
 */
export function createStorageClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

/**
 * Comprueba la configuración ANTES de intentar la red.
 *
 * Sin esto, unas credenciales de plantilla producen un "fetch failed" que es
 * fácil confundir con un problema del bucket. Devuelve null si todo está bien,
 * o el mensaje a mostrar si falta algo.
 */
export function storageConfigError(): string | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !serviceKey) {
    return 'Supabase no está configurado: faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en .env.local. Los archivos se guardan ahí, no en Neon.'
  }

  // Deliberadamente laxo con el dominio: los planes de pago permiten dominio
  // propio. Lo que sí rechazamos son los valores de plantilla sin reemplazar.
  if (/reemplazame|xxxx|tu-proyecto|example\./i.test(url)) {
    return `NEXT_PUBLIC_SUPABASE_URL sigue con el valor de plantilla (${url}). Cópiala de Project Settings → Data API.`
  }

  try {
    if (new URL(url).protocol !== 'https:') throw new Error()
  } catch {
    return `NEXT_PUBLIC_SUPABASE_URL no es una URL https válida (${url}).`
  }

  // Confusión muy fácil: Supabase renombró sus claves. La "publishable"
  // (antes anon) es pública y NO puede escribir en el bucket; hace falta la
  // "secret" (antes service_role).
  if (/^sb_publishable_/.test(serviceKey)) {
    return 'Esa es la clave publishable (pública) y no puede subir archivos. Necesitas la SECRETA: Supabase → Project Settings → API Keys → pestaña "Secret keys" → sb_secret_...'
  }

  if (serviceKey.length < 20) {
    return 'SUPABASE_SERVICE_ROLE_KEY no parece una clave válida. Cópiala de Supabase → Project Settings → API Keys → "Secret keys".'
  }

  return null
}

/** El `ilhwdtyf...` de https://ilhwdtyf....supabase.co, para poder nombrarlo. */
function refDelProyecto(): string | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
  const encontrado = /^https:\/\/([a-z0-9]+)\.supabase\.(co|com)/i.exec(url)
  return encontrado ? encontrado[1] : null
}

/** Traduce el fallo de Supabase a algo accionable en vez de un genérico. */
export function describeStorageError(message: string | undefined): string {
  const text = message ?? ''

  // Los dos que salen cuando la clave no es de este proyecto. Storage dice
  // "Invalid Compact JWS" porque intenta leerla como un JWT y no lo es; el
  // resto de servicios dicen "Invalid API key". Pasa al cambiar de proyecto
  // y dejar pegada la clave del anterior, y el mensaje crudo no lo sugiere.
  if (/invalid compact jws|invalid api key/i.test(text)) {
    const ref = refDelProyecto()
    return `Supabase no reconoce esa clave${ref ? ` en el proyecto ${ref}` : ''}. Suele ser la de otro proyecto o estar cortada al copiarla: cópiala entera de Project Settings → API Keys → "Secret keys"${ref ? ` del proyecto ${ref}` : ''} y pégala en SUPABASE_SERVICE_ROLE_KEY.`
  }

  if (/bucket not found/i.test(text)) {
    return 'El bucket "media" no existe todavía. Ejecuta db/supabase/storage.sql en el SQL Editor de Supabase (no en el de Neon).'
  }
  if (/fetch failed|ENOTFOUND|ECONNREFUSED|getaddrinfo/i.test(text)) {
    return 'No se pudo contactar a Supabase. Revisa NEXT_PUBLIC_SUPABASE_URL y tu conexión a internet.'
  }
  if (/jwt|unauthorized|invalid.*key|signature/i.test(text)) {
    return 'Supabase rechazó la clave. Revisa que SUPABASE_SERVICE_ROLE_KEY sea la de service_role y no la anon.'
  }
  if (/exceeded.*maximum.*size|payload too large/i.test(text)) {
    return 'El archivo supera el límite del bucket. Súbelo en Storage → media → Settings → File size limit.'
  }

  return `Supabase rechazó la subida: ${text || 'error desconocido'}`
}
