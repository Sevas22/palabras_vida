'use client'

import { useState } from 'react'

type Canal = 'correo' | 'whatsapp'

export default function RecuperarForm({ porCorreo }: { porCorreo: boolean }) {
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [listo, setListo] = useState<Canal | null>(null)

  const pedir = async (canal: Canal) => {
    setEnviando(true)
    setError(null)
    try {
      const respuesta = await fetch('/api/forma/recuperar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, canal }),
      })
      const datos = await respuesta.json().catch(() => ({}))
      if (respuesta.ok) setListo(datos.canal ?? 'whatsapp')
      else setError(datos.error ?? 'No se pudo enviar.')
    } catch {
      setError('No hay conexión con el servidor.')
    }
    setEnviando(false)
  }

  const fallo = error && <p className="forma-error" role="alert">{error}</p>

  if (listo === 'whatsapp') {
    return (
      <p className="forma-acceso-texto" role="status">
        Recibimos tu solicitud. Si ese correo tiene una cuenta, la escuela te enviará un enlace por
        WhatsApp al celular que registraste. Lo envía una persona, así que puede tardar un poco.
      </p>
    )
  }

  if (listo === 'correo') {
    return (
      <div className="forma-form">
        <p className="forma-acceso-texto" role="status">
          Revisa tu correo. Si <strong>{email.trim()}</strong> tiene una cuenta, en un momento te llega
          un enlace para crear tu contraseña. Vence en una hora.
        </p>
        <p className="forma-acceso-texto">
          ¿No lo ves? Busca en la carpeta de spam. Si ya no usas ese correo, pídelo por WhatsApp y
          alguien de la escuela te lo enviará al celular que registraste.
        </p>
        {fallo}
        <button
          type="button"
          className="forma-boton forma-boton-ancho forma-boton-borde"
          disabled={enviando}
          onClick={() => pedir('whatsapp')}
        >
          {enviando ? 'Enviando...' : 'Pedirlo por WhatsApp'}
        </button>
        <button type="button" className="forma-enlace-boton" disabled={enviando} onClick={() => setListo(null)}>
          Escribir otro correo
        </button>
      </div>
    )
  }

  return (
    <form
      className="forma-form"
      onSubmit={(evento) => {
        evento.preventDefault()
        void pedir('correo')
      }}
    >
      <p className="forma-acceso-texto">
        {porCorreo
          ? 'Escribe el correo de tu cuenta y te enviaremos un enlace para crear una nueva.'
          : 'Escribe tu correo y la escuela te enviará por WhatsApp un enlace para crear una nueva.'}
      </p>
      <label>
        Correo
        <input
          type="email"
          value={email}
          autoComplete="email"
          disabled={enviando}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="maria@correo.com"
        />
      </label>
      {fallo}
      <button className="forma-boton forma-boton-claro forma-boton-ancho" disabled={enviando || !email.trim()}>
        {enviando ? 'Enviando...' : 'Enviar enlace'}
      </button>
    </form>
  )
}
