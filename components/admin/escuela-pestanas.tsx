'use client'

import { useState } from 'react'

type Clave = 'solicitudes' | 'personas' | 'promociones' | 'codigos'

type Props = {
  solicitudes: React.ReactNode
  personas: React.ReactNode
  promociones: React.ReactNode
  codigos: React.ReactNode
  pendientes: number
  registradas: number
}

/**
 * Las cuatro caras del panel de la escuela.
 *
 * Los paneles llegan ya renderizados desde el servidor como children: así el
 * cliente solo decide cuál se muestra y no tiene que recibir las consultas ni
 * los datos de contacto de nadie que no esté mirando.
 */
export default function EscuelaPestanas({
  solicitudes,
  personas,
  promociones,
  codigos,
  pendientes,
  registradas,
}: Props) {
  const [activa, setActiva] = useState<Clave>('solicitudes')

  const pestanas: { clave: Clave; titulo: string; aviso?: number; panel: React.ReactNode }[] = [
    { clave: 'solicitudes', titulo: 'Solicitudes', aviso: pendientes, panel: solicitudes },
    { clave: 'personas', titulo: 'Personas', aviso: registradas, panel: personas },
    { clave: 'promociones', titulo: 'Promociones', panel: promociones },
    { clave: 'codigos', titulo: 'Códigos', panel: codigos },
  ]

  return (
    <div className="escuela-panel">
      <div className="admin-pestanas" role="tablist">
        {pestanas.map(({ clave, titulo, aviso }) => (
          <button
            key={clave}
            role="tab"
            aria-selected={activa === clave}
            className={activa === clave ? 'active' : ''}
            onClick={() => setActiva(clave)}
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
