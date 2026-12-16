'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { MINIMO_CARACTERES } from '@/lib/reglas-password'

export default function RegistroForm({ destino, entrar }: { destino: string; entrar: string }) {
  const [nombre, setNombre] = useState('')
  const [apellido, setApellido] = useState('')
  const [email, setEmail] = useState('')
  const [telefono, setTelefono] = useState('')
  const [documento, setDocumento] = useState('')
  const [password, setPassword] = useState('')
  const [aceptaDatos, setAceptaDatos] = useState(false)

  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  const enviar = async (evento: React.FormEvent) => {
    evento.preventDefault()
    setEnviando(true)
    setError(null)

    try {
      const respuesta = await fetch('/api/forma/registro', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre,
          apellido,
          email,
          telefono,
          documento,
          password,
          aceptaDatos,
        }),
      })

      if (!respuesta.ok) {
        const datos = await respuesta.json().catch(() => ({}))
        setError(datos.error ?? 'No se pudo crear la cuenta.')
        setEnviando(false)
        return
      }

      // Recarga completa en vez de router.push: la cookie de sesión acaba de
      // llegar y así el servidor pinta el aula ya sabiendo quién entró.
      window.location.assign(destino)
    } catch {
      setError('No hay conexión con el servidor.')
      setEnviando(false)
    }
  }

  const listo = Boolean(nombre.trim() && email.trim() && password && aceptaDatos)

  return (
    <form className="forma-form" onSubmit={enviar}>
      <div className="forma-campos-par">
        <label>
          Nombre
          <input
            value={nombre}
            autoComplete="given-name"
            disabled={enviando}
            onChange={(evento) => setNombre(evento.target.value)}
            placeholder="María"
          />
        </label>
        <label>
          Apellido
          <input
            value={apellido}
            autoComplete="family-name"
            disabled={enviando}
            onChange={(evento) => setApellido(evento.target.value)}
            placeholder="Rodríguez"
          />
        </label>
      </div>

      <label>
        Correo
        <input
          type="email"
          value={email}
          autoComplete="email"
          disabled={enviando}
          onChange={(evento) => setEmail(evento.target.value)}
          placeholder="maria@correo.com"
        />
      </label>

      <div className="forma-campos-par">
        <label>
          Celular
          <input
            type="tel"
            value={telefono}
            autoComplete="tel"
            disabled={enviando}
            onChange={(evento) => setTelefono(evento.target.value)}
            placeholder="300 000 0000"
          />
        </label>
        <label>
          Cédula
          <input
            value={documento}
            disabled={enviando}
            onChange={(evento) => setDocumento(evento.target.value)}
            placeholder="Para el certificado"
          />
        </label>
      </div>

      <label>
        Contraseña
        <input
          type="password"
          value={password}
          autoComplete="new-password"
          disabled={enviando}
          onChange={(evento) => setPassword(evento.target.value)}
          placeholder={`Mínimo ${MINIMO_CARACTERES} caracteres`}
        />
      </label>

      <label className="forma-casilla">
        <input
          type="checkbox"
          checked={aceptaDatos}
          disabled={enviando}
          onChange={(evento) => setAceptaDatos(evento.target.checked)}
        />
        <span>
          Autorizo el tratamiento de mis datos personales para gestionar mi inscripción y mi
          participación en la escuela, conforme a la Ley 1581 de 2012.
        </span>
      </label>

      {error && <p className="forma-error">{error}</p>}

      <button className="forma-boton forma-boton-claro forma-boton-ancho" disabled={enviando || !listo}>
        {enviando ? 'Creando tu cuenta...' : 'Crear mi cuenta'} <ArrowUpRight size={15} />
      </button>

      <p className="forma-pie-form">
        ¿Ya tienes cuenta? <Link href={entrar}>Entra aquí</Link>
      </p>
    </form>
  )
}
