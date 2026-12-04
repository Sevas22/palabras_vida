/**
 * Las subpáginas del sitio gratuito: Predicaciones, Cartas sin filtro,
 * Pa' toda la vida y Biblia aventuras.
 *
 * Cada una es un programa con su propio nombre y color, pero por dentro
 * llevan el mismo contenido que el resto del sitio (video y audio). Por eso
 * no hay tablas nuevas de contenido: solo una columna `seccion_id` en
 * `content` que dice a qué programa pertenece cada pieza.
 */

export type SeccionRow = {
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

export type Seccion = SeccionRow & {
  href: string
  /** Cuántas piezas publicadas tiene. Solo lo llenan las consultas que lo piden. */
  publicados?: number
}

export function toSeccion(row: Record<string, unknown>): Seccion {
  const base = row as unknown as SeccionRow

  return {
    ...base,
    orden: Number(row.orden ?? 0),
    created_at: toIso(row.created_at)!,
    updated_at: toIso(row.updated_at)!,
    href: `/${base.slug}`,
    publicados: row.publicados == null ? undefined : Number(row.publicados),
  }
}

function toIso(value: unknown): string | null {
  if (value == null) return null
  return value instanceof Date ? value.toISOString() : String(value)
}

/**
 * Aclara el color sobre crema para usarlo de fondo suave.
 *
 * Se calcula en JavaScript en vez de guardar un segundo color en la base
 * porque siempre es el mismo color con transparencia: pedirle dos al pastor
 * sería pedirle que acierte una pareja que ya sabemos deducir.
 */
export function colorSuave(color: string, opacidad = 0.12) {
  const limpio = color.replace('#', '')
  const entero = parseInt(limpio.length === 3 ? limpio.replace(/./g, '$&$&') : limpio, 16)
  if (!Number.isFinite(entero)) return `rgba(184, 155, 94, ${opacidad})`

  const r = (entero >> 16) & 255
  const g = (entero >> 8) & 255
  const b = entero & 255
  return `rgba(${r}, ${g}, ${b}, ${opacidad})`
}
