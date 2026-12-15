'use client'

import type { ModuloParaAbrir } from '@/lib/catalogo'

/** Lo que el encargado decide abrir al aprobar: un módulo entero o unas clases. */
export type Apertura = { modo: 'modulo' | 'clases'; moduloId: string; clases: string[] }

export function aperturaInicial(modulos: ModuloParaAbrir[]): Apertura {
  return { modo: 'modulo', moduloId: modulos[0]?.id ?? '', clases: [] }
}

/** Lo que se le manda al servidor. Sin módulos cargados, él abre el primero. */
export function cuerpoDeApertura(a: Apertura) {
  if (a.modo === 'clases') return { clases: a.clases }
  return a.moduloId ? { moduloId: a.moduloId } : {}
}

/** Los números de clase, para marcar las que se pagaron. */
export function ChipsDeClases({
  modulo,
  elegidas,
  ocupado,
  onCambiar,
}: {
  modulo: ModuloParaAbrir
  elegidas: string[]
  ocupado: boolean
  onCambiar: (clases: string[]) => void
}) {
  if (modulo.clases.length === 0) {
    return <p className="apertura-nota">Este módulo todavía no tiene clases creadas.</p>
  }
  return (
    <div className="apertura-clases" role="group" aria-label={`Clases del módulo ${modulo.numero}`}>
      {modulo.clases.map((c) => {
        const marcada = elegidas.includes(c.id)
        return (
          <button
            key={c.id}
            type="button"
            aria-pressed={marcada}
            title={c.titulo}
            disabled={ocupado}
            onClick={() => onCambiar(marcada ? elegidas.filter((id) => id !== c.id) : [...elegidas, c.id])}
          >
            Clase {c.numero}
          </button>
        )
      })}
    </div>
  )
}

/** Módulo completo o solo las clases que la persona pagó. */
export default function ElegirApertura({
  modulos,
  valor,
  ocupado,
  onCambiar,
}: {
  modulos: ModuloParaAbrir[]
  valor: Apertura
  ocupado: boolean
  onCambiar: (apertura: Apertura) => void
}) {
  const modulo = modulos.find((m) => m.id === valor.moduloId)
  if (!modulo) return null

  return (
    <div className="apertura">
      <span className="apertura-titulo">Qué pagó</span>
      <div className="apertura-modo">
        <button
          type="button"
          aria-pressed={valor.modo === 'modulo'}
          disabled={ocupado}
          onClick={() => onCambiar({ ...valor, modo: 'modulo', clases: [] })}
        >
          Módulo completo
        </button>
        <button
          type="button"
          aria-pressed={valor.modo === 'clases'}
          disabled={ocupado}
          onClick={() => onCambiar({ ...valor, modo: 'clases' })}
        >
          Solo clases
        </button>
      </div>
      <select
        aria-label="Módulo"
        value={valor.moduloId}
        disabled={ocupado}
        onChange={(e) => onCambiar({ ...valor, moduloId: e.target.value, clases: [] })}
      >
        {modulos.map((m) => (
          <option key={m.id} value={m.id}>
            Módulo {m.numero}
          </option>
        ))}
      </select>
      {valor.modo === 'clases' && (
        <ChipsDeClases
          modulo={modulo}
          elegidas={valor.clases}
          ocupado={ocupado}
          onCambiar={(clases) => onCambiar({ ...valor, clases })}
        />
      )}
    </div>
  )
}

/** Lo que dirá el botón de aprobar, para que se lea antes de tocarlo. */
export function textoAprobar(valor: Apertura, modulos: ModuloParaAbrir[]) {
  const numero = modulos.find((m) => m.id === valor.moduloId)?.numero
  if (numero == null) return 'Aprobar'
  if (valor.modo === 'modulo') return `Aprobar y abrir módulo ${numero}`
  const n = valor.clases.length
  return n === 0 ? 'Elige las clases' : `Aprobar y abrir ${n} ${n === 1 ? 'clase' : 'clases'}`
}

export const faltaElegir = (valor: Apertura) => valor.modo === 'clases' && valor.clases.length === 0
