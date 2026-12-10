'use client'

import { useState } from 'react'

export type Pestana = {
  clave: string
  titulo: string
  aviso?: number
  panel: React.ReactNode
}

/**
 * Las pestañas de la sección Escuela: Cursos, Promociones y Códigos.
 *
 * Los paneles llegan ya renderizados desde el servidor: el cliente solo
 * decide cuál se muestra. La pestaña inicial puede venir en la URL
 * (?tab=promociones) para que un aviso pueda enlazar directo a ella.
 */
export default function EscuelaPestanas({ pestanas, inicial }: { pestanas: Pestana[]; inicial?: string }) {
  const [activa, setActiva] = useState(
    pestanas.some((p) => p.clave === inicial) ? inicial! : pestanas[0]?.clave,
  )

  const cambiar = (clave: string) => {
    setActiva(clave)
    // La URL recuerda la pestaña: recargar o volver atrás no la pierde.
    const url = new URL(window.location.href)
    url.searchParams.set('tab', clave)
    window.history.replaceState(null, '', url)
  }

  return (
    <div className="escuela-panel">
      <div className="admin-pestanas" role="tablist">
        {pestanas.map(({ clave, titulo, aviso }) => (
          <button
            key={clave}
            role="tab"
            aria-selected={activa === clave}
            className={activa === clave ? 'active' : ''}
            onClick={() => cambiar(clave)}
          >
            {titulo}
            {aviso != null && aviso > 0 && <span className="pestana-aviso">{aviso}</span>}
          </button>
        ))}
      </div>

      {pestanas.find((pestana) => pestana.clave === activa)?.panel}
    </div>
  )
}
