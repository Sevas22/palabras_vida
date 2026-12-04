/**
 * Subida desde el navegador con barra de progreso.
 *
 * Se usa XHR en vez de fetch porque fetch no expone el progreso de subida, y
 * en archivos de decenas de megas ver avanzar la barra es la diferencia entre
 * esperar tranquilo y pensar que se colgó.
 */
export type Purpose = 'media' | 'cover' | 'poster' | 'resource' | 'image'

function putWithProgress(signedUrl: string, file: File, onProgress: (percent: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest()
    request.open('PUT', signedUrl)
    request.setRequestHeader('content-type', file.type || 'application/octet-stream')

    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100))
    }
    request.onload = () =>
      request.status >= 200 && request.status < 300
        ? resolve()
        : reject(new Error(`Supabase rechazó el archivo (código ${request.status}).`))
    request.onerror = () => reject(new Error('Se perdió la conexión durante la subida.'))
    request.onabort = () => reject(new Error('Subida cancelada.'))

    request.send(file)
  })
}

/** Pide la URL firmada, sube el archivo y devuelve su ruta en el bucket. */
export async function subirArchivo(
  archivo: File,
  purpose: Purpose,
  title: string,
  onProgress: (percent: number) => void,
): Promise<string> {
  const firma = await fetch('/api/admin/upload-url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fileName: archivo.name,
      mimeType: archivo.type,
      sizeBytes: archivo.size,
      title,
      purpose,
    }),
  })

  const datos = await firma.json()
  if (!firma.ok) throw new Error(datos.error ?? 'No se pudo preparar la subida.')

  await putWithProgress(datos.signedUrl, archivo, onProgress)
  return datos.storagePath as string
}

/** Quita del bucket un archivo cuyo registro en la base falló. */
export async function limpiarHuerfanos(rutas: (string | undefined)[]) {
  for (const storagePath of rutas) {
    if (!storagePath) continue
    await fetch('/api/admin/upload-url', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storagePath }),
    }).catch(() => {})
  }
}

/**
 * Sube el comprobante de pago de un estudiante.
 *
 * Va contra /api/forma/comprobante-url y no contra la del panel porque quien
 * sube no es administrador: es quien se está inscribiendo. El archivo acaba
 * en el bucket cerrado.
 */
export async function subirComprobante(
  archivo: File,
  onProgress: (percent: number) => void,
): Promise<string> {
  const firma = await fetch('/api/forma/comprobante-url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fileName: archivo.name,
      mimeType: archivo.type,
      sizeBytes: archivo.size,
    }),
  })

  const datos = await firma.json()
  if (!firma.ok) throw new Error(datos.error ?? 'No se pudo preparar la subida.')

  await putWithProgress(datos.signedUrl, archivo, onProgress)
  return datos.storagePath as string
}

/**
 * Sube el material de una clase de FORMA al bucket cerrado.
 *
 * Va contra /api/admin/material-url y no contra la del panel porque aquella
 * escribe en el bucket público, que es donde el contenido pagado no puede
 * acabar.
 */
export async function subirMaterial(
  archivo: File,
  onProgress: (percent: number) => void,
): Promise<string> {
  const firma = await fetch('/api/admin/material-url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fileName: archivo.name,
      mimeType: archivo.type,
      sizeBytes: archivo.size,
    }),
  })

  const datos = await firma.json()
  if (!firma.ok) throw new Error(datos.error ?? 'No se pudo preparar la subida.')

  await putWithProgress(datos.signedUrl, archivo, onProgress)
  return datos.storagePath as string
}
