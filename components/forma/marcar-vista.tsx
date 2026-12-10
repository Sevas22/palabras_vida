'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Circle } from 'lucide-react'

/**
 * El botón que marca una clase como vista.
 *
 * Al marcar la última del módulo, la persona vuelve al aula: es ahí donde le
 * aparece el aviso de pago del módulo terminado.
 */
export default function MarcarVista({
  claseId,
  completada,
  esUltima,
}: {
  claseId: string
  completada: boolean
  /** Es la última que le faltaba del módulo. */
  esUltima: boolean
}) {
  const router = useRouter()
  const [vista, setVista] = useState(completada)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const alternar = async () => {
    setOcupado(true)
    setError(null)
    const nueva = !vista

    try {
      const respuesta = await fetch('/api/forma/progreso', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ claseId, completada: nueva }),
      })

      if (!respuesta.ok) {
        const datos = await respuesta.json().catch(() => ({}))
        setError(datos.error ?? 'No se pudo guardar tu avance.')
        return
      }

      setVista(nueva)
      if (nueva && esUltima) {
        router.push('/forma/aula')
        return
      }
      router.refresh()
    } catch {
      setError('No hay conexión. Inténtalo de nuevo.')
    } finally {
      setOcupado(false)
    }
  }

  return (
    <div>
      <button className={`clase-marcar${vista ? ' es-vista' : ''}`} onClick={alternar} disabled={ocupado}>
        {vista ? <Check size={16} /> : <Circle size={16} />}
        {ocupado ? 'Guardando...' : vista ? 'Clase vista' : 'Marcar como vista'}
      </button>
      {error && <p className="forma-error" style={{ marginTop: 12 }}>{error}</p>}
    </div>
  )
}
