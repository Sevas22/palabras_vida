'use client'

import { useState } from 'react'
import type { AccesoPendiente } from '@/lib/enlaces'
import { numeroWhatsapp } from '@/lib/telefono'
import EnviarAcceso from './enviar-acceso'

const POR_TANDA = 25

const fecha = (iso: string) =>
  new Intl.DateTimeFormat('es-CO', {
    day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota',
  }).format(new Date(iso))

/** Quién espera su enlace: cuentas sin estrenar y quien olvidó la clave. */
export default function AccesosPendientes({ items }: { items: AccesoPendiente[] }) {
  const [verGenerados, setVerGenerados] = useState(false)
  const [limite, setLimite] = useState(POR_TANDA)
  if (items.length === 0) return null

  const generados = items.filter((i) => i.enviadoEn)
  const faltan = items.filter((i) => !i.enviadoEn)
  const lista = verGenerados ? generados : faltan

  const cambiar = (valor: boolean) => {
    setVerGenerados(valor)
    setLimite(POR_TANDA)
  }

  return (
    <section className="est-bandeja">
      <h2 className="admin-subtitulo">Accesos por enviar</h2>
      <p className="acceso-ayuda">
        Cada persona recibe un enlace personal para crear su contraseña. WhatsApp se abre con el
        mensaje escrito; solo falta tocar enviar.
      </p>

      <div className="est-filtros">
        <button type="button" className={verGenerados ? '' : 'activo'} onClick={() => cambiar(false)}>
          Sin enlace <span>{faltan.length}</span>
        </button>
        <button type="button" className={verGenerados ? 'activo' : ''} onClick={() => cambiar(true)}>
          Enlace generado, sin usar <span>{generados.length}</span>
        </button>
      </div>

      {lista.length === 0 ? (
        <p className="acceso-ayuda">No hay nadie en esta lista.</p>
      ) : (
        <ul className="acceso-lista">
          {lista.slice(0, limite).map((i) => (
            <li key={i.id}>
              <span>
                <strong>{i.nombre}</strong>
                <small>
                  {i.motivo === 'recuperacion' ? 'Olvidó su contraseña' : 'Cuenta sin activar'}
                  {numeroWhatsapp(i.telefono) ? `, ${i.telefono}` : ', sin celular válido'}
                  {i.enviadoEn && `, enlace del ${fecha(i.enviadoEn)}`}
                </small>
              </span>
              <EnviarAcceso
                usuarioId={i.id}
                telefono={i.telefono}
                etiqueta={i.enviadoEn ? 'Enviar uno nuevo' : undefined}
              />
            </li>
          ))}
        </ul>
      )}

      {lista.length > limite && (
        <button type="button" className="acceso-mas" onClick={() => setLimite(limite + POR_TANDA)}>
          Ver más ({lista.length - limite})
        </button>
      )}
    </section>
  )
}
