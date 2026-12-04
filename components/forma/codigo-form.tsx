'use client'

import { useState } from 'react'
import { Ticket } from 'lucide-react'

/**
 * Canjear un código de acceso.
 *
 * Es la puerta corta: quien ya pagó en efectivo, el becado, el invitado. No
 * pide comprobante porque el código lo sustituye.
 */
export default function CodigoForm() {
  const [codigo, setCodigo] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  const enviar = async (evento: React.FormEvent) => {
    evento.preventDefault()
    if (!codigo.trim()) return

    setEnviando(true)
    setError(null)

    try {
      const respuesta = await fetch('/api/forma/codigo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ codigo }),
      })

      if (!respuesta.ok) {
        const datos = await respuesta.json().catch(() => ({}))
        setError(datos.error ?? 'No se pudo canjear el código.')
        setEnviando(false)
        return
      }

      window.location.assign('/forma/aula')
    } catch {
      setError('No hay conexión con el servidor.')
      setEnviando(false)
    }
  }

  return (
    <form className="forma-codigo" onSubmit={enviar}>
      <label>
        ¿Te dieron un código?
        <div className="forma-codigo-fila">
          <input
            value={codigo}
            disabled={enviando}
            autoCapitalize="characters"
            spellCheck={false}
            onChange={(evento) => setCodigo(evento.target.value.toUpperCase())}
            placeholder="FORMA-XXXX"
          />
          <button className="forma-boton forma-boton-borde" disabled={enviando || !codigo.trim()}>
            <Ticket size={15} /> {enviando ? 'Validando...' : 'Entrar'}
          </button>
        </div>
      </label>

      {error && <p className="forma-error">{error}</p>}
    </form>
  )
}
