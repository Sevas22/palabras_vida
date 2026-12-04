'use client'

import { useState } from 'react'

type Props = {
  solicitudes: React.ReactNode
  promociones: React.ReactNode
  codigos: React.ReactNode
  pendientes: number
}

/**
 * Las tres caras del panel de la escuela.
 *
 * Los paneles llegan ya renderizados desde el servidor como children: así el
 * cliente solo decide cuál se muestra y no tiene que recibir las consultas ni
 * los datos de contacto de nadie que no esté mirando.
 */
export default function EscuelaPestanas({ solicitudes, promociones, codigos, pendientes }: Props) {
  const [activa, setActiva] = useState<'solicitudes' | 'promociones' | 'codigos'>('solicitudes')

  return (
    <div className="escuela-panel">
      <div className="admin-pestanas" role="tablist">
        <button
          role="tab"
          aria-selected={activa === 'solicitudes'}
          className={activa === 'solicitudes' ? 'active' : ''}
          onClick={() => setActiva('solicitudes')}
        >
          Solicitudes
          {pendientes > 0 && <span className="pestana-aviso">{pendientes}</span>}
        </button>
        <button
          role="tab"
          aria-selected={activa === 'promociones'}
          className={activa === 'promociones' ? 'active' : ''}
          onClick={() => setActiva('promociones')}
        >
          Promociones
        </button>
        <button
          role="tab"
          aria-selected={activa === 'codigos'}
          className={activa === 'codigos' ? 'active' : ''}
          onClick={() => setActiva('codigos')}
        >
          Códigos
        </button>
      </div>

      {activa === 'solicitudes' && solicitudes}
      {activa === 'promociones' && promociones}
      {activa === 'codigos' && codigos}
    </div>
  )
}
