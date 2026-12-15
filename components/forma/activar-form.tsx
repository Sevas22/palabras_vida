'use client'

import { useState } from 'react'
import { MINIMO_CARACTERES } from '@/lib/reglas-password'

export default function ActivarForm({
  token,
  email,
  pideConsentimiento,
}: {
  token: string
  email: string
  pideConsentimiento: boolean
}) {
  const [password, setPassword] = useState('')
  const [repetida, setRepetida] = useState('')
  const [ver, setVer] = useState(false)
  const [aceptaDatos, setAceptaDatos] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  const enviar = async (evento: React.FormEvent) => {
    evento.preventDefault()
    if (password !== repetida) {
      setError('Las dos contraseñas no son iguales.')
      return
    }
    setEnviando(true)
    setError(null)
    try {
      const respuesta = await fetch('/api/forma/activar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password, aceptaDatos }),
      })
      if (respuesta.ok) {
        window.location.replace('/forma/aula')
        return
      }
      setError((await respuesta.json().catch(() => ({}))).error ?? 'No se pudo guardar.')
    } catch {
      setError('No hay conexión con el servidor.')
    }
    setEnviando(false)
  }

  const tipo = ver ? 'text' : 'password'

  return (
    <form className="forma-form" onSubmit={enviar}>
      {/* Para que el gestor de contraseñas guarde la clave con su correo. */}
      <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />

      <label>
        Contraseña nueva
        <input
          type={tipo}
          value={password}
          autoComplete="new-password"
          disabled={enviando}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={`Mínimo ${MINIMO_CARACTERES} caracteres`}
        />
      </label>
      <label>
        Repítela
        <input
          type={tipo}
          value={repetida}
          autoComplete="new-password"
          disabled={enviando}
          onChange={(e) => setRepetida(e.target.value)}
        />
      </label>

      <label className="forma-casilla">
        <input type="checkbox" checked={ver} onChange={(e) => setVer(e.target.checked)} />
        <span>Mostrar contraseña</span>
      </label>

      {pideConsentimiento && (
        <label className="forma-casilla">
          <input
            type="checkbox"
            checked={aceptaDatos}
            disabled={enviando}
            onChange={(e) => setAceptaDatos(e.target.checked)}
          />
          <span>
            Autorizo el tratamiento de mis datos personales para gestionar mi inscripción y mi
            participación en la escuela, conforme a la Ley 1581 de 2012.
          </span>
        </label>
      )}

      {error && <p className="forma-error" role="alert">{error}</p>}

      <button
        className="forma-boton forma-boton-claro forma-boton-ancho"
        disabled={enviando || !password || !repetida || (pideConsentimiento && !aceptaDatos)}
      >
        {enviando ? 'Guardando...' : 'Guardar y entrar'}
      </button>
    </form>
  )
}
