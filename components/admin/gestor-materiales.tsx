'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Link2, Trash2, Upload } from 'lucide-react'
import { MATERIAL_ACCEPT_ATTRIBUTE, MAX_MATERIAL_BYTES, isAllowedMaterial, tipoDeMaterial } from '@/lib/media'
import { subirMaterial } from '@/lib/upload-client'
import { ETIQUETA_MATERIAL, type Material, type TipoMaterial } from '@/lib/catalogo'
import { formatBytes } from '@/lib/format'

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
    <div className="materiales">
      <h2 className="admin-subtitulo">Material de la clase</h2>

      {materiales.length === 0 ? (
        <p className="admin-vacio">Todavía no hay nada cargado en esta clase.</p>
      ) : (
        <ul className="material-lista">
          {materiales.map((material) => (
            <li key={material.id}>
              <span className={`material-tipo es-${material.tipo}`}>
                {ETIQUETA_MATERIAL[material.tipo]}
              </span>
              <span className="material-datos">
                <strong>{material.titulo}</strong>
                <small>
                  {material.proveedor === 'externo'
                    ? material.url_externa
                    : [material.mime_type, material.bytes ? formatBytes(material.bytes) : null]
                        .filter(Boolean)
                        .join(' · ')}
                </small>
              </span>
              <button className="boton-icono" title="Quitar" onClick={() => borrar(material.id)}>
                <Trash2 size={15} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="material-nuevo">
        <label>
          Nombre del material <span className="admin-opcional">opcional</span>
          <input
            value={titulo}
            disabled={ocupado}
            placeholder="Si lo dejas vacío usa el del archivo"
            onChange={(e) => setTitulo(e.target.value)}
          />
        </label>

        <div className="material-vias">
          <div className="material-via">
            <h3>Subir un archivo</h3>
            <p>
              PDF, audio, imágenes y videos de hasta {MAX_MATERIAL_BYTES / 1024 / 1024} MB, que es
              el techo del plan gratuito de Supabase.
            </p>
            <input
              ref={inputArchivo}
              type="file"
              className="forma-input-oculto"
              accept={MATERIAL_ACCEPT_ATTRIBUTE}
              onChange={subirArchivo}
            />
            <button
              className="boton-primario"
              disabled={ocupado}
              onClick={() => inputArchivo.current?.click()}
            >
              <Upload size={15} /> {ocupado && progreso > 0 ? `Subiendo ${progreso}%` : 'Elegir archivo'}
            </button>
          </div>

          <div className="material-via">
            <h3>Pegar un enlace</h3>
            <p>
              Para el video de la clase: súbelo a YouTube (como <em>no listado</em>) o a Vimeo y
              pega aquí la dirección. Se verá dentro del aula.
            </p>
            <div className="material-enlace-fila">
              <input
                value={enlace}
                disabled={ocupado}
                placeholder="https://youtu.be/..."
                onChange={(e) => setEnlace(e.target.value)}
              />
              <button className="boton-suave" disabled={ocupado || !enlace.trim()} onClick={agregarEnlace}>
                <Link2 size={15} /> Añadir
              </button>
            </div>
          </div>
        </div>

        {ocupado && progreso > 0 && progreso < 100 && (
          <div className="admin-progreso">
            <span style={{ width: `${progreso}%` }} />
          </div>
        )}

        {error && <p className="form-error">{error}</p>}
      </div>
    </div>
  )
}
