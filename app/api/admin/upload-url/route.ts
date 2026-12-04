import { NextResponse } from 'next/server'
import { esAdministrador } from '@/lib/guardia'
import { createStorageClient, describeStorageError, storageConfigError } from '@/lib/supabase-admin'
import { MEDIA_BUCKET } from '@/lib/storage'
import { maxUploadBytes, slugify } from '@/lib/content'
import {
  extensionOf,
  isAllowedDocument,
  isAllowedImage,
  isAllowedMime,
  kindFromMime,
  MAX_DOCUMENT_BYTES,
  MAX_IMAGE_BYTES,
} from '@/lib/media'

/**
 * Emite una URL firmada para que el navegador suba el archivo DIRECTO a
 * Supabase. Es a propósito: un mp4 de 40 MB no cabe en el cuerpo de una
 * función serverless (el tope de Vercel son ~4.5 MB), así que el archivo
 * nunca pasa por nuestro servidor.
 */
export async function POST(request: Request) {
  if (!(await esAdministrador())) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 })
  }

  const configError = storageConfigError()
  if (configError) {
    console.error('[upload-url]', configError)
    return NextResponse.json({ error: configError }, { status: 503 })
  }

  let body: {
    fileName?: string
    mimeType?: string
    sizeBytes?: number
    title?: string
    /**
     * Qué se sube y, con ello, dónde aterriza y qué formatos valen:
     *   media     audio o video de la prédica
     *   cover     portada del mensaje
     *   poster    afiche de un evento
     *   resource  documento descargable
     *   image     imagen de la sección Recursos
     */
    purpose?: 'media' | 'cover' | 'poster' | 'resource' | 'image'
  }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Petición inválida.' }, { status: 400 })
  }

  const { fileName, mimeType, sizeBytes, title, purpose = 'media' } = body

  // Cada propósito trae su validador, su tope y su carpeta.
  const REGLAS = {
    media:    { valida: isAllowedMime,     tope: maxUploadBytes(),   carpeta: null,        que: 'El archivo' },
    cover:    { valida: isAllowedImage,    tope: MAX_IMAGE_BYTES,    carpeta: 'portadas',  que: 'La imagen' },
    poster:   { valida: isAllowedImage,    tope: MAX_IMAGE_BYTES,    carpeta: 'afiches',   que: 'El afiche' },
    image:    { valida: isAllowedImage,    tope: MAX_IMAGE_BYTES,    carpeta: 'recursos',  que: 'La imagen' },
    resource: { valida: isAllowedDocument, tope: MAX_DOCUMENT_BYTES, carpeta: 'recursos',  que: 'El documento' },
  } as const

  const regla = REGLAS[purpose] ?? REGLAS.media

  if (!fileName || !mimeType || typeof sizeBytes !== 'number') {
    return NextResponse.json({ error: 'Faltan datos del archivo.' }, { status: 400 })
  }

  if (!regla.valida(mimeType)) {
    const sugerencia =
      purpose === 'resource'
        ? 'Usa pdf, doc o docx.'
        : purpose === 'media'
          ? 'Usa mp3, m4a, mp4, mov, wav u ogg.'
          : 'Usa jpg, png o webp.'
    return NextResponse.json(
      { error: `Formato no permitido (${mimeType}). ${sugerencia}` },
      { status: 415 },
    )
  }

  const limit = regla.tope
  if (sizeBytes > limit) {
    return NextResponse.json(
      {
        error: `${regla.que} pesa ${(sizeBytes / 1024 / 1024).toFixed(1)} MB y el máximo son ${(limit / 1024 / 1024).toFixed(0)} MB.`,
      },
      { status: 413 },
    )
  }

  const kind = purpose === 'media' ? kindFromMime(mimeType)! : 'audio'
  const carpeta = regla.carpeta ?? kind
  const year = new Date().getFullYear()
  // Sufijo aleatorio: dos prédicas con el mismo título no se pisan.
  const suffix = crypto.randomUUID().slice(0, 8)
  const base = slugify(title || fileName) || 'contenido'
  const storagePath = `${carpeta}/${year}/${base}-${suffix}.${extensionOf(fileName)}`

  const { data, error } = await createStorageClient()
    .storage.from(MEDIA_BUCKET)
    .createSignedUploadUrl(storagePath)

  if (error || !data) {
    console.error('[upload-url] Supabase rechazó la firma:', error?.message)
    return NextResponse.json({ error: describeStorageError(error?.message) }, { status: 502 })
  }

  // signedUrl permite subir con XHR y mostrar barra de progreso real.
  return NextResponse.json({
    storagePath: data.path,
    token: data.token,
    signedUrl: data.signedUrl,
    kind,
  })
}

/**
 * Borra un archivo recién subido cuyo registro en la base de datos falló.
 *
 * Sin esto, un fallo entre la subida y el INSERT deja el archivo ocupando
 * espacio para siempre: nadie lo ve en el sitio y nadie puede borrarlo desde
 * el panel, porque no existe la fila que lo representa.
 */
export async function DELETE(request: Request) {
  if (!(await esAdministrador())) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 })
  }

  let storagePath: unknown
  try {
    storagePath = (await request.json())?.storagePath
  } catch {
    return NextResponse.json({ error: 'Petición inválida.' }, { status: 400 })
  }

  // Solo rutas con la forma que genera este endpoint: evita que un fallo
  // (o una petición manipulada) borre cualquier otra cosa del bucket.
  if (typeof storagePath !== 'string' || !/^(audio|video|portadas|afiches|recursos)\/\d{4}\/[\w.-]+$/.test(storagePath)) {
    return NextResponse.json({ error: 'Ruta no válida.' }, { status: 400 })
  }

  const { error } = await createStorageClient().storage.from(MEDIA_BUCKET).remove([storagePath])

  if (error) {
    console.error('[upload-url] no se pudo limpiar el huérfano:', storagePath, error.message)
    return NextResponse.json({ error: describeStorageError(error.message) }, { status: 502 })
  }

  return NextResponse.json({ ok: true })
}
