'use client'

import { useRef, useState } from 'react'
import { ArrowUpRight, FileText, Upload } from 'lucide-react'
import {
  COMPROBANTE_ACCEPT_ATTRIBUTE,
  MAX_COMPROBANTE_BYTES,
  isAllowedComprobante,
} from '@/lib/media'
import { subirComprobante } from '@/lib/upload-client'

/** HEIC es el formato del iPhone y el navegador no lo sabe pintar. */
function sePuedeVerEnPantalla(mime: string) {
  return mime.startsWith('image/') && !mime.includes('heic') && !mime.includes('heif')
}

/**
 * Pagar un módulo terminado.
 *
 * Es el mismo gesto que el de la matrícula —sube la foto del comprobante—
 * pero va contra /api/forma/pago-modulo, que solo lo acepta si la persona
 * completó todas las clases del módulo.
 */
export default function PagoModuloForm({ moduloId, precio }: { moduloId: string; precio: number }) {
  const [archivo, setArchivo] = useState<File | null>(null)
  const [vistaPrevia, setVistaPrevia] = useState<string | null>(null)
  const [monto, setMonto] = useState(precio ? String(precio) : '')
  const [metodo, setMetodo] = useState('')
  const [referencia, setReferencia] = useState('')

  const [progreso, setProgreso] = useState(0)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const inputArchivo = useRef<HTMLInputElement>(null)

  const elegirArchivo = (evento: React.ChangeEvent<HTMLInputElement>) => {
    const nuevo = evento.target.files?.[0] ?? null
    setError(null)
    setArchivo(null)
    setVistaPrevia(null)

    if (!nuevo) return

    if (!isAllowedComprobante(nuevo.type)) {
      setError('Sube una foto (JPG o PNG) o el PDF que te dio el banco.')
      return
    }

    if (nuevo.size > MAX_COMPROBANTE_BYTES) {
      const mb = (nuevo.size / 1024 / 1024).toFixed(1)
      setError(`La imagen pesa ${mb} MB y el máximo son ${MAX_COMPROBANTE_BYTES / 1024 / 1024} MB.`)
      return
    }

    setArchivo(nuevo)
    setVistaPrevia(sePuedeVerEnPantalla(nuevo.type) ? URL.createObjectURL(nuevo) : null)
  }

  const enviar = async (evento: React.FormEvent) => {
    evento.preventDefault()
    if (!archivo) return

    setEnviando(true)
    setError(null)
    setProgreso(0)

    try {
      const comprobantePath = await subirComprobante(archivo, setProgreso)
      const limpioMonto = monto.replace(/[^\d]/g, '')

      const respuesta = await fetch('/api/forma/pago-modulo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          moduloId,
          comprobantePath,
          comprobanteMime: archivo.type,
          comprobanteBytes: archivo.size,
          montoCop: limpioMonto ? Number(limpioMonto) : undefined,
          metodo: metodo.trim() || undefined,
          referencia: referencia.trim() || undefined,
        }),
      })

      if (!respuesta.ok) {
        const datos = await respuesta.json().catch(() => ({}))
        setError(datos.error ?? 'No se pudo registrar el pago.')
        setEnviando(false)
        return
      }

      window.location.assign('/forma/aula')
    } catch (fallo) {
      setError((fallo as Error).message || 'No se pudo subir el comprobante.')
      setEnviando(false)
    }
  }

  return (
    <form className="forma-form forma-inscripcion" onSubmit={enviar}>
      <fieldset className="forma-grupo" disabled={enviando}>
        <legend>Tu comprobante de pago</legend>

        <input
          ref={inputArchivo}
          type="file"
          className="forma-input-oculto"
          accept={COMPROBANTE_ACCEPT_ATTRIBUTE}
          onChange={elegirArchivo}
        />

        <button type="button" className="forma-soltar" onClick={() => inputArchivo.current?.click()}>
          {vistaPrevia ? (
            <img src={vistaPrevia} alt="Tu comprobante" className="forma-soltar-vista" />
          ) : archivo ? (
            <span className="forma-soltar-archivo">
              <FileText size={28} />
              {archivo.name}
            </span>
          ) : (
            <span className="forma-soltar-vacio">
              <Upload size={28} />
              <strong>Toca para elegir la foto</strong>
              <small>Una captura del pago o el PDF del banco. Hasta 10 MB.</small>
            </span>
          )}
        </button>

        {archivo && !enviando && (
          <button
            type="button"
            className="forma-enlace-suelto"
            onClick={() => inputArchivo.current?.click()}
          >
            Cambiar el archivo
          </button>
        )}
      </fieldset>

      <fieldset className="forma-grupo" disabled={enviando}>
        <legend>
          Datos del pago <span className="forma-opcional">opcional</span>
        </legend>

        <div className="forma-campos-par">
          <label>
            Cuánto pagaste
            <input
              inputMode="numeric"
              value={monto}
              onChange={(evento) => setMonto(evento.target.value)}
            />
          </label>
          <label>
            Cómo pagaste
            <input
              value={metodo}
              onChange={(evento) => setMetodo(evento.target.value)}
              placeholder="Nequi, Bancolombia..."
            />
          </label>
        </div>

        <label>
          Número de referencia
          <input
            value={referencia}
            onChange={(evento) => setReferencia(evento.target.value)}
            placeholder="El que aparece en el recibo"
          />
        </label>
      </fieldset>

      {error && <p className="forma-error">{error}</p>}

      {enviando && progreso > 0 && progreso < 100 && (
        <div className="forma-progreso" role="progressbar" aria-valuenow={progreso}>
          <span style={{ width: `${progreso}%` }} />
          <small>Subiendo tu comprobante... {progreso}%</small>
        </div>
      )}

      <button className="forma-boton forma-boton-claro forma-boton-ancho" disabled={enviando || !archivo}>
        {enviando ? 'Enviando...' : 'Enviar el pago'} <ArrowUpRight size={15} />
      </button>

      <p className="forma-pie-form">
        Lo comprobamos y te abrimos el siguiente módulo. Mientras tanto verás «Estamos comprobando tu pago» en tu aula.
      </p>
    </form>
  )
}
