'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Copy, Plus, Trash2 } from 'lucide-react'
import {
  ETIQUETA_COHORTE,
  type CodigoAcceso,
  type Cohorte,
} from '@/lib/inscripciones'

/** Por qué un cupón dejó de servir, para no tener que deducirlo de los números. */
function estadoCupon(codigo: CodigoAcceso) {
  if (codigo.usos >= codigo.usos_maximos) return 'Agotado'
  if (codigo.expira_en && new Date(codigo.expira_en) <= new Date()) return 'Vencido'
  return null
}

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
  const [usos, setUsos] = useState('10')
  const [descuento, setDescuento] = useState('20')
  const [texto, setTexto] = useState('')
  const [dias, setDias] = useState('30')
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
          descuentoPct: Number(descuento) || 100,
          codigo: texto.trim() || undefined,
        }),
      })

      if (!respuesta.ok) {
        const datos = await respuesta.json().catch(() => ({}))
        setError(datos.error ?? 'No se pudo crear el cupón.')
        setCreando(false)
        return
      }

      setTexto('')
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
        Un cupón descuenta un porcentaje de la matrícula y se puede usar tantas veces como le
        pongas; al gastarse se cierra solo. Compártelo por WhatsApp o en un anuncio. Con 100 % la
        persona entra gratis y queda aprobada al instante (becas, invitados, pagos en efectivo).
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
          Descuento %
          <input
            inputMode="numeric"
            value={descuento}
            onChange={(e) => setDescuento(e.target.value.replace(/\D/g, '').slice(0, 3))}
          />
        </label>
        <label>
          Usos
          <input
            inputMode="numeric"
            value={usos}
            onChange={(e) => setUsos(e.target.value.replace(/\D/g, '').slice(0, 4))}
          />
        </label>
        <label>
          Días de vigencia
          <input inputMode="numeric" value={dias} onChange={(e) => setDias(e.target.value)} />
        </label>
        <label>
          Código (opcional)
          <input
            value={texto}
            placeholder="NAVIDAD20"
            spellCheck={false}
            onChange={(e) => setTexto(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''))}
          />
        </label>
        <button className="boton-primario" disabled={creando || !cohorteId} onClick={crear}>
          <Plus size={15} /> {creando ? 'Creando...' : 'Crear cupón'}
        </button>
      </div>

      {error && <p className="form-error">{error}</p>}

      {codigos.length === 0 ? (
        <p className="admin-vacio">Todavía no has creado ningún cupón.</p>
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
              <span className={`codigo-pct${codigo.descuento_pct === 100 ? ' es-gratis' : ''}`}>
                {codigo.descuento_pct === 100 ? 'Gratis' : `-${codigo.descuento_pct}%`}
              </span>
              <div className="codigo-datos">
                <strong>
                  {codigo.escuela_nombre}
                  {estadoCupon(codigo) && <em className="codigo-cerrado">{estadoCupon(codigo)}</em>}
                </strong>
                <span>
                  {codigo.usos} de {codigo.usos_maximos} usos · {caducidad(codigo.expira_en)}
                  {codigo.nota && ` · ${codigo.nota}`}
                </span>
                <span className="codigo-usos">
                  <span style={{ width: `${Math.min(100, Math.round((codigo.usos / codigo.usos_maximos) * 100))}%` }} />
                </span>
              </div>
              {copiado === codigo.codigo && <span className="codigo-copiado">Copiado</span>}
              <button
                className="boton-icono"
                title="Retirar el cupón"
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
