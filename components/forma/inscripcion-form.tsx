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
  /** Las que pidió en el formulario previo: llegan ya marcadas. */
  sugeridas?: string[]
}

type CuponAplicado = { codigo: string; descuentoPct: number; cohorteId: string; escuelaNombre: string }

/** HEIC es el formato del iPhone y el navegador no lo sabe pintar. */
function sePuedeVerEnPantalla(mime: string) {
  return mime.startsWith('image/') && !mime.includes('heic') && !mime.includes('heif')
}

export default function InscripcionForm({ cohortes, yaSolicitadas, sugeridas = [] }: Props) {
  const disponibles = cohortes.filter((c) => !yaSolicitadas.includes(c.id) && c.hayCupo)

  const [elegidasIds, setElegidasIds] = useState<string[]>(
    disponibles.length === 1
      ? [disponibles[0].id]
      : disponibles.filter((c) => sugeridas.includes(c.id)).map((c) => c.id),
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
  /** El cupón del 100 % se canjea aparte; si luego falla el resto, no se repite. */
  const cuponCanjeado = useRef(false)
  const elegidas = disponibles.filter((c) => elegidasIds.includes(c.id))
  const alternar = (id: string) =>
    setElegidasIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))

  // El cupón solo vale para su promoción: si la persona quita esa escuela,
  // deja de aplicar. A las demás no les descuenta nada.
  const descuento = cuponOk && elegidasIds.includes(cuponOk.cohorteId) ? cuponOk : null
  const conCupon = descuento && elegidas.find((c) => c.id === descuento.cohorteId)
  const cuponGratis = descuento?.descuentoPct === 100
  /** Las que sí se pagan. Con un cupón del 100 %, esa escuela sale de la cuenta. */
  const porPagar = cuponGratis ? elegidas.filter((c) => c.id !== descuento.cohorteId) : elegidas
  const gratis = cuponGratis && porPagar.length === 0

  const precioDe = (c: Cohorte) =>
    conDescuento(c.precio_cop, c.id === descuento?.cohorteId ? descuento.descuentoPct : undefined)
  // Si a una le falta el precio no se muestra un total: saldría menor al real.
  const aPagar = porPagar.some((c) => c.precio_cop == null)
    ? null
    : porPagar.reduce((suma, c) => suma + (precioDe(c) ?? 0), 0)

  // Casi siempre es la misma cuenta para todas: se muestra una sola vez.
  const cuentas = [...new Set(porPagar.map((c) => c.datos_pago?.trim()).filter(Boolean))].map((datos) => ({
    datos,
    escuelas: porPagar.filter((c) => c.datos_pago?.trim() === datos).map((c) => c.escuela_nombre),
  }))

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
      setElegidasIds((ids) => (ids.includes(datos.cohorteId) ? ids : [...ids, datos.cohorteId]))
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

  /** Un cupón del 100 % abre su escuela de una vez, sin comprobante. */
  const canjearCuponGratis = async () => {
    if (!descuento || cuponCanjeado.current) return

    const respuesta = await fetch('/api/forma/codigo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ codigo: descuento.codigo }),
    })

    if (!respuesta.ok) {
      const datos = await respuesta.json().catch(() => ({}))
      throw new Error(datos.error ?? 'No se pudo usar el cupón.')
    }
    cuponCanjeado.current = true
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
    if (elegidas.length === 0 || (!gratis && !archivo)) return

    setEnviando(true)
    setError(null)
    setProgreso(0)

    try {
      if (gratis || !archivo) {
        await canjearCuponGratis()
        window.location.assign('/forma/aula')
        return
      }

      // Primero el archivo, directo a Supabase: pasarlo por nuestro servidor
      // se chocaría con el límite de tamaño de la función.
      const comprobantePath = await subirComprobante(archivo, setProgreso)

      if (cuponGratis) await canjearCuponGratis()

      const limpioMonto = monto.replace(/[^\d]/g, '')

      const respuesta = await fetch('/api/forma/inscripcion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cohorteIds: porPagar.map((c) => c.id),
          comprobantePath,
          comprobanteMime: archivo.type,
          comprobanteBytes: archivo.size,
          montoCop: limpioMonto ? Number(limpioMonto) : undefined,
          metodo: metodo.trim() || undefined,
          referencia: referencia.trim() || undefined,
          cupon: cuponGratis ? undefined : descuento?.codigo,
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

  const listo = elegidas.length > 0 && (gratis || Boolean(archivo))

  return (
    <form className="forma-form forma-inscripcion" onSubmit={enviar}>
      <fieldset className="forma-grupo" disabled={enviando}>
        <legend>¿A qué escuelas te inscribes?</legend>
        {disponibles.length > 1 && <p className="forma-ayuda">Toca todas las que quieras.</p>}
        <div className="forma-opciones">
          {disponibles.map((cohorte) => (
            <label
              key={cohorte.id}
              className={`forma-opcion${elegidasIds.includes(cohorte.id) ? ' es-elegida' : ''}`}
              style={{ '--escuela': cohorte.escuela_color } as React.CSSProperties}
            >
              <input
                type="checkbox"
                name="cohorte"
                value={cohorte.id}
                checked={elegidasIds.includes(cohorte.id)}
                onChange={() => alternar(cohorte.id)}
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
              <span className="forma-opcion-marca" aria-hidden>
                <Check size={17} strokeWidth={3} />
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
                {cuponGratis ? 'matrícula gratis' : `${descuento.descuentoPct}% de descuento`}
              </strong>
              <small>Aplica a la matrícula de {descuento.escuelaNombre}.</small>
            </div>
            {conCupon?.precio_cop != null && (
              <div className="forma-cupon-precio">
                <s>{formatearPesos(conCupon.precio_cop)}</s>
                <b>{cuponGratis ? 'Gratis' : formatearPesos(precioDe(conCupon))}</b>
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

      {porPagar.length > 1 && (
        <div className="forma-total" aria-live="polite">
          <ul>
            {porPagar.map((c) => (
              <li key={c.id}>
                <span>{c.escuela_nombre}</span>
                <span>{formatearPesos(precioDe(c)) ?? 'Por confirmar'}</span>
              </li>
            ))}
          </ul>
          {aPagar != null && (
            <p>
              <span>Total de las {porPagar.length} matrículas</span>
              <strong>{formatearPesos(aPagar)}</strong>
            </p>
          )}
        </div>
      )}

      {cuentas.map(({ datos, escuelas }) => (
        <div className="forma-datos-pago" key={datos}>
          <p className="forma-eyebrow">
            Dónde consignar{cuentas.length > 1 && `: ${escuelas.join(', ')}`}
          </p>
          <pre>{datos}</pre>
        </div>
      ))}

      {!gratis && (
      <>
      <fieldset className="forma-grupo" disabled={enviando}>
        <legend>Tu comprobante de pago</legend>
        {porPagar.length > 1 && (
          <p className="forma-ayuda">
            {cuentas.length > 1
              ? 'Estas escuelas reciben el pago en cuentas distintas. Junta los comprobantes en una sola imagen o PDF.'
              : `Haz un solo pago por las ${porPagar.length} escuelas y sube un solo comprobante.`}
          </p>
        )}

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
              placeholder={aPagar ? String(aPagar) : "350000"}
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
