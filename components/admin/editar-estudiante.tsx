'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Pencil } from 'lucide-react'
import type { FichaEstudiante } from '@/lib/queries'

/** Corregir los datos de la persona sin salir de su ficha. */
export default function EditarEstudiante({ usuario }: { usuario: FichaEstudiante['usuario'] }) {
  const router = useRouter()
  const [abierto, setAbierto] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const f = usuario.formulario

  const guardar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const datos = Object.fromEntries(new FormData(e.currentTarget))
    setOcupado(true)
    setError(null)
    try {
      const respuesta = await fetch(`/api/admin/estudiante/${usuario.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos),
      })
      const r = await respuesta.json().catch(() => ({}))
      if (!respuesta.ok) return setError(r.error ?? 'No se pudieron guardar los datos.')
      setAviso(r.aviso ?? 'Datos guardados.')
      setAbierto(false)
      router.refresh()
    } catch {
      setError('No hay conexión con el servidor.')
    } finally {
      setOcupado(false)
    }
  }

  if (!abierto) {
    return (
      <div className="ficha-editar">
        <button
          type="button"
          className="boton-suave"
          onClick={() => {
            setAviso(null)
            setError(null)
            setAbierto(true)
          }}
        >
          <Pencil size={14} /> Editar datos
        </button>
        {aviso && <p role="status">{aviso}</p>}
      </div>
    )
  }

  return (
    <form className="ficha-editar-form" onSubmit={guardar}>
      <label>
        Nombre
        <input name="nombre" required autoFocus maxLength={80} defaultValue={usuario.nombre} disabled={ocupado} />
      </label>
      <label>
        Apellido
        <input name="apellido" maxLength={80} defaultValue={usuario.apellido} disabled={ocupado} />
      </label>
      <label>
        Correo con el que entra
        <input name="email" type="email" required maxLength={200} defaultValue={usuario.email} disabled={ocupado} />
      </label>
      <label>
        Celular, con indicativo
        <input name="telefono" type="tel" maxLength={40} defaultValue={usuario.telefono ?? ''} placeholder="+57 300 123 4567" disabled={ocupado} />
      </label>
      <label>
        Documento
        <input name="documento" maxLength={40} defaultValue={usuario.documento ?? ''} disabled={ocupado} />
      </label>
      {f && (
        <>
          <label>
            Congregación
            <input name="congregacion" maxLength={200} defaultValue={f.congregacion ?? ''} disabled={ocupado} />
          </label>
          <label>
            Autorización pastoral
            <input name="autorizacion" maxLength={200} defaultValue={f.autorizacion ?? ''} disabled={ocupado} />
          </label>
          <label>
            País
            <input name="pais" maxLength={80} defaultValue={f.pais} disabled={ocupado} />
          </label>
        </>
      )}
      <div className="ficha-editar-pie">
        <button className="boton-primario" disabled={ocupado}>
          <Check size={15} /> {ocupado ? 'Guardando...' : 'Guardar cambios'}
        </button>
        <button type="button" className="boton-suave" disabled={ocupado} onClick={() => setAbierto(false)}>
          Cancelar
        </button>
        {error && <p className="form-error" role="alert">{error}</p>}
      </div>
    </form>
  )
}
