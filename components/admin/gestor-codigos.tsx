'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Copy, Plus, Trash2 } from 'lucide-react'
import { ETIQUETA_COHORTE, type CodigoAcceso, type Cohorte } from '@/lib/inscripciones'

function caducidad(iso: string | null) {
  if (!iso) return 'sin caducidad'
  const dias = Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000)
  if (dias < 0) return 'caducado'
  if (dias === 0) return 'caduca hoy'
  return `caduca en ${dias} ${dias === 1 ? 'día' : 'días'}`
}

export default function GestorCodigos({
  codigos,
  cohortes,
}: {
  codigos: CodigoAcceso[]
  cohortes: Cohorte[]
}) {
  const router = useRouter()
  const [cohorteId, setCohorteId] = useState(cohortes[0]?.id ?? '')
  const [usos, setUsos] = useState('1')
  const [dias, setDias] = useState('30')
  const [nota, setNota] = useState('')
  const [creando, setCreando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copiado, setCopiado] = useState<string | null>(null)

  const crear = async () => {
    if (!cohorteId) return
    setCreando(true)
    setError(null)

    try {
      const respuesta = await fetch('/api/admin/codigo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cohorteId,
          usosMaximos: Number(usos) || 1,
          dias: Number(dias) || 30,
          nota: nota.trim() || undefined,
        }),
      })

      if (!respuesta.ok) {
        const datos = await respuesta.json().catch(() => ({}))
        setError(datos.error ?? 'No se pudo crear el código.')
        setCreando(false)
        return
      }

      setNota('')
      router.refresh()
    } catch {
      setError('No hay conexión con el servidor.')
    } finally {
      setCreando(false)
    }
  }

  const borrar = async (id: string) => {
    setError(null)
    try {
      const respuesta = await fetch('/api/admin/codigo', {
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

  const copiar = async (codigo: string) => {
    try {
      await navigator.clipboard.writeText(codigo)
      setCopiado(codigo)
      setTimeout(() => setCopiado(null), 1800)
    } catch {
      // Sin portapapeles —http sin tls, o un navegador viejo— el código está
      // igualmente a la vista para copiarlo a mano.
      setError('Tu navegador no deja copiar solo. Selecciona el código y cópialo.')
    }
  }

  return (
    <div className="codigos">
      <p className="admin-ayuda">
        Un código deja entrar sin subir comprobante: para quien pagó en efectivo, para un invitado
        o para una beca. La inscripción queda aprobada de una vez.
      </p>

      <div className="codigo-nuevo">
        <label>
          Promoción
          <select value={cohorteId} onChange={(e) => setCohorteId(e.target.value)}>
            {cohortes.map((cohorte) => (
              <option key={cohorte.id} value={cohorte.id}>
                {cohorte.escuela_nombre} · {cohorte.nombre} ({ETIQUETA_COHORTE[cohorte.estado]})
              </option>
            ))}
          </select>
        </label>
        <label>
          Personas
          <input inputMode="numeric" value={usos} onChange={(e) => setUsos(e.target.value)} />
        </label>
        <label>
          Días de vigencia
          <input inputMode="numeric" value={dias} onChange={(e) => setDias(e.target.value)} />
        </label>
        <label>
          Para quién es
          <input
            value={nota}
            placeholder="Beca de Marta"
            onChange={(e) => setNota(e.target.value)}
          />
        </label>
        <button className="boton-primario" disabled={creando || !cohorteId} onClick={crear}>
          <Plus size={15} /> {creando ? 'Creando...' : 'Crear código'}
        </button>
      </div>

      {error && <p className="form-error">{error}</p>}

      {codigos.length === 0 ? (
        <p className="admin-vacio">Todavía no has creado ningún código.</p>
      ) : (
        <ul className="codigo-lista">
          {codigos.map((codigo) => (
            <li
              key={codigo.id}
              className={codigo.vigente ? '' : 'es-gastado'}
              style={{ '--escuela': codigo.escuela_color } as React.CSSProperties}
            >
              <button
                className="codigo-valor"
                title="Copiar"
                onClick={() => copiar(codigo.codigo)}
              >
                {codigo.codigo} <Copy size={13} />
              </button>
              <div className="codigo-datos">
                <strong>{codigo.escuela_nombre}</strong>
                <span>
                  {codigo.usos} de {codigo.usos_maximos} usados · {caducidad(codigo.expira_en)}
                  {codigo.nota && ` · ${codigo.nota}`}
                </span>
              </div>
              {copiado === codigo.codigo && <span className="codigo-copiado">Copiado</span>}
              <button
                className="boton-icono"
                title="Retirar el código"
                onClick={() => borrar(codigo.id)}
              >
                <Trash2 size={15} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
