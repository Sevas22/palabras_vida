'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Copy, MessageCircle } from 'lucide-react'
import type { EnlaceCreado } from '@/lib/enlaces'
import { numeroWhatsapp } from '@/lib/telefono'

function mensaje(e: EnlaceCreado, url: string) {
  const saludo =
    e.motivo === 'activacion'
      ? `Hola ${e.nombre}, ya tienes tu cuenta en la Escuela FORMA. Crea tu contraseña con este enlace personal:`
      : `Hola ${e.nombre}, con este enlace personal puedes crear una contraseña nueva para la Escuela FORMA:`
  return `${saludo}\n\n${url}\n\nTu correo para entrar es ${e.email}. El enlace sirve una sola vez y vence en ${e.dias} días. No lo compartas.`
}

/**
 * Genera el enlace personal y abre WhatsApp con el mensaje escrito.
 *
 * Cada clic crea un enlace nuevo y anula el anterior: el token no se guarda,
 * así que no hay forma de volver a mostrar uno viejo.
 */
export default function EnviarAcceso({
  usuarioId,
  telefono,
  etiqueta = 'Enviar por WhatsApp',
}: {
  usuarioId: string
  telefono: string | null
  etiqueta?: string
}) {
  const router = useRouter()
  const [ocupado, setOcupado] = useState(false)
  const [copiado, setCopiado] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const numero = numeroWhatsapp(telefono)

  const crear = async () => {
    const respuesta = await fetch('/api/admin/enlace', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usuarioId }),
    })
    const datos = await respuesta.json().catch(() => ({}))
    if (!respuesta.ok) throw new Error(datos.error ?? 'No se pudo crear el enlace.')
    const enlace = datos as EnlaceCreado
    return mensaje(enlace, `${window.location.origin}/forma/activar/${enlace.token}`)
  }

  const hacer = async (accion: () => Promise<void>) => {
    setOcupado(true)
    setError(null)
    try {
      await accion()
      router.refresh()
    } catch (e) {
      setError((e as Error).message)
    }
    setOcupado(false)
  }

  const enviar = () => {
    // La pestaña se abre ya, dentro del clic: después de esperar al servidor
    // el navegador la bloquearía como ventana emergente.
    const ventana = window.open('', '_blank')
    if (ventana) ventana.opener = null
    void hacer(async () => {
      try {
        const texto = await crear()
        const url = `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`
        if (ventana) ventana.location.href = url
        else window.location.href = url
      } catch (e) {
        ventana?.close()
        throw e
      }
    })
  }

  const copiar = () =>
    hacer(async () => {
      await navigator.clipboard.writeText(await crear())
      setCopiado(true)
      window.setTimeout(() => setCopiado(false), 2500)
    })

  return (
    <span className="acceso-enviar">
      {numero && (
        <button type="button" className="acceso-wa" disabled={ocupado} onClick={enviar}>
          <MessageCircle size={14} /> {etiqueta}
        </button>
      )}
      <button type="button" className="acceso-copiar" disabled={ocupado} onClick={copiar}>
        {copiado ? <Check size={14} /> : <Copy size={14} />} {copiado ? 'Copiado' : 'Copiar mensaje'}
      </button>
      {error && <small role="alert">{error}</small>}
    </span>
  )
}
