'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeftRight, Banknote, Check, ExternalLink, LockOpen, X } from 'lucide-react'
import type { EstadoInscripcion } from '@/lib/inscripciones'
import type { Modulo, ModuloParaAbrir } from '@/lib/catalogo'
import ElegirApertura, {
  aperturaInicial,
  ChipsDeClases,
  cuerpoDeApertura,
  faltaElegir,
  textoAprobar,
} from './elegir-apertura'
import { ETIQUETA_MODULO } from '@/lib/progreso'

/** Una llamada al panel con su estado de ocupado y su error, sin repetirlo en cada botón. */
function useAccion() {
  const router = useRouter()
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  const correr = async (url: string, method: string, body: unknown) => {
    setOcupado(true)
    setError(null)
    setAviso(null)
    try {
      const respuesta = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const datos = await respuesta.json().catch(() => ({}))
      if (!respuesta.ok) {
        setError(datos.error ?? 'No se pudo guardar el cambio.')
        return false
      }
      if (datos.aviso) setAviso(datos.aviso)
      router.refresh()
      return true
    } catch {
      setError('No hay conexión con el servidor.')
      return false
    } finally {
      setOcupado(false)
    }
  }

  return { ocupado, error, aviso, correr }
}

/** Pedir el motivo de un rechazo: es lo que lee la persona en su aula. */
function Rechazo({
  ocupado,
  onConfirmar,
  onCancelar,
  ejemplo,
}: {
  ocupado: boolean
  onConfirmar: (motivo: string) => void
  onCancelar: () => void
  ejemplo: string
}) {
  const [motivo, setMotivo] = useState('')
  return (
    <div className="ficha-rechazo">
      <textarea
        rows={2}
        autoFocus
        value={motivo}
        disabled={ocupado}
        placeholder={ejemplo}
        onChange={(e) => setMotivo(e.target.value)}
      />
      <div className="ficha-botones">
        <button className="boton-peligro" disabled={ocupado || !motivo.trim()} onClick={() => onConfirmar(motivo)}>
          {ocupado ? 'Guardando...' : 'Confirmar rechazo'}
        </button>
        <button className="boton-suave" disabled={ocupado} onClick={onCancelar}>
          Cancelar
        </button>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────

export function DecisionMatricula({
  inscripcionId,
  estado,
  modulos,
  pagoId,
}: {
  inscripcionId: string
  estado: EstadoInscripcion
  modulos: ModuloParaAbrir[]
  pagoId: string | null
}) {
  const { ocupado, error, correr } = useAccion()
  const [rechazando, setRechazando] = useState(false)
  const [apertura, setApertura] = useState(() => aperturaInicial(modulos))

  const decidir = (nuevo: EstadoInscripcion, motivo?: string) =>
    correr(`/api/admin/inscripcion/${inscripcionId}`, 'PATCH', {
      estado: nuevo,
      motivo,
      ...(nuevo === 'aprobada' && cuerpoDeApertura(apertura)),
    }).then(
      (ok) => ok && setRechazando(false),
    )

  return (
    <div className="ficha-decision">
      {pagoId && (
        <a className="preview-button" href={`/api/admin/comprobante/${pagoId}`} target="_blank" rel="noreferrer">
          Ver comprobante <ExternalLink size={14} />
        </a>
      )}

      {estado !== 'aprobada' && !rechazando && (
        <ElegirApertura modulos={modulos} valor={apertura} ocupado={ocupado} onCambiar={setApertura} />
      )}

      {rechazando ? (
        <Rechazo
          ocupado={ocupado}
          ejemplo="La foto no se lee. Envíala de nuevo donde se vean la fecha y el valor."
          onConfirmar={(motivo) => decidir('rechazada', motivo)}
          onCancelar={() => setRechazando(false)}
        />
      ) : (
        <div className="ficha-botones">
          {estado !== 'aprobada' && (
            <button
              className="boton-primario"
              disabled={ocupado || faltaElegir(apertura)}
              onClick={() => decidir('aprobada')}
            >
              <Check size={15} /> {ocupado ? 'Guardando...' : textoAprobar(apertura, modulos)}
            </button>
          )}
          {estado !== 'rechazada' && (
            <button className="boton-suave" disabled={ocupado} onClick={() => setRechazando(true)}>
              <X size={15} /> {estado === 'aprobada' ? 'Revocar' : 'Rechazar'}
            </button>
          )}
        </div>
      )}
      {error && <p className="form-error">{error}</p>}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────

/** Para quien marcó la escuela equivocada: mueve la inscripción con su pago. */
export function CambiarEscuela({
  inscripcionId,
  actual,
  opciones,
}: {
  inscripcionId: string
  actual: string
  opciones: { slug: string; nombre: string }[]
}) {
  const { ocupado, error, correr } = useAccion()
  const [abierto, setAbierto] = useState(false)
  const [destino, setDestino] = useState('')
  const elegida = opciones.find((o) => o.slug === destino)

  if (opciones.length === 0) return null

  if (!abierto) {
    return (
      <button className="boton-suave" onClick={() => setAbierto(true)}>
        <ArrowLeftRight size={15} /> Cambiar de escuela
      </button>
    )
  }

  return (
    <div className="ficha-cambio">
      <div className="ficha-manual">
        <label>
          Pasar a
          <select autoFocus value={destino} disabled={ocupado} onChange={(e) => setDestino(e.target.value)}>
            <option value="">Elige la escuela</option>
            {opciones.map((o) => (
              <option key={o.slug} value={o.slug}>
                {o.nombre}
              </option>
            ))}
          </select>
        </label>
        <div className="ficha-botones">
          <button
            className="boton-primario"
            disabled={ocupado || !elegida}
            onClick={() =>
              correr(`/api/admin/inscripcion/${inscripcionId}/escuela`, 'PATCH', { escuela: destino }).then(
                (ok) => ok && setAbierto(false),
              )
            }
          >
            <Check size={15} /> {ocupado ? 'Guardando...' : elegida ? `Pasar a ${elegida.nombre}` : 'Pasar'}
          </button>
          <button className="boton-suave" disabled={ocupado} onClick={() => setAbierto(false)}>
            Cancelar
          </button>
        </div>
      </div>
      <p>
        Conserva su estado y su comprobante. Lo que tenía abierto en {actual} se cierra y se abre igual en la
        escuela nueva.
      </p>
      {error && <p className="form-error">{error}</p>}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────

export function ModuloDeFicha({
  usuarioId,
  modulo,
  paraAbrir,
}: {
  usuarioId: string
  modulo: Modulo
  paraAbrir?: ModuloParaAbrir
}) {
  const { ocupado, error, aviso, correr } = useAccion()
  const [modo, setModo] = useState<'nada' | 'rechazo' | 'manual' | 'clases'>('nada')
  const [metodo, setMetodo] = useState('Efectivo')
  const [monto, setMonto] = useState(String(modulo.precio_cop))

  const estado = modulo.estado ?? 'bloqueado'
  const pago = modulo.ultimoPago
  const total = modulo.totalClases ?? 0
  const hechas = modulo.completadas ?? 0

  const [elegidas, setElegidas] = useState<string[]>([])
  const sueltas = modulo.clasesSueltas ?? []
  const abiertas = (paraAbrir?.clases ?? []).filter((c) => sueltas.includes(c.id))
  const cerradas = (paraAbrir?.clases ?? []).filter((c) => !sueltas.includes(c.id))
  const sePuedeAbrir = (estado === 'bloqueado' || estado === 'por_clases') && modo === 'nada'

  /** Al marcar clases, el valor se llena solo con su precio. */
  const elegir = (ids: string[]) => {
    setElegidas(ids)
    setMonto(String(cerradas.filter((c) => ids.includes(c.id)).reduce((s, c) => s + c.precio_cop, 0)))
  }

  const abrirClases = async () => {
    const ok = await correr('/api/admin/clases', 'POST', {
      usuarioId,
      clases: elegidas,
      metodo,
      montoCop: monto ? Number(monto) : 0,
    })
    if (!ok) return
    setModo('nada')
    setElegidas([])
  }

  const cerrarClase = (id: string, numero: number) => {
    const seguro = window.confirm(
      `¿Cerrar la clase ${numero}? La persona dejará de verla. El pago queda en el historial.`,
    )
    if (seguro) void correr('/api/admin/clases', 'DELETE', { usuarioId, claseId: id })
  }

  const decidirPago = (nuevo: 'aprobado' | 'rechazado', nota?: string) =>
    correr(`/api/admin/pago/${pago!.id}`, 'PATCH', { estado: nuevo, nota }).then((ok) => ok && setModo('nada'))

  return (
    <li className={`ficha-modulo es-${estado}`}>
      <div className="ficha-modulo-fila">
        <span className="ficha-modulo-num">{modulo.numero}</span>
        <div className="ficha-modulo-titulo">
          <strong>{modulo.nombre}</strong>
          <small>
            {modulo.publicado ? 'Publicado' : 'Sin publicar'}
            {modulo.accesoDesde &&
              ` · abierto el ${new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short' }).format(new Date(modulo.accesoDesde))}`}
          </small>
        </div>
        <div className="ficha-modulo-avance">
          <span>
            {hechas}/{total} clases
          </span>
          <span className="ficha-avance-barra">
            <span style={{ width: `${total ? Math.round((hechas / total) * 100) : 0}%` }} />
          </span>
        </div>
        <span className={`ficha-estado es-${estado}`}>{ETIQUETA_MODULO[estado]}</span>
      </div>

      {/* Lo que el administrador puede hacer depende de en qué punto va. */}
      <div className="ficha-modulo-acciones">
        {estado === 'pago_en_revision' && pago && modo !== 'rechazo' && (
          <>
            <a className="preview-button" href={`/api/admin/comprobante/${pago.id}`} target="_blank" rel="noreferrer">
              Ver comprobante <ExternalLink size={14} />
            </a>
            <button className="boton-primario" disabled={ocupado} onClick={() => decidirPago('aprobado')}>
              <Check size={15} /> {ocupado ? 'Guardando...' : `Aprobar y abrir módulo ${modulo.numero + 1}`}
            </button>
            <button className="boton-suave" disabled={ocupado} onClick={() => setModo('rechazo')}>
              <X size={15} /> Rechazar
            </button>
          </>
        )}

        {modo === 'rechazo' && (
          <Rechazo
            ocupado={ocupado}
            ejemplo="El valor no coincide con el del módulo."
            onConfirmar={(nota) => decidirPago('rechazado', nota)}
            onCancelar={() => setModo('nada')}
          />
        )}

        {(estado === 'por_pagar' || estado === 'pago_rechazado' || estado === 'en_curso') &&
          modo === 'nada' && (
            <button className="boton-suave" disabled={ocupado} onClick={() => {
                setMonto(String(modulo.precio_cop))
                setModo('manual')
              }}>
              <Banknote size={15} /> Registrar pago recibido
            </button>
          )}

        {modo === 'manual' && (
          <div className="ficha-manual">
            <label>
              Cómo pagó
              <select value={metodo} onChange={(e) => setMetodo(e.target.value)} disabled={ocupado}>
                <option>Efectivo</option>
                <option>Transferencia</option>
                <option>Nequi</option>
                <option>Beca</option>
              </select>
            </label>
            <label>
              Valor
              <input
                inputMode="numeric"
                value={monto}
                disabled={ocupado}
                onChange={(e) => setMonto(e.target.value.replace(/[^\d]/g, ''))}
              />
            </label>
            <div className="ficha-botones">
              <button
                className="boton-primario"
                disabled={ocupado}
                onClick={() =>
                  correr('/api/admin/pago-manual', 'POST', {
                    usuarioId,
                    moduloId: modulo.id,
                    metodo,
                    montoCop: monto ? Number(monto) : 0,
                  }).then((ok) => ok && setModo('nada'))
                }
              >
                <Check size={15} /> {ocupado ? 'Guardando...' : 'Marcar como pagado'}
              </button>
              <button className="boton-suave" disabled={ocupado} onClick={() => setModo('nada')}>
                Cancelar
              </button>
            </div>
          </div>
        )}

        {modo === 'clases' && paraAbrir && (
          <div className="ficha-manual">
            <ChipsDeClases
              modulo={{ ...paraAbrir, clases: cerradas }}
              elegidas={elegidas}
              ocupado={ocupado}
              onCambiar={elegir}
            />
            <label>
              Cómo pagó
              <select value={metodo} onChange={(e) => setMetodo(e.target.value)} disabled={ocupado}>
                <option>Efectivo</option>
                <option>Transferencia</option>
                <option>Nequi</option>
                <option>Beca</option>
              </select>
            </label>
            <label>
              Valor
              <input
                inputMode="numeric"
                value={monto}
                disabled={ocupado}
                onChange={(e) => setMonto(e.target.value.replace(/[^\d]/g, ''))}
              />
            </label>
            <div className="ficha-botones">
              <button className="boton-primario" disabled={ocupado || elegidas.length === 0} onClick={abrirClases}>
                <Check size={15} /> {ocupado ? 'Guardando...' : 'Registrar pago y abrir'}
              </button>
              <button className="boton-suave" disabled={ocupado} onClick={() => setModo('nada')}>
                Cancelar
              </button>
            </div>
          </div>
        )}

        {sePuedeAbrir && cerradas.length > 0 && (
          <button
            className="boton-suave"
            disabled={ocupado}
            onClick={() => {
              elegir([])
              setModo('clases')
            }}
          >
            <LockOpen size={15} /> Abrir solo unas clases
          </button>
        )}

        {sePuedeAbrir && (
          <button
            className="boton-suave"
            disabled={ocupado}
            onClick={() => correr('/api/admin/acceso', 'POST', { usuarioId, moduloId: modulo.id })}
          >
            <LockOpen size={15} /> {ocupado ? 'Abriendo...' : 'Abrir módulo completo'}
          </button>
        )}
      </div>

      {abiertas.length > 0 && (
        <p className="ficha-sueltas">
          Clases pagadas por separado:
          {abiertas.map((c) => (
            <button
              key={c.id}
              type="button"
              disabled={ocupado}
              aria-label={`Cerrar la clase ${c.numero}`}
              title="Cerrar esta clase"
              onClick={() => cerrarClase(c.id, c.numero)}
            >
              Clase {c.numero} <X size={12} />
            </button>
          ))}
        </p>
      )}

      {estado === 'pago_rechazado' && pago?.nota && <p className="ficha-motivo">Último rechazo: {pago.nota}</p>}
      {aviso && <p className="admin-alerta">{aviso}</p>}
      {error && <p className="form-error">{error}</p>}
    </li>
  )
}
