/**
 * Las cuatro escuelas de FORMA — Escuela de Formación Mazurén.
 *
 * A diferencia de las secciones del sitio gratuito, estas son el catálogo de
 * un servicio pago: para entrar hace falta inscribirse, pagar y que el
 * administrador apruebe.
 *
 * Los colores vienen del kit de marca (public/marca/LEEME-marca-forma.md) y
 * son parte de la identidad: cada escuela se reconoce por el suyo.
 */

export type EscuelaRow = {
  id: string
  slug: string
  nombre: string
  lema: string
  descripcion: string
  color: string
  orden: number
  activa: boolean
  created_at: string
  updated_at: string
}

export type Escuela = EscuelaRow & {
  href: string
}

export function toEscuela(row: Record<string, unknown>): Escuela {
  const base = row as unknown as EscuelaRow

  return {
    ...base,
    orden: Number(row.orden ?? 0),
    created_at: toIso(row.created_at)!,
    updated_at: toIso(row.updated_at)!,
    href: `/forma/${base.slug}`,
  }
}

function toIso(value: unknown): string | null {
  if (value == null) return null
  return value instanceof Date ? value.toISOString() : String(value)
}

/** Paleta de FORMA, tal como la fija el kit de marca. */
export const MARCA_FORMA = {
  negro: '#161616',
  crema: '#F4F0E7',
  aguamarina: '#25A7AA',
  naranja: '#E8622C',
} as const
