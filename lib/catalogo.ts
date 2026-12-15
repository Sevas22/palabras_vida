/**
 * El catálogo de FORMA: módulos, clases y materiales.
 *
 * Sin 'server-only': aquí solo hay tipos y funciones puras. La regla de
 * desbloqueo vive aquí porque la necesitan los dos lados — el servidor para
 * decidir si firma la URL de un video, y la pantalla para dibujar el candado
 * correcto. Tenerla escrita dos veces sería tenerla mal una de las dos.
 *
 * Quede claro cuál manda: la pantalla la usa para pintar, pero quien de
 * verdad protege el contenido es el servidor, que la vuelve a correr antes
 * de firmar nada.
 */

import type { EstadoModulo, EstadoPagoModulo } from '@/lib/progreso'

export type TipoMaterial ='video' | 'audio' | 'pdf' | 'imagen' | 'enlace'
export type ProveedorMaterial = 'supabase' | 'externo'

/**
 * - `abierta`   ya puede verla
 * - `proxima`   pagó el módulo pero esa semana todavía no llega
 * - `bloqueada` no ha pagado el módulo
 */
export type EstadoClase = 'abierta' | 'proxima' | 'bloqueada'

export type MaterialRow = {
  id: string
  clase_id: string
  tipo: TipoMaterial
  titulo: string
  descripcion: string
  proveedor: ProveedorMaterial
  ruta: string | null
  url_externa: string | null
  mime_type: string | null
  bytes: number | null
  duracion_segundos: number | null
  orden: number
  created_at: string
}

export type Material = MaterialRow & {
  /** URL firmada o externa. Solo la llena el servidor, y solo si hay acceso. */
  url?: string | null
}

export type ClaseRow = {
  id: string
  modulo_id: string
  numero: number
  titulo: string
  descripcion: string
  precio_cop: number
  publicada: boolean
  semana: number
  abre_en: string | null
  created_at: string
  updated_at: string
}

export type Clase = ClaseRow & {
  estado?: EstadoClase
  /** Cuándo se abre, cuando todavía no está abierta. */
  disponibleEl?: string | null
  materiales?: Material[]
  /** Cuántos materiales tiene, para pintar la ficha sin traérselos. */
  materiales_n?: number
  /** La pagó por separado: se abre ya, sin esperar su semana. */
  suelta?: boolean
  /** La persona ya la marcó como vista. */
  completada?: boolean
}

export type ModuloRow = {
  id: string
  escuela_id: string
  numero: number
  nombre: string
  descripcion: string
  precio_cop: number
  publicado: boolean
  created_at: string
  updated_at: string
}

export type Modulo = ModuloRow & {
  escuela_nombre?: string
  escuela_slug?: string
  escuela_color?: string
  clases?: Clase[]
  /** true si esta persona ya lo tiene abierto. */
  tieneAcceso?: boolean
  /** Desde cuándo lo tiene: es el día cero de las seis semanas. */
  accesoDesde?: string | null
  /** Hay un pago suyo esperando revisión. */
  pagoPendiente?: boolean
  /** Clases del módulo, publicadas o no. Terminarlo es completarlas todas. */
  totalClases?: number
  /** Ids de las clases pagadas por separado. */
  clasesSueltas?: string[]
  /** Cuántas ha marcado como vistas. */
  completadas?: number
  /** El pago más reciente de este módulo. */
  ultimoPago?: { id: string; estado: EstadoPagoModulo; nota: string | null; creado: string } | null
  /** Dónde va con este módulo. Ver lib/progreso.ts. */
  estado?: EstadoModulo
  /** Cuántas personas lo tienen abierto. Solo para el panel. */
  alumnos_n?: number
}

/** Un módulo con sus clases, publicadas o no, para que el panel elija qué abrir. */
export type ModuloParaAbrir = {
  id: string
  numero: number
  escuela_slug: string
  clases: { id: string; numero: number; titulo: string; precio_cop: number }[]
}

function toIso(valor: unknown): string | null {
  if (valor == null) return null
  return valor instanceof Date ? valor.toISOString() : String(valor)
}

export function toMaterial(row: Record<string, unknown>): Material {
  const base = row as unknown as MaterialRow
  return {
    ...base,
    bytes: row.bytes == null ? null : Number(row.bytes),
    duracion_segundos: row.duracion_segundos == null ? null : Number(row.duracion_segundos),
    orden: Number(row.orden ?? 0),
    created_at: toIso(row.created_at)!,
  }
}

export function toClase(row: Record<string, unknown>): Clase {
  const base = row as unknown as ClaseRow
  return {
    ...base,
    numero: Number(row.numero),
    semana: Number(row.semana ?? 1),
    precio_cop: Number(row.precio_cop ?? 0),
    // `abre_en` es un `date` sin hora: se corta por la T para quedarse con
    // el día tal cual, sin que una conversión a hora local lo mueva.
    abre_en: toIso(row.abre_en)?.slice(0, 10) ?? null,
    created_at: toIso(row.created_at)!,
    updated_at: toIso(row.updated_at)!,
    materiales_n: row.materiales_n == null ? undefined : Number(row.materiales_n),
  }
}

export function toModulo(row: Record<string, unknown>): Modulo {
  const base = row as unknown as ModuloRow
  return {
    ...base,
    numero: Number(row.numero),
    precio_cop: Number(row.precio_cop ?? 0),
    created_at: toIso(row.created_at)!,
    updated_at: toIso(row.updated_at)!,
    escuela_nombre: row.escuela_nombre as string | undefined,
    escuela_slug: row.escuela_slug as string | undefined,
    escuela_color: row.escuela_color as string | undefined,
    alumnos_n: row.alumnos_n == null ? undefined : Number(row.alumnos_n),
  }
}

const UNA_SEMANA = 7 * 24 * 60 * 60 * 1000

/**
 * Cuándo se abre una clase para quien obtuvo su módulo en `accesoDesde`.
 *
 * Por defecto cuenta semanas desde que la persona tiene el módulo, no desde
 * una fecha del calendario: quien compra el módulo 3 en marzo y quien lo
 * compra en junio tienen cada uno sus seis semanas. Con una fecha fija, al
 * segundo se le abriría todo de golpe.
 *
 * `abre_en` es la excepción, para cuando un grupo avanza junto y el
 * administrador no quiere que nadie se adelante. Si está puesta, manda.
 */
export function aperturaDeClase(clase: Clase, accesoDesde: string | null | undefined): Date | null {
  if (clase.abre_en) {
    const [a, m, d] = clase.abre_en.split('-').map(Number)
    if (!a || !m || !d) return null
    return new Date(Date.UTC(a, m - 1, d))
  }

  if (!accesoDesde) return null
  return new Date(new Date(accesoDesde).getTime() + (clase.semana - 1) * UNA_SEMANA)
}

export function estadoDeClase(
  clase: Clase,
  accesoDesde: string | null | undefined,
  ahora: Date = new Date(),
): EstadoClase {
  if (!accesoDesde) return 'bloqueada'

  const apertura = aperturaDeClase(clase, accesoDesde)
  if (!apertura) return 'abierta'

  return apertura.getTime() <= ahora.getTime() ? 'abierta' : 'proxima'
}

/** Pone estado y fecha de apertura a cada clase de un módulo. */
export function marcarClases(modulo: Modulo, ahora: Date = new Date()): Modulo {
  const desde = modulo.tieneAcceso ? modulo.accesoDesde : null

  return {
    ...modulo,
    clases: (modulo.clases ?? []).map((clase) => {
      const estado = clase.suelta ? 'abierta' : estadoDeClase(clase, desde, ahora)
      return {
        ...clase,
        estado,
        disponibleEl: estado === 'proxima' ? aperturaDeClase(clase, desde)?.toISOString() : null,
      }
    }),
  }
}

export const ETIQUETA_MATERIAL: Record<TipoMaterial, string> = {
  video: 'Video',
  audio: 'Audio',
  pdf: 'PDF',
  imagen: 'Imagen',
  enlace: 'Enlace',
}

/** "Falta 1 día" / "Se abre el 14 de marzo" */
export function cuandoSeAbre(iso: string | null | undefined) {
  if (!iso) return null

  const dias = Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000)
  if (dias <= 0) return 'Se abre hoy'
  if (dias === 1) return 'Se abre mañana'
  if (dias <= 14) return `Se abre en ${dias} días`

  return `Se abre el ${new Intl.DateTimeFormat('es-CO', {
    day: 'numeric',
    month: 'long',
    timeZone: 'America/Bogota',
  }).format(new Date(iso))}`
}

/**
 * Convierte el enlace de un video externo en uno que se pueda incrustar.
 *
 * Hace falta mientras el proyecto esté en el plan gratuito de Supabase: una
 * clase de 45 minutos pesa más que los 50 MB por archivo que permite, así
 * que el video se sube a YouTube o Vimeo y aquí solo vive el enlace.
 *
 * Devuelve null si no reconoce el sitio; entonces la clase muestra un enlace
 * normal en vez de un reproductor, que es mejor que un marco en blanco.
 */
export function urlIncrustable(url: string | null | undefined): string | null {
  if (!url) return null

  try {
    const direccion = new URL(url)
    const host = direccion.hostname.replace(/^www\./, '')

    if (host === 'youtu.be') {
      const id = direccion.pathname.slice(1)
      return id ? `https://www.youtube.com/embed/${id}` : null
    }

    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      if (direccion.pathname.startsWith('/embed/')) return direccion.toString()
      const id = direccion.searchParams.get('v')
      return id ? `https://www.youtube.com/embed/${id}` : null
    }

    if (host === 'vimeo.com') {
      const id = direccion.pathname.split('/').filter(Boolean)[0]
      return /^\d+$/.test(id ?? '') ? `https://player.vimeo.com/video/${id}` : null
    }

    if (host === 'player.vimeo.com') return direccion.toString()

    return null
  } catch {
    return null
  }
}
