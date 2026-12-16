'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'

export default function EntrarForm({ destino, registro }: { destino: string; registro: string }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  const enviar = async (evento: React.FormEvent) => {
    evento.preventDefault()
    setEnviando(true)
    setError(null)

    try {
      const respuesta = await fetch('/api/forma/entrar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })

      if (!respuesta.ok) {
        const datos = await respuesta.json().catch(() => ({}))
        setError(datos.error ?? 'No se pudo iniciar sesión.')
        setEnviando(false)
        return
      }

      window.location.assign(destino)
    } catch {
      setError('No hay conexión con el servidor.')
      setEnviando(false)
    }
  }

  return (
    <form className="forma-form" onSubmit={enviar}>
      <label>
        Correo
        <input
          type="email"
          value={email}
          autoFocus
          autoComplete="email"
          disabled={enviando}
          onChange={(evento) => setEmail(evento.target.value)}
          placeholder="maria@correo.com"
        />
      </label>

      <label>
        Contraseña
        <input
          type="password"
          value={password}
          autoComplete="current-password"
          disabled={enviando}
          onChange={(evento) => setPassword(evento.target.value)}
          placeholder="••••••••"
        />
      </label>

      {error && <p className="forma-error">{error}</p>}

      <button
        className="forma-boton forma-boton-claro forma-boton-ancho"
        disabled={enviando || !email.trim() || !password}
      >
        {enviando ? 'Entrando...' : 'Entrar'} <ArrowUpRight size={15} />
      </button>

      <p className="forma-pie-form">
        <Link href="/forma/recuperar">Olvidé mi contraseña</Link>
      </p>

      <p className="forma-pie-form">
        ¿Todavía no tienes cuenta? <Link href={registro}>Inscríbete</Link>
      </p>
    </form>
  )
}
