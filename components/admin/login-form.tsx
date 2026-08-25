'use client'

import { useState } from 'react'
import { ArrowUpRight, Lock } from 'lucide-react'
import Brand from '@/components/site/brand'

export default function LoginForm() {
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setPending(true)
    setError(null)

    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      })

      if (!response.ok) {
        const data = await response.json().catch(() => ({}))
        setError(data.error ?? 'No se pudo iniciar sesión.')
        setPending(false)
        return
      }

      // Recarga completa: el router de Next puede revertir la navegación si
      // se le pide refresh() mientras el replace() sigue en vuelo.
      window.location.assign('/admin')
    } catch {
      setError('No hay conexión con el servidor.')
      setPending(false)
    }
  }

  return (
    <main className="login-shell">
      <form className="login-card" onSubmit={submit}>
        <Brand compact href="/" />
        <div className="upload-icon">
          <Lock size={18} />
        </div>
        <p className="eyebrow">
          <span /> Acceso restringido
        </p>
        <h1>Panel administrativo</h1>
        <p className="muted">Ingresa la contraseña para gestionar el contenido del sitio.</p>

        <label>
          Contraseña
          <input
            type="password"
            value={password}
            autoFocus
            autoComplete="current-password"
            onChange={(event) => setPassword(event.target.value)}
            placeholder="••••••••••"
          />
        </label>

        {error && <p className="form-error">{error}</p>}

        <button className="button button-dark full-button" disabled={pending || !password}>
          {pending ? 'Verificando...' : 'Entrar'} <ArrowUpRight size={15} />
        </button>

        <a className="text-link login-back" href="/">
          Volver al sitio
        </a>
      </form>
    </main>
  )
}
