'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowUpRight, CheckCircle2, FileAudio, FileVideo, ImagePlus, Upload, X } from 'lucide-react'
import { maxUploadBytes } from '@/lib/content'
import {
  ACCEPT_ATTRIBUTE,
  IMAGE_ACCEPT_ATTRIBUTE,
  isAllowedImage,
  isAllowedMime,
  MAX_IMAGE_BYTES,
} from '@/lib/media'
import { probeMedia, type MediaProbe } from '@/lib/probe-media'
import { formatBytes, formatDuration } from '@/lib/format'
import type { Seccion } from '@/lib/secciones'

type Stage = 'idle' | 'probing' | 'uploading-cover' | 'uploading' | 'saving' | 'done'

/** PUT directo a Supabase para poder mostrar progreso real (fetch no lo expone). */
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

export default function UploadDialog({
  secciones,
  onClose,
}: {
  secciones: Seccion[]
  onClose: () => void
}) {
  const router = useRouter()

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [episodeLabel, setEpisodeLabel] = useState('')
  const [externalUrl, setExternalUrl] = useState('')
  const [seccionId, setSeccionId] = useState('')

  const [file, setFile] = useState<File | null>(null)
  const [cover, setCover] = useState<File | null>(null)
  const [coverPreview, setCoverPreview] = useState<string | null>(null)
  const [probe, setProbe] = useState<MediaProbe | null>(null)
  const [stage, setStage] = useState<Stage>('idle')
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const limit = maxUploadBytes()
  const busy = stage !== 'idle' && stage !== 'done'

  const acceptFile = async (candidate: File | undefined) => {
    if (!candidate) return
    setError(null)

    if (!isAllowedMime(candidate.type)) {
      setError(`Ese archivo no es un formato admitido. Usa mp3, m4a, mp4, mov, wav u ogg.`)
      return
    }
    if (candidate.size > limit) {
      setError(
        `El archivo pesa ${formatBytes(candidate.size)} y el máximo son ${formatBytes(
          limit,
        )}. Comprime el audio, o sube el video a YouTube y pega el enlace aquí abajo.`,
      )
      return
    }

    setFile(candidate)
    setStage('probing')
    setProbe(await probeMedia(candidate))
    setStage('idle')
    if (!title.trim()) setTitle(candidate.name.replace(/\.[^.]+$/, ''))
  }

  const acceptCover = (candidate: File | undefined) => {
    if (!candidate) return
    setError(null)

    if (!isAllowedImage(candidate.type)) {
      setError('Esa imagen no es un formato admitido. Usa jpg, png o webp.')
      return
    }
    if (candidate.size > MAX_IMAGE_BYTES) {
      setError(`La imagen pesa ${formatBytes(candidate.size)} y el máximo son ${formatBytes(MAX_IMAGE_BYTES)}.`)
      return
    }

    // Libera la vista previa anterior para no filtrar memoria al cambiar de foto.
    if (coverPreview) URL.revokeObjectURL(coverPreview)
    setCover(candidate)
    setCoverPreview(URL.createObjectURL(candidate))
  }

  /** Pide la firma y sube; devuelve la ruta dentro del bucket. */
  const subir = async (archivo: File, purpose: 'media' | 'cover', onProgress: (p: number) => void) => {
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

  const submit = async () => {
    setError(null)

    if (!file && !externalUrl.trim()) {
      setError('Sube un archivo o pega un enlace externo.')
      return
    }

    // Fuera del try: si algo falla después de subir, hay que poder borrarlo.
    let storagePath: string | undefined
    let thumbnailPath: string | undefined

    try {
      // Un enlace de YouTube sin archivo es un video, no un podcast: si no,
      // una prédica de hora y cuarto termina en la lista de "Escuchar".
      const esYoutube = /youtube\.com|youtu\.be/i.test(externalUrl)
      const kind = probe?.kind ?? (!file && esYoutube ? 'video' : 'audio')

      // La portada primero: pesa poco y así, si falla, no hemos gastado
      // varios minutos subiendo el audio para nada.
      if (cover) {
        setStage('uploading-cover')
        setProgress(0)
        thumbnailPath = await subir(cover, 'cover', setProgress)
      }

      if (file) {
        setStage('uploading')
        setProgress(0)
        storagePath = await subir(file, 'media', setProgress)
      }

      setStage('saving')
      const createResponse = await fetch('/api/admin/content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description,
          episodeLabel,
          seccionId: seccionId || undefined,
          kind,
          storagePath,
          thumbnailPath,
          externalUrl: externalUrl.trim() || undefined,
          mimeType: file?.type,
          sizeBytes: file?.size,
          durationSeconds: probe?.durationSeconds ?? undefined,
          publish: true,
        }),
      })

      const created = await createResponse.json()
      if (!createResponse.ok) throw new Error(created.error ?? 'No se pudo guardar el contenido.')

      setStage('done')
      router.refresh()
      setTimeout(onClose, 1200)
    } catch (caught) {
      // El archivo ya está en el bucket pero no hay fila que lo represente:
      // lo quitamos para no dejar basura que nadie podría borrar después.
      for (const ruta of [storagePath, thumbnailPath]) {
        if (!ruta) continue
        await fetch('/api/admin/upload-url', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ storagePath: ruta }),
        }).catch(() => {})
      }

      setError((caught as Error).message)
      setStage('idle')
      setProgress(0)
    }
  }

  const KindIcon = probe?.kind === 'video' ? FileVideo : FileAudio

  return (
    <div className="upload-modal-backdrop" role="presentation" onClick={busy ? undefined : onClose}>
      <section
        className="upload-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="upload-title"
        onClick={(event) => event.stopPropagation()}
      >
        <button className="modal-close" aria-label="Cerrar" onClick={onClose} disabled={busy}>
          <X />
        </button>

        <p className="eyebrow">
          <span /> Nuevo contenido
        </p>
        <h2 id="upload-title">Cargar contenido</h2>
        <p className="muted">
          Sube el audio o el video de la prédica. Máximo {formatBytes(limit)} por archivo.
        </p>

        <label className="file-drop">
          {file ? (
            <>
              <KindIcon size={20} />
              <span>
                <strong>{file.name}</strong>
                <br />
                {formatBytes(file.size)}
                {probe?.durationSeconds ? ` · ${formatDuration(probe.durationSeconds)}` : ''}
                {probe ? ` · se publicará como ${probe.kind === 'video' ? 'video' : 'audio'}` : ''}
              </span>
            </>
          ) : (
            <>
              <Upload size={20} />
              <span>
                {stage === 'probing'
                  ? 'Leyendo el archivo...'
                  : 'Selecciona un archivo de audio o video'}
              </span>
            </>
          )}
          <input
            type="file"
            accept={ACCEPT_ATTRIBUTE}
            disabled={busy}
            onChange={(event) => acceptFile(event.target.files?.[0])}
          />
        </label>

        <label className={`file-drop cover-drop ${coverPreview ? 'has-cover' : ''}`}>
          {coverPreview ? (
            <>
              <img src={coverPreview} alt="Vista previa de la portada" />
              <span>
                <strong>{cover?.name}</strong>
                <br />
                {formatBytes(cover?.size ?? 0)} · pulsa para cambiarla
              </span>
            </>
          ) : (
            <>
              <ImagePlus size={20} />
              <span>Foto del mensaje (opcional) — jpg, png o webp</span>
            </>
          )}
          <input
            type="file"
            accept={IMAGE_ACCEPT_ATTRIBUTE}
            disabled={busy}
            onChange={(event) => acceptCover(event.target.files?.[0])}
          />
        </label>

        <label>
          Título
          <input
            value={title}
            disabled={busy}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Ej. Vuelve a empezar"
          />
        </label>

        <label>
          Descripción
          <textarea
            value={description}
            rows={3}
            disabled={busy}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Escribe una breve descripción del episodio..."
          />
        </label>

        <label>
          Etiqueta
          <input
            value={episodeLabel}
            disabled={busy}
            onChange={(event) => setEpisodeLabel(event.target.value)}
            placeholder="Ej. Episodio 09 · Prédica dominical"
          />
        </label>

        {secciones.length > 0 && (
          <label>
            Programa
            <select
              value={seccionId}
              disabled={busy}
              onChange={(event) => setSeccionId(event.target.value)}
            >
              <option value="">Sin programa — solo en la portada</option>
              {secciones.map((seccion) => (
                <option key={seccion.id} value={seccion.id}>
                  {seccion.nombre}
                </option>
              ))}
            </select>
          </label>
        )}

        <label>
          O pega un enlace de YouTube
          <input
            value={externalUrl}
            disabled={busy || Boolean(file)}
            onChange={(event) => setExternalUrl(event.target.value)}
            placeholder="https://youtube.com/watch?v=..."
          />
        </label>

        {(stage === 'uploading' || stage === 'uploading-cover') && (
          <div className="upload-progress">
            <div className="upload-progress-track">
              <span style={{ width: `${progress}%` }} />
            </div>
            <small>
              {stage === 'uploading-cover' ? 'Subiendo la foto' : 'Subiendo el audio'}... {progress}%
            </small>
          </div>
        )}

        {stage === 'saving' && <p className="muted">Guardando en la base de datos...</p>}
        {stage === 'done' && (
          <p className="form-success">
            <CheckCircle2 size={15} /> Publicado. Ya está visible en el sitio.
          </p>
        )}
        {error && <p className="form-error">{error}</p>}

        <button
          className="button button-dark full-button"
          disabled={busy || !title.trim() || (!file && !externalUrl.trim())}
          onClick={submit}
        >
          {stage === 'uploading' || stage === 'uploading-cover' ? 'Subiendo...' : 'Publicar'}{' '}
          <ArrowUpRight size={15} />
        </button>
      </section>
    </div>
  )
}
