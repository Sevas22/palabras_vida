'use client'

import { useEffect, useState } from 'react'

/**
 * "En vivo ahora" solo mientras de verdad lo está: lunes a viernes de 5:00 a
 * 6:00 a.m., hora de Colombia. Se calcula en el navegador porque el home se
 * guarda en caché y la hora del servidor no sirve.
 */
function enVivo(ahora = new Date()) {
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Bogota', weekday: 'short', hour: 'numeric', hour12: false,
  }).formatToParts(ahora)
  const dia = partes.find((p) => p.type === 'weekday')?.value
  const hora = Number(partes.find((p) => p.type === 'hour')?.value)
  return dia !== 'Sat' && dia !== 'Sun' && hora === 5
}

export default function AlbaEstado() {
  const [vivo, setVivo] = useState(false)

  useEffect(() => {
    const revisar = () => setVivo(enVivo())
    revisar()
    const id = window.setInterval(revisar, 60_000)
    return () => window.clearInterval(id)
  }, [])

  return vivo ? (
    <span className="alba-vivo es-ahora">En vivo ahora</span>
  ) : (
    <span className="alba-vivo">Lun a vie, 5:00 a.m.</span>
  )
}
