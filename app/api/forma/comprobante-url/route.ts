import { NextResponse } from 'next/server'
import { usuarioActual } from '@/lib/sesion'
import { createStorageClient, describeStorageError, storageConfigError } from '@/lib/supabase-admin'
import { BUCKET_PRIVADO } from '@/lib/storage'
import { extensionOf, isAllowedComprobante, MAX_COMPROBANTE_BYTES } from '@/lib/media'

/**
 * URL firmada para que un ESTUDIANTE suba su comprobante.
 *
 * Ruta aparte de /api/admin/upload-url a propósito: aquella pide sesión de
 * administrador, y aquí quien sube es quien se está inscribiendo. Mezclar
 * las dos obligaría a aflojar la comprobación de la del panel, que es la que
 * protege la carga de contenido.
 *
 * El archivo aterriza en el bucket CERRADO: un comprobante lleva el nombre
 * de la persona y un número de cuenta.
 */
export async function POST(request: Request) {
  const usuario = await usuarioActual()
  if (!usuario) {
    return NextResponse.json({ error: 'Necesitas iniciar sesión.' }, { status: 401 })
  }

  const problemaConfig = storageConfigError()
  if (problemaConfig) {
    console.error('[comprobante-url]', problemaConfig)
    return NextResponse.json(
      { error: 'El almacenamiento no está configurado. Avísale al administrador.' },
      { status: 503 },
    )
  }

  let body: { fileName?: string; mimeType?: string; sizeBytes?: number }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Petición inválida.' }, { status: 400 })
  }

  const { fileName, mimeType, sizeBytes } = body

  if (!fileName || !mimeType || typeof sizeBytes !== 'number') {
    return NextResponse.json({ error: 'Faltan datos del archivo.' }, { status: 400 })
  }

  if (!isAllowedComprobante(mimeType)) {
    return NextResponse.json(
      { error: `Ese archivo no sirve (${mimeType}). Sube una foto o el PDF del banco.` },
      { status: 415 },
    )
  }

  if (sizeBytes > MAX_COMPROBANTE_BYTES) {
    return NextResponse.json(
      {
        error: `El archivo pesa ${(sizeBytes / 1024 / 1024).toFixed(1)} MB y el máximo son ${MAX_COMPROBANTE_BYTES / 1024 / 1024} MB.`,
      },
      { status: 413 },
    )
  }

  // El nombre es un uuid, no el del usuario ni el del archivo original: la
  // ruta viaja en la petición y no tiene por qué contar de quién es el pago.
  const año = new Date().getFullYear()
  const storagePath = `comprobantes/${año}/${crypto.randomUUID()}.${extensionOf(fileName)}`

  const { data, error } = await createStorageClient()
    .storage.from(BUCKET_PRIVADO)
    .createSignedUploadUrl(storagePath)

  if (error || !data) {
    // Al otro lado hay alguien inscribiéndose, no el administrador: "Invalid
    // Compact JWS" o "revisa SUPABASE_SERVICE_ROLE_KEY" no le dicen nada y le
    // hacen pensar que hizo algo mal. El detalle, que sí es accionable, va al
    // registro del servidor, que es donde lo va a leer quien puede arreglarlo.
    console.error(
      '[comprobante-url] Supabase rechazó la firma:',
      error?.message,
      '—',
      describeStorageError(error?.message),
    )
    return NextResponse.json(
      {
        error:
          'No pudimos guardar tu comprobante. No es culpa tuya: avísale a la escuela y lo revisamos.',
      },
      { status: 502 },
    )
  }

  return NextResponse.json({ storagePath: data.path, signedUrl: data.signedUrl })
}
