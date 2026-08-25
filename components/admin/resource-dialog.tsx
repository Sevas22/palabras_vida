'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowUpRight, CheckCircle2, FileText, ImageIcon, Link2, Type, Upload, X } from 'lucide-react'
import {
  DOCUMENT_ACCEPT_ATTRIBUTE,
  IMAGE_ACCEPT_ATTRIBUTE,
  isAllowedDocument,
  isAllowedImage,
  MAX_DOCUMENT_BYTES,
  MAX_IMAGE_BYTES,
} from '@/lib/media'
import { formatBytes } from '@/lib/format'
import { limpiarHuerfanos, subirArchivo } from '@/lib/upload-client'
import type { ResourceKind } from '@/lib/resources'

type Stage = 'idle' | 'uploading' | 'saving' | 'done'

const TIPOS: { valor: ResourceKind; nombre: string; pista: string; icono: typeof FileText }[] = [
  { valor: 'archivo', nombre: 'Documento', pista: 'PDF o Word para descargar', icono: FileText },
  { valor: 'enlace', nombre: 'Enlace', pista: 'Spotify, un artículo, un formulario', icono: Link2 },
  { valor: 'texto', nombre: 'Lectura', pista: 'Un devocional escrito aquí', icono: Type },
  { valor: 'imagen', nombre: 'Imagen', pista: 'Un versículo o afiche', icono: ImageIcon },
]

export default function ResourceDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter()

  const [kind, setKind] = useState<ResourceKind>('archivo')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState('')
  const [externalUrl, setExternalUrl] = useState('')
  const [body, setBody] = useState('')
  const [file, setFile] = useState<File | null>(null)

  const [stage, setStage] = useState<Stage>('idle')
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const busy = stage !== 'idle' && stage !== 'done'
  const necesitaArchivo = kind === 'archivo' || kind === 'imagen'
  const esImagen = kind === 'imagen'

  const aceptarArchivo = (candidato: File | undefined) => {
    if (!candidato) return
    setError(null)

    const valido = esImagen ? isAllowedImage(candidato.type) : isAllowedDocument(candidato.type)
    if (!valido) {
      setError(esImagen ? 'Usa jpg, png o webp.' : 'Usa pdf, doc o docx.')
      return
    }

    const tope = esImagen ? MAX_IMAGE_BYTES : MAX_DOCUMENT_BYTES
    if (candidato.size > tope) {
      setError(`El archivo pesa ${formatBytes(candidato.size)} y el máximo son ${formatBytes(tope)}.`)
      return
    }

    setFile(candidato)
    if (!title.trim()) setTitle(candidato.name.replace(/\.[^.]+$/, ''))
  }

  /** Al cambiar de tipo se descarta lo que ya no aplica, para no enviar basura. */
  const cambiarTipo = (nuevo: ResourceKind) => {
    setKind(nuevo)
    setError(null)
    setFile(null)
  }

  const submit = async () => {
    setError(null)
    let storagePath: string | undefined

    try {
      if (necesitaArchivo && file) {
        setStage('uploading')
        setProgress(0)
        storagePath = await subirArchivo(file, esImagen ? 'image' : 'resource', title, setProgress)
      }

      setStage('saving')
      const respuesta = await fetch('/api/admin/resources', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind,
          title,
          description,
          category,
          storagePath,
          fileSizeBytes: file?.size,
          mimeType: file?.type,
          externalUrl: externalUrl.trim() || undefined,
          body: body.trim() || undefined,
          publish: true,
        }),
      })

      const datos = await respuesta.json()
      if (!respuesta.ok) throw new Error(datos.error ?? 'No se pudo guardar el recurso.')

      setStage('done')
      router.refresh()
      setTimeout(onClose, 1200)
    } catch (caught) {
      await limpiarHuerfanos([storagePath])
      setError((caught as Error).message)
      setStage('idle')
      setProgress(0)
    }
  }

  const listo =
    Boolean(title.trim()) &&
    (kind === 'enlace' ? Boolean(externalUrl.trim())
      : kind === 'texto' ? Boolean(body.trim())
      : Boolean(file))

  return (
    <div className="upload-modal-backdrop" role="presentation" onClick={busy ? undefined : onClose}>
      <section
        className="upload-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="resource-title"
        onClick={(event) => event.stopPropagation()}
      >
        <button className="modal-close" aria-label="Cerrar" onClick={onClose} disabled={busy}>
          <X />
        </button>

        <p className="eyebrow">
          <span /> Nuevo recurso
        </p>
        <h2 id="resource-title">Añadir recurso</h2>
        <p className="muted">Elige qué tipo de recurso vas a compartir.</p>

        <div className="kind-grid" role="group" aria-label="Tipo de recurso">
          {TIPOS.map(({ valor, nombre, pista, icono: Icono }) => (
            <button
              key={valor}
              type="button"
              className={kind === valor ? 'kind-option is-active' : 'kind-option'}
              disabled={busy}
              onClick={() => cambiarTipo(valor)}
            >
              <Icono size={18} />
              <strong>{nombre}</strong>
              <small>{pista}</small>
            </button>
          ))}
        </div>

        {necesitaArchivo && (
          <label className="file-drop">
            <Upload size={20} />
            <span>
              {file ? (
                <>
                  <strong>{file.name}</strong>
                  <br />
                  {formatBytes(file.size)}
                </>
              ) : esImagen ? (
                'Selecciona la imagen — jpg, png o webp'
              ) : (
                'Selecciona el documento — pdf, doc o docx'
              )}
            </span>
            <input
              type="file"
              accept={esImagen ? IMAGE_ACCEPT_ATTRIBUTE : DOCUMENT_ACCEPT_ATTRIBUTE}
              disabled={busy}
              onChange={(event) => aceptarArchivo(event.target.files?.[0])}
            />
          </label>
        )}

        {kind === 'enlace' && (
          <label>
            Enlace
            <input
              value={externalUrl}
              disabled={busy}
              onChange={(event) => setExternalUrl(event.target.value)}
              placeholder="https://open.spotify.com/..."
            />
          </label>
        )}

        <label>
          Título
          <input
            value={title}
            disabled={busy}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Ej. Guía de estudio — Salmo 23"
          />
        </label>

        <label>
          Categoría
          <input
            value={category}
            disabled={busy}
            onChange={(event) => setCategory(event.target.value)}
            placeholder="Ej. Guía de estudio, Devocional"
          />
        </label>

        <label>
          Descripción
          <textarea
            value={description}
            rows={2}
            disabled={busy}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Una línea sobre para qué sirve..."
          />
        </label>

        {kind === 'texto' && (
          <label>
            Contenido
            <textarea
              value={body}
              rows={9}
              disabled={busy}
              onChange={(event) => setBody(event.target.value)}
              placeholder="Escribe aquí el devocional. Deja una línea en blanco entre párrafos."
            />
          </label>
        )}

        {stage === 'uploading' && (
          <div className="upload-progress">
            <div className="upload-progress-track">
              <span style={{ width: `${progress}%` }} />
            </div>
            <small>Subiendo... {progress}%</small>
          </div>
        )}

        {stage === 'saving' && <p className="muted">Guardando...</p>}
        {stage === 'done' && (
          <p className="form-success">
            <CheckCircle2 size={15} /> Recurso publicado.
          </p>
        )}
        {error && <p className="form-error">{error}</p>}

        <button
          className="button button-dark full-button"
          disabled={busy || !listo}
          onClick={submit}
        >
          {busy ? 'Guardando...' : 'Publicar recurso'} <ArrowUpRight size={15} />
        </button>
      </section>
    </div>
  )
}
