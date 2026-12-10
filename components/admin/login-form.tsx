'use client'

import { useRef, useState } from 'react'
import { ArrowRight, Eye, EyeOff, KeyRound, Mail } from 'lucide-react'
import Brand from '@/components/site/brand'
import Marca from '@/components/marca'

type Modo = 'cuenta' | 'clave'

/**
 * Entrada al panel.
 *
 * La puerta principal es la cuenta personal de administrador (correo y
 * contraseña, usuarios con rol 'admin'): deja rastro de quién aprobó qué.
 * La contraseña única de siempre sigue disponible como puerta de repuesto,
 * para no dejar fuera a nadie mientras todos tienen su cuenta.
 */
export default function LoginForm() {
  const [modo, setModo] = useState<Modo>('cuenta')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [ver, setVer] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  // Cada intento lleva un número: si la respuesta llega tarde, cuando ya se
  // cambió de modo, se descarta en vez de pintar un error que no toca.
  const intento = useRef(0)

  const cambiarModo = (nuevo: Modo) => {
    intento.current++
    setModo(nuevo)
    setPending(false)
    setError(null)
    setPassword('')
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const este = ++intento.current
    setPending(true)
    setError(null)

    try {
      const response =
        modo === 'cuenta'
          ? await fetch('/api/forma/entrar', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ email, password }),
            })
          : await fetch('/api/admin/login', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ password }),
            })

      const data = await response.json().catch(() => ({}))
      if (este !== intento.current) return

      if (!response.ok) {
        setError(data.error ?? 'No se pudo iniciar sesión.')
        setPending(false)
        return
      }

      // Una cuenta de estudiante entra bien pero no tiene nada que hacer aquí:
      // se cierra esa sesión para no dejarla abierta a medias.
      if (modo === 'cuenta' && data.rol !== 'admin') {
        await fetch('/api/forma/salir', { method: 'POST' }).catch(() => {})
        setError('Esa cuenta es de estudiante. Su aula está en /forma/aula.')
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

  const listo = modo === 'cuenta' ? Boolean(email.trim() && password) : Boolean(password)

  return (
    <main className="acceso">
      <aside className="acceso-marca">
        <Marca forma="trazo-a" color="#25A7AA" className="acceso-trazo-1" />
        <Marca forma="salpicadura-a" color="#E8622C" className="acceso-gotas-1" />
        <Marca forma="trazo-b" color="#E8622C" className="acceso-trazo-2" />
        <Marca forma="salpicadura-b" color="#25A7AA" className="acceso-gotas-2" />

        <Brand href="/" />

        <div className="acceso-marca-texto">
          <p className="acceso-eyebrow">Panel administrativo</p>
          <h2>
            Todo lo que se publica,
            <br />
            <em>desde un solo lugar.</em>
          </h2>
          <ul>
            <li>Prédicas, eventos y recursos del sitio</li>
            <li>Matrículas, pagos y avance de los estudiantes</li>
            <li>Cursos, promociones y cupones de FORMA</li>
          </ul>
        </div>

        <p className="acceso-pie">Palabras de Vida · Escuela FORMA</p>
      </aside>

      <section className="acceso-lado">
        <form className="acceso-form" onSubmit={submit}>
          <p className="eyebrow">
            <span /> Acceso restringido
          </p>
          <h1>Bienvenido de nuevo</h1>
          <p className="acceso-ayuda">
            {modo === 'cuenta'
              ? 'Entra con tu cuenta de administrador.'
              : 'Entra con la clave compartida del panel.'}
          </p>

          {modo === 'cuenta' && (
            <label className="acceso-campo">
              <span>Correo</span>
              <div className="acceso-input">
                <Mail size={16} />
                <input
                  type="email"
                  value={email}
                  autoFocus
                  autoComplete="username"
                  placeholder="tu@correo.com"
                  onChange={(event) => setEmail(event.target.value)}
                />
              </div>
            </label>
          )}

          <label className="acceso-campo">
            <span>{modo === 'cuenta' ? 'Contraseña' : 'Clave del panel'}</span>
            <div className="acceso-input">
              <KeyRound size={16} />
              <input
                type={ver ? 'text' : 'password'}
                value={password}
                autoFocus={modo === 'clave'}
                autoComplete="current-password"
                placeholder="••••••••••"
                onChange={(event) => setPassword(event.target.value)}
              />
              <button
                type="button"
                className="acceso-ver"
                onClick={() => setVer((v) => !v)}
                aria-label={ver ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              >
                {ver ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </label>

          {error && <p className="form-error">{error}</p>}

          <button className="acceso-boton" disabled={pending || !listo}>
            {pending ? 'Verificando...' : 'Entrar al panel'} <ArrowRight size={16} />
          </button>

          <div className="acceso-separador">
            <span>o</span>
          </div>

          <button
            type="button"
            className="acceso-alterno"
            onClick={() => cambiarModo(modo === 'cuenta' ? 'clave' : 'cuenta')}
          >
            {modo === 'cuenta' ? 'Usar la clave compartida del panel' : 'Usar mi cuenta de administrador'}
          </button>

          <a className="acceso-volver" href="/">
            ← Volver al sitio
          </a>
        </form>
      </section>
    </main>
  )
}
