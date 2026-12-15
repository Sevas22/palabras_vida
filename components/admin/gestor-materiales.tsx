'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { FileText, Headphones, Image as Foto, Link2, Play, Trash2, Upload } from 'lucide-react'
import { MATERIAL_ACCEPT_ATTRIBUTE, MAX_MATERIAL_BYTES, isAllowedMaterial, tipoDeMaterial } from '@/lib/media'
import { subirMaterial } from '@/lib/upload-client'
import { ETIQUETA_MATERIAL, type Material, type TipoMaterial } from '@/lib/catalogo'
import { formatBytes } from '@/lib/format'

const ICONO: Record<TipoMaterial, typeof Play> = {
  video: Play,
  audio: Headphones,
  pdf: FileText,
  imagen: Foto,
  enlace: Link2,
}

export default function GestorMateriales({
  claseId,
  materiales,
}: {
  claseId: string
  materiales: Material[]
}) {
  const router = useRouter()
  const inputArchivo = useRef<HTMLInputElement>(null)

  const [titulo, setTitulo] = useState('')
  const [enlace, setEnlace] = useState('')
  const [progreso, setProgreso] = useState(0)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [porBorrar, setPorBorrar] = useState<string | null>(null)

  const crear = async (cuerpo: Record<string, unknown>) => {
    const respuesta = await fetch('/api/admin/material', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ claseId, ...cuerpo }),
    })

    if (!respuesta.ok) {
      const datos = await respuesta.json().catch(() => ({}))
      throw new Error(datos.error ?? 'No se pudo guardar el material.')
    }

    setTitulo('')
    setEnlace('')
    router.refresh()
  }

  const subirArchivo = async (evento: React.ChangeEvent<HTMLInputElement>) => {
    const archivo = evento.target.files?.[0]
    evento.target.value = ''
    if (!archivo) return

    setError(null)

    if (!isAllowedMaterial(archivo.type)) {
      setError(`Ese tipo de archivo no sirve (${archivo.type || 'desconocido'}).`)
      return
    }

    if (archivo.size > MAX_MATERIAL_BYTES) {
      setError(
        `Pesa ${(archivo.size / 1024 / 1024).toFixed(0)} MB y Supabase no acepta más de ${MAX_MATERIAL_BYTES / 1024 / 1024} MB. Súbelo a YouTube o Vimeo y pega el enlace aquí abajo.`,
      )
      return
    }

    setOcupado(true)
    setProgreso(0)

    try {
      const ruta = await subirMaterial(archivo, setProgreso)
      await crear({
        tipo: tipoDeMaterial(archivo.type),
        titulo: titulo.trim() || archivo.name,
        proveedor: 'supabase',
        ruta,
        mimeType: archivo.type,
        bytes: archivo.size,
      })
    } catch (fallo) {
      setError((fallo as Error).message)
    } finally {
      setOcupado(false)
    }
  }

  const agregarEnlace = async () => {
    if (!enlace.trim()) return
    setError(null)
    setOcupado(true)

    try {
      await crear({
        tipo: 'video' as TipoMaterial,
        titulo: titulo.trim() || 'Video de la clase',
        proveedor: 'externo',
        urlExterna: enlace.trim(),
      })
    } catch (fallo) {
      setError((fallo as Error).message)
    } finally {
      setOcupado(false)
    }
  }

  const borrar = async (id: string) => {
    setError(null)
    setPorBorrar(null)
    try {
      const respuesta = await fetch('/api/admin/material', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      })
      if (!respuesta.ok) {
        const datos = await respuesta.json().catch(() => ({}))
        setError(datos.error ?? 'No se pudo borrar.')
        return
      }
      router.refresh()
    } catch {
      setError('No hay conexión con el servidor.')
    }
  }

  return (
    <section className="clase-material" aria-labelledby="material-clase">
      <h2 id="material-clase">Lo que verá el estudiante</h2>

      {materiales.length === 0 ? (
        <p className="fichas-vacio">
          Todavía no hay nada cargado. Empieza por el video de la clase o sube la guía en PDF.
        </p>
      ) : (
        <ul className="fichas-material">
          {materiales.map((material) => {
            const Icono = ICONO[material.tipo] ?? FileText
            return (
              <li key={material.id}>
                <span className="ficha-icono">
                  <Icono size={24} aria-hidden />
                </span>
                <strong>{material.titulo}</strong>
                <small>
                  {ETIQUETA_MATERIAL[material.tipo]}
                  {material.proveedor !== 'externo' && material.bytes
                    ? `, ${formatBytes(material.bytes)}`
                    : ''}
                </small>
                {material.url_externa && (
                  <small className="ficha-url" title={material.url_externa}>
                    {material.url_externa}
                  </small>
                )}
                {porBorrar === material.id ? (
                  <div className="ficha-borrar">
                    <button type="button" className="promo-boton es-urgente" onClick={() => borrar(material.id)}>
                      Sí, quitar
                    </button>
                    <button type="button" className="promo-boton" onClick={() => setPorBorrar(null)}>
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <div className="ficha-borrar">
                    <button
                      type="button"
                      className="promo-boton"
                      aria-label={`Quitar ${material.titulo}`}
                      onClick={() => setPorBorrar(material.id)}
                    >
                      <Trash2 size={15} aria-hidden /> Quitar
                    </button>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}

      <h3>Agregar contenido</h3>
      <div className="carga">
        <label className="carga-nombre">
          Nombre del material (opcional)
          <input
            value={titulo}
            disabled={ocupado}
            placeholder="Si lo dejas vacío usa el del archivo"
            onChange={(e) => setTitulo(e.target.value)}
          />
        </label>

        <div className="carga-vias">
          <div className="carga-via">
            <span className="ficha-icono">
              <Upload size={24} aria-hidden />
            </span>
            <h4>Subir un archivo</h4>
            <p>PDF, audio, imágenes y videos de hasta {MAX_MATERIAL_BYTES / 1024 / 1024} MB.</p>
            <input
              ref={inputArchivo}
              type="file"
              className="forma-input-oculto"
              accept={MATERIAL_ACCEPT_ATTRIBUTE}
              onChange={subirArchivo}
            />
            <button
              type="button"
              className="promo-boton es-urgente"
              disabled={ocupado}
              onClick={() => inputArchivo.current?.click()}
            >
              {ocupado && progreso > 0 ? `Subiendo ${progreso}%` : 'Elegir archivo'}
            </button>
          </div>

          <div className="carga-via">
            <span className="ficha-icono">
              <Play size={24} aria-hidden />
            </span>
            <h4>Pegar el video</h4>
            <p>
              Súbelo a YouTube como <em>no listado</em> o a Vimeo, y pega aquí la dirección. Se verá
              dentro del aula.
            </p>
            <div className="carga-enlace">
              <input
                value={enlace}
                disabled={ocupado}
                aria-label="Dirección del video"
                type="url"
                placeholder="https://youtu.be/..."
                onChange={(e) => setEnlace(e.target.value)}
              />
              <button
                type="button"
                className="promo-boton es-urgente"
                disabled={ocupado || !enlace.trim()}
                onClick={agregarEnlace}
              >
                Agregar video
              </button>
            </div>
          </div>
        </div>

        {ocupado && progreso > 0 && progreso < 100 && (
          <div className="admin-progreso">
            <span style={{ width: `${progreso}%` }} />
          </div>
        )}

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </section>
  )
}
