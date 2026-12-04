import { NextResponse } from 'next/server'
import { guardiaAdmin } from '@/lib/guardia'
import { createStorageClient, describeStorageError, storageConfigError } from '@/lib/supabase-admin'
import { BUCKET_CURSO } from '@/lib/storage'
import { extensionOf, isAllowedMaterial, MAX_MATERIAL_BYTES } from '@/lib/media'

/**
 * URL firmada para subir el material de una clase al bucket cerrado.
 *
 * Aparte de /api/admin/upload-url porque aquel escribe en el bucket público,
 * que es justo donde no puede acabar el contenido pagado.
 */
export async function POST(request: Request) {
  if (!(await guardiaAdmin()).permitido) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 })
  }

  const problemaConfig = storageConfigError()
  if (problemaConfig) {
    console.error('[material-url]', problemaConfig)
    return NextResponse.json({ error: 'El almacenamiento no está configurado.' }, { status: 503 })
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

  if (!isAllowedMaterial(mimeType)) {
    return NextResponse.json({ error: `Ese tipo de archivo no sirve (${mimeType}).` }, { status: 415 })
  }

  if (sizeBytes > MAX_MATERIAL_BYTES) {
    // El mensaje dice la salida, no solo el problema: mientras el proyecto
    // esté en el plan gratuito, un video de clase nunca va a caber aquí.
    return NextResponse.json(
      {
        error: `El archivo pesa ${(sizeBytes / 1024 / 1024).toFixed(0)} MB y Supabase no acepta más de ${MAX_MATERIAL_BYTES / 1024 / 1024} MB. Súbelo a YouTube o Vimeo y pega el enlace.`,
      },
      { status: 413 },
    )
  }

  const año = new Date().getFullYear()
  const storagePath = `clases/${año}/${crypto.randomUUID()}.${extensionOf(fileName)}`

  const { data, error } = await createStorageClient()
    .storage.from(BUCKET_CURSO)
    .createSignedUploadUrl(storagePath)

  if (error || !data) {
    console.error('[material-url] Supabase rechazó la firma:', error?.message)
    return NextResponse.json({ error: describeStorageError(error?.message) }, { status: 502 })
  }

  return NextResponse.json({ storagePath: data.path, signedUrl: data.signedUrl })
}
