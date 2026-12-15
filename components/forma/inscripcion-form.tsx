'use client'

import { useRef, useState } from 'react'
import { ArrowUpRight, Check, FileText, Ticket, Upload, X } from 'lucide-react'
import {
  COMPROBANTE_ACCEPT_ATTRIBUTE,
  MAX_COMPROBANTE_BYTES,
  isAllowedComprobante,
} from '@/lib/media'
import { conDescuento, formatearFechaSuelta, formatearPesos, type Cohorte } from '@/lib/inscripciones'
import { subirComprobante } from '@/lib/upload-client'

type Props = {
  cohortes: Cohorte[]
  /** Cohortes que esta persona ya solicitó: no se pueden volver a pedir. */
  yaSolicitadas: string[]
  /** La que pidió en el formulario previo: llega ya marcada. */
  sugerida?: string
}

type CuponAplicado = { codigo: string; descuentoPct: number; cohorteId: string; escuelaNombre: string }

/** HEIC es el formato del iPhone y el navegador no lo sabe pintar. */
function sePuedeVerEnPantalla(mime: string) {
  return mime.startsWith('image/') && !mime.includes('heic') && !mime.includes('heif')
}

export default function InscripcionForm({ cohortes, yaSolicitadas, sugerida }: Props) {
  const disponibles = cohortes.filter((c) => !yaSolicitadas.includes(c.id) && c.hayCupo)

  const [cohorteId, setCohorteId] = useState(
    disponibles.length === 1
      ? disponibles[0].id
      : (disponibles.find((c) => c.id === sugerida)?.id ?? ''),
  )
  const [archivo, setArchivo] = useState<File | null>(null)
  const [vistaPrevia, setVistaPrevia] = useState<string | null>(null)
  const [monto, setMonto] = useState('')
  const [metodo, setMetodo] = useState('')
  const [referencia, setReferencia] = useState('')

  const [progreso, setProgreso] = useState(0)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [cupon, setCupon] = useState('')
  const [cuponOk, setCuponOk] = useState<CuponAplicado | null>(null)
  const [validando, setValidando] = useState(false)
  const [errorCupon, setErrorCupon] = useState<string | null>(null)

  const inputArchivo = useRef<HTMLInputElement>(null)
  const elegida = cohortes.find((c) => c.id === cohorteId) ?? null

  // El cupón solo vale para su promoción: si la persona cambia de escuela,
  // deja de aplicar.
  const descuento = cuponOk && cuponOk.cohorteId === cohorteId ? cuponOk : null
  const gratis = descuento?.descuentoPct === 100
  const aPagar = conDescuento(elegida?.precio_cop, descuento?.descuentoPct)

  const aplicarCupon = async () => {
    if (!cupon.trim()) return
    setValidando(true)
    setErrorCupon(null)

    try {
      const respuesta = await fetch('/api/forma/cupon', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ codigo: cupon }),
      })
      const datos = await respuesta.json().catch(() => ({}))

      if (!respuesta.ok) {
        setErrorCupon(datos.error ?? 'No se pudo comprobar el cupón.')
        return
      }

      if (!disponibles.some((c) => c.id === datos.cohorteId)) {
        setErrorCupon(`Ese cupón es para ${datos.escuelaNombre}, y ya tienes una solicitud ahí.`)
        return
      }

      setCuponOk(datos)
      setCohorteId(datos.cohorteId)
    } catch {
      setErrorCupon('No hay conexión con el servidor.')
    } finally {
      setValidando(false)
    }
  }

  const quitarCupon = () => {
    setCuponOk(null)
    setCupon('')
    setErrorCupon(null)
  }

  /** Con un cupón del 100 % no hay nada que pagar: se entra directo. */
  const entrarGratis = async () => {
    if (!descuento) return
    setEnviando(true)
    setError(null)

    try {
      const respuesta = await fetch('/api/forma/codigo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ codigo: descuento.codigo }),
      })

      if (!respuesta.ok) {
        const datos = await respuesta.json().catch(() => ({}))
        setError(datos.error ?? 'No se pudo usar el cupón.')
        setEnviando(false)
        return
      }

      window.location.assign('/forma/aula')
    } catch {
      setError('No hay conexión con el servidor.')
      setEnviando(false)
    }
  }

  const elegirArchivo = (evento: React.ChangeEvent<HTMLInputElement>) => {
    const nuevo = evento.target.files?.[0] ?? null
    setError(null)

    if (!nuevo) {
      setArchivo(null)
      setVistaPrevia(null)
      return
    }

    // Se comprueba aquí además de en el servidor para no hacerle subir
    // 9 MB a alguien con datos móviles antes de decirle que no sirve.
    if (!isAllowedComprobante(nuevo.type)) {
      setError('Sube una foto (JPG o PNG) o el PDF que te dio el banco.')
      setArchivo(null)
      setVistaPrevia(null)
      return
    }

    if (nuevo.size > MAX_COMPROBANTE_BYTES) {
      const mb = (nuevo.size / 1024 / 1024).toFixed(1)
      setError(`La imagen pesa ${mb} MB y el máximo son ${MAX_COMPROBANTE_BYTES / 1024 / 1024} MB.`)
      setArchivo(null)
      setVistaPrevia(null)
      return
    }

    setArchivo(nuevo)
    setVistaPrevia(sePuedeVerEnPantalla(nuevo.type) ? URL.createObjectURL(nuevo) : null)
  }

  const enviar = async (evento: React.FormEvent) => {
    evento.preventDefault()
    if (gratis) return entrarGratis()
    if (!cohorteId || !archivo) return

    setEnviando(true)
    setError(null)
    setProgreso(0)

    try {
      // Primero el archivo, directo a Supabase: pasarlo por nuestro servidor
      // se chocaría con el límite de tamaño de la función.
      const comprobantePath = await subirComprobante(archivo, setProgreso)

      const limpioMonto = monto.replace(/[^\d]/g, '')

      const respuesta = await fetch('/api/forma/inscripcion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cohorteId,
          comprobantePath,
          comprobanteMime: archivo.type,
          comprobanteBytes: archivo.size,
          montoCop: limpioMonto ? Number(limpioMonto) : undefined,
          metodo: metodo.trim() || undefined,
          referencia: referencia.trim() || undefined,
          cupon: descuento?.codigo,
        }),
      })

      if (!respuesta.ok) {
        const datos = await respuesta.json().catch(() => ({}))
        setError(datos.error ?? 'No se pudo registrar la inscripción.')
        setEnviando(false)
        return
      }

      window.location.assign('/forma/aula')
    } catch (fallo) {
      setError((fallo as Error).message || 'No se pudo subir el comprobante.')
      setEnviando(false)
    }
  }

  if (disponibles.length === 0) {
    return (
      <div className="forma-aviso">
        <Check size={18} />
        <div>
          <strong>No hay nada pendiente por ahora.</strong>
          <p>
            Ya solicitaste todas las escuelas que están abiertas, o las inscripciones están
            cerradas. Mira cómo va lo tuyo en tu aula.
          </p>
        </div>
      </div>
    )
  }

  const listo = Boolean(cohorteId && (gratis || archivo))

  return (
    <form className="forma-form forma-inscripcion" onSubmit={enviar}>
      <fieldset className="forma-grupo" disabled={enviando}>
        <legend>¿A qué escuela te inscribes?</legend>
        <div className="forma-opciones">
          {disponibles.map((cohorte) => (
            <label
              key={cohorte.id}
              className={`forma-opcion${cohorteId === cohorte.id ? ' es-elegida' : ''}`}
              style={{ '--escuela': cohorte.escuela_color } as React.CSSProperties}
            >
              <input
                type="radio"
                name="cohorte"
                value={cohorte.id}
                checked={cohorteId === cohorte.id}
                onChange={() => setCohorteId(cohorte.id)}
              />
              <span className="forma-opcion-barra" />
              <span className="forma-opcion-cuerpo">
                <strong>{cohorte.escuela_nombre}</strong>
                <span className="forma-opcion-meta">
                  {cohorte.nombre}
                  {cohorte.fecha_inicio && ` · empieza el ${formatearFechaSuelta(cohorte.fecha_inicio)}`}
                </span>
                {cohorte.precio_cop != null && (
                  <span className="forma-opcion-precio">{formatearPesos(cohorte.precio_cop)}</span>
                )}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="forma-grupo" disabled={enviando}>
        <legend>
          Cupón de descuento <span className="forma-opcional">opcional</span>
        </legend>

        {descuento ? (
          <div className="forma-cupon-ok">
            <div>
              <strong>
                <Ticket size={14} /> {descuento.codigo} ·{' '}
                {gratis ? 'matrícula gratis' : `${descuento.descuentoPct}% de descuento`}
              </strong>
              <small>Aplica a la matrícula de {descuento.escuelaNombre}.</small>
            </div>
            {elegida?.precio_cop != null && (
              <div className="forma-cupon-precio">
                <s>{formatearPesos(elegida.precio_cop)}</s>
                <b>{gratis ? 'Gratis' : formatearPesos(aPagar)}</b>
              </div>
            )}
            <button type="button" className="forma-enlace-suelto" onClick={quitarCupon}>
              <X size={13} /> Quitar
            </button>
          </div>
        ) : (
          <div className="forma-cupon">
            <input
              value={cupon}
              spellCheck={false}
              autoCapitalize="characters"
              placeholder="Escribe tu cupón"
              onChange={(e) => setCupon(e.target.value.toUpperCase())}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  aplicarCupon()
                }
              }}
            />
            <button
              type="button"
              className="forma-boton forma-boton-borde"
              disabled={validando || !cupon.trim()}
              onClick={aplicarCupon}
            >
              <Ticket size={15} /> {validando ? 'Comprobando...' : 'Aplicar'}
            </button>
          </div>
        )}
        {errorCupon && <p className="forma-error">{errorCupon}</p>}
      </fieldset>

      {!gratis && elegida?.datos_pago && (
        <div className="forma-datos-pago">
          <p className="forma-eyebrow">Dónde consignar</p>
          <pre>{elegida.datos_pago}</pre>
        </div>
      )}

      {!gratis && (
      <>
      <fieldset className="forma-grupo" disabled={enviando}>
        <legend>Tu comprobante de pago</legend>

        <input
          ref={inputArchivo}
          type="file"
          className="forma-input-oculto"
          accept={COMPROBANTE_ACCEPT_ATTRIBUTE}
          onChange={elegirArchivo}
        />

        <button
          type="button"
          className="forma-soltar"
          onClick={() => inputArchivo.current?.click()}
        >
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
          <button type="button" className="forma-enlace-suelto" onClick={() => inputArchivo.current?.click()}>
            Cambiar el archivo
          </button>
        )}
      </fieldset>

      <fieldset className="forma-grupo" disabled={enviando}>
        <legend>
          Datos del pago <span className="forma-opcional">opcional</span>
        </legend>
        <p className="forma-ayuda">
          Si los escribes, al administrador le toma un minuto aprobarte en vez de tener que
          descifrar la imagen.
        </p>

        <div className="forma-campos-par">
          <label>
            Cuánto pagaste
            <input
              inputMode="numeric"
              value={monto}
              onChange={(evento) => setMonto(evento.target.value)}
              placeholder={aPagar != null ? String(aPagar) : "350000"}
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
      </>
      )}

      {error && <p className="forma-error">{error}</p>}

      {enviando && progreso > 0 && progreso < 100 && (
        <div className="forma-progreso" role="progressbar" aria-valuenow={progreso}>
          <span style={{ width: `${progreso}%` }} />
          <small>Subiendo tu comprobante... {progreso}%</small>
        </div>
      )}

      <button
        className="forma-boton forma-boton-claro forma-boton-ancho"
        disabled={enviando || !listo}
      >
        {enviando ? 'Enviando...' : gratis ? 'Entrar a mi aula' : 'Enviar mi inscripción'} <ArrowUpRight size={15} />
      </button>

      <p className="forma-pie-form">
        {gratis
          ? 'Tu cupón cubre toda la matrícula: entras de una vez, sin comprobante.'
          : 'El administrador revisa tu pago y te avisa. Mientras tanto puedes cerrar esta página.'}
      </p>
    </form>
  )
}
