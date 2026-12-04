'use client'

import { LogOut } from 'lucide-react'

export default function SalirBoton() {
  const salir = async () => {
    await fetch('/api/forma/salir', { method: 'POST' })
    // Recarga completa para que no quede nada del aula en la caché del router.
    window.location.assign('/forma')
  }

  return (
    <button className="forma-salir" onClick={salir}>
      <LogOut size={15} /> Salir
    </button>
  )
}
