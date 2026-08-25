import { publicMediaUrl } from '@/lib/storage'

/**
 * Zona horaria de la comunidad. Va fija a propósito: el servidor de Vercel
 * corre en UTC, y calcular "el próximo domingo a las 10" con su reloj dejaría
 * los eventos cinco horas corridos.
 */
export const ZONA = 'America/Bogota'

export type Recurrence = 'once' | 'weekly' | 'monthly'
export type EventStatus = 'draft' | 'published'

export type EventRow = {
  id: string
  title: string
  slug: string
  description: string
  event_type: string | null
  location: string | null
  recurrence: Recurrence
  starts_at: string | null
  weekday: number | null
  day_of_month: number | null
  time_of_day: string | null
  registration_url: string | null
  thumbnail_path: string | null
  status: EventStatus
  published_at: string | null
  created_at: string
  updated_at: string
}

export type EventItem = EventRow & {
  posterUrl: string | null
  /** Fecha de la próxima vez que ocurre, ya calculada. */
  next: NextOccurrence | null
}

export type NextOccurrence = {
  /** Para ordenar: milisegundos del inicio del día en que ocurre. */
  sortKey: number
  day: string // "30"
  month: string // "AGO"
  year: string // "2026"
  full: string // "domingo, 30 de agosto de 2026"
  time: string | null // "10:00 AM"
  /** true si es hoy, para poder destacarlo. */
  isToday: boolean
}

const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']

export function nombreDia(weekday: number | null) {
  return weekday == null ? '' : (DIAS[weekday] ?? '')
}

/** Partes de la fecha de hoy tal como se viven en la zona de la comunidad. */
function hoyEnZona(): { y: number; m: number; d: number } {
  // 'en-CA' formatea como YYYY-MM-DD, que es lo más fácil de partir.
  const [y, m, d] = new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
    .format(new Date())
    .split('-')
    .map(Number)
  return { y, m, d }
}

/**
 * Convierte "14:30:00" en "2:30 PM". La hora de un evento recurrente es hora
 * de pared: no se traduce a ningún instante, solo se muestra.
 */
function formatearHora(timeOfDay: string | null): string | null {
  if (!timeOfDay) return null
  const [h, m] = timeOfDay.split(':').map(Number)
  if (!Number.isFinite(h)) return null

  const sufijo = h >= 12 ? 'PM' : 'AM'
  const hora12 = h % 12 === 0 ? 12 : h % 12
  return `${hora12}:${String(m ?? 0).padStart(2, '0')} ${sufijo}`
}

const MESES_CORTOS = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC']

function describir(y: number, m: number, d: number, time: string | null): NextOccurrence {
  // Fecha en UTC puro: solo la usamos para nombrar el día y ordenar, nunca
  // para representar un instante, así que no hay desfase que corregir.
  const utc = new Date(Date.UTC(y, m - 1, d))
  const hoy = hoyEnZona()

  const full = new Intl.DateTimeFormat('es-CO', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(utc)

  return {
    sortKey: utc.getTime(),
    day: String(d).padStart(2, '0'),
    month: MESES_CORTOS[m - 1],
    year: String(y),
    full,
    time,
    isToday: y === hoy.y && m === hoy.m && d === hoy.d,
  }
}

/** Último día del mes, para no proponer un 31 de febrero. */
function ultimoDia(y: number, m: number) {
  return new Date(Date.UTC(y, m, 0)).getUTCDate()
}

/**
 * Cuándo vuelve a ocurrir el evento, contando desde hoy inclusive.
 * Un evento puntual ya pasado devuelve su propia fecha: sigue siendo
 * información válida, y quien lo muestra decide si lo oculta.
 */
export function nextOccurrence(row: EventRow): NextOccurrence | null {
  const hora = formatearHora(row.time_of_day)

  if (row.recurrence === 'once') {
    if (!row.starts_at) return null
    const [y, m, d] = new Intl.DateTimeFormat('en-CA', {
      timeZone: ZONA,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
      .format(new Date(row.starts_at))
      .split('-')
      .map(Number)

    // Se extraen las horas en formato 24 y se pasan por el mismo formateador
    // que los recurrentes: Intl con es-CO devuelve "7:00 P. M.", con puntos y
    // espacios, y quedaba desparejo junto a los demás eventos.
    const [hh, mm] = new Intl.DateTimeFormat('en-GB', {
      timeZone: ZONA,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
      .format(new Date(row.starts_at))
      .split(':')

    return describir(y, m, d, formatearHora(`${hh}:${mm}`))
  }

  const hoy = hoyEnZona()

  if (row.recurrence === 'weekly') {
    if (row.weekday == null) return null
    const hoyUtc = new Date(Date.UTC(hoy.y, hoy.m - 1, hoy.d))
    const faltan = (row.weekday - hoyUtc.getUTCDay() + 7) % 7
    hoyUtc.setUTCDate(hoyUtc.getUTCDate() + faltan)
    return describir(hoyUtc.getUTCFullYear(), hoyUtc.getUTCMonth() + 1, hoyUtc.getUTCDate(), hora)
  }

  if (row.recurrence === 'monthly') {
    if (row.day_of_month == null) return null
    let { y, m } = hoy
    // Si el día de este mes ya pasó, salta al siguiente.
    if (row.day_of_month < hoy.d) {
      m += 1
      if (m > 12) { m = 1; y += 1 }
    }
    const d = Math.min(row.day_of_month, ultimoDia(y, m))
    return describir(y, m, d, hora)
  }

  return null
}

export function toEventItem(row: Record<string, unknown>): EventItem {
  const base = row as unknown as EventRow
  const thumbnailPath = (row.thumbnail_path as string | null) ?? null

  return {
    ...base,
    starts_at: toIso(row.starts_at),
    published_at: toIso(row.published_at),
    created_at: toIso(row.created_at)!,
    updated_at: toIso(row.updated_at)!,
    posterUrl: thumbnailPath ? publicMediaUrl(thumbnailPath) : null,
    next: nextOccurrence(base),
  }
}

function toIso(value: unknown): string | null {
  if (value == null) return null
  return value instanceof Date ? value.toISOString() : String(value)
}

/** Etiqueta corta para el panel: "Cada domingo", "Día 15 de cada mes". */
export function describirRecurrencia(row: Pick<EventRow, 'recurrence' | 'weekday' | 'day_of_month'>) {
  if (row.recurrence === 'weekly') return `Cada ${nombreDia(row.weekday).toLowerCase()}`
  if (row.recurrence === 'monthly') return `Día ${row.day_of_month} de cada mes`
  return 'Fecha única'
}
