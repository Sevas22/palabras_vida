'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff, TriangleAlert } from 'lucide-react'
import type { Clase } from '@/lib/catalogo'

export default function EditorClase({ clase, vacia }: { clase: Clase; vacia: boolean }) {
  const router = useRouter()

  const [titulo, setTitulo] = useState(clase.titulo)
  const [descripcion, setDescripcion] = useState(clase.descripcion)
  const [semana, setSemana] = useState(String(clase.semana))
  const [abreEn, setAbreEn] = useState(clase.abre_en ?? '')
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [guardado, setGuardado] = useState(false)

  const enviar = async (cambios: Record<string, unknown>) => {
    setOcupado(true)
    setError(null)
    setGuardado(false)

    try {
      const respuesta = await fetch(`/api/admin/clase/${clase.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cambios),
      })

      if (!respuesta.ok) {
        const datos = await respuesta.json().catch(() => ({}))
        setError(datos.error ?? 'No se pudo guardar.')
        return
      }

      setGuardado(true)
      router.refresh()
    } catch {
      setError('No hay conexión con el servidor.')
    } finally {
      setOcupado(false)
    }
  }

  return (
    <section className="clase-datos" aria-labelledby="datos-clase">
      <h2 id="datos-clase">Datos de la clase</h2>
      <div className="cohorte-form">
        <label>
          Título de la clase
          <input value={titulo} disabled={ocupado} onChange={(e) => setTitulo(e.target.value)} />
        </label>

        <label>
          De qué trata
          <textarea
            rows={3}
            value={descripcion}
            disabled={ocupado}
            onChange={(e) => setDescripcion(e.target.value)}
          />
        </label>

        <div className="cohorte-fila">
          <label>
            Semana del módulo
            <input
              inputMode="numeric"
              value={semana}
              disabled={ocupado}
              onChange={(e) => setSemana(e.target.value)}
            />
          </label>
          <label>
            Fecha fija (opcional)
            <input
              type="date"
              value={abreEn}
              disabled={ocupado}
              onChange={(e) => setAbreEn(e.target.value)}
            />
          </label>
        </div>

        <details className="promo-ayuda">
          <summary>¿Cuándo se abre la clase?</summary>
          <p>
            Cuenta semanas desde que cada persona entra al módulo: la semana 1 es el mismo día, la 2
            a los siete días. Si pones una fecha fija, manda esa y todo el grupo la ve el mismo día.
          </p>
        </details>

        {vacia && (
          <p className="promo-pago es-falta">
            <TriangleAlert size={17} aria-hidden />
            <span>
              <strong>Esta clase no tiene contenido</strong>
              {clase.publicada
                ? 'Está publicada: el estudiante entra y la ve vacía.'
                : 'Carga algo antes de publicarla.'}
            </span>
          </p>
        )}

        {error && <p className="form-error">{error}</p>}
        {guardado && !error && <p className="admin-guardado">Guardado.</p>}

        <div className="clase-datos-acciones">
          <button
            type="button"
            className="promo-boton es-urgente"
            disabled={ocupado}
            onClick={() =>
              enviar({
                titulo,
                descripcion,
                semana: Number(semana.replace(/[^\d]/g, '')) || 1,
                abreEn: abreEn || null,
              })
            }
          >
            {ocupado ? 'Guardando...' : 'Guardar datos'}
          </button>

          <button
            type="button"
            className="promo-boton"
            disabled={ocupado}
            onClick={() => enviar({ publicada: !clase.publicada })}
          >
            {clase.publicada ? <EyeOff size={14} /> : <Eye size={14} />}
            {clase.publicada ? 'Ocultar la clase' : 'Publicar la clase'}
          </button>
        </div>
      </div>
    </section>
  )
}
