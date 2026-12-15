/**
 * Cohortes, inscripciones y pagos de FORMA.
 *
 * Sin 'server-only': aquí solo hay tipos y funciones puras de formato, que
 * también necesita el navegador para pintar los estados. Las consultas viven
 * en lib/queries.ts, que sí es de servidor.
 */

export type EstadoCohorte = 'borrador' | 'inscripciones' | 'en_curso' | 'cerrada'
export type EstadoInscripcion = 'pendiente' | 'aprobada' | 'rechazada' | 'cancelada'
export type EstadoPago = 'pendiente' | 'aprobado' | 'rechazado'
/** 'regalo': se la abrió el administrador a mano, sin pago y sin código. */
export type ViaInscripcion = 'comprobante' | 'codigo' | 'regalo'

export type CohorteRow = {
  id: string
  escuela_id: string
  nombre: string
  descripcion: string
  fecha_inicio: string | null
  fecha_fin: string | null
  precio_cop: number | null
  cupo: number | null
  datos_pago: string
  estado: EstadoCohorte
  created_at: string
  updated_at: string
}

export type Cohorte = CohorteRow & {
  /** Datos de la escuela, cuando la consulta los trae. */
  escuela_nombre?: string
  escuela_slug?: string
  escuela_color?: string
  /** Inscripciones aprobadas. Solo lo llenan las consultas que lo piden. */
  inscritos?: number
  /** true si todavía caben personas. */
  hayCupo: boolean
  abierta: boolean
}

export type PagoRow = {
  id: string
  inscripcion_id: string
  /** null cuando llegó por fuera de la plataforma (WhatsApp, efectivo). */
  comprobante_path: string | null
  comprobante_mime: string | null
  comprobante_bytes: number | null
  monto_cop: number | null
  metodo: string | null
  referencia: string | null
  concepto: string
  estado: EstadoPago
  revisado_en: string | null
  nota: string | null
  created_at: string
}

export type Pago = PagoRow & {
  /** Enlace temporal al comprobante. Solo lo llena el servidor, y solo al admin. */
  comprobanteUrl?: string | null
}

export type InscripcionRow = {
  id: string
  usuario_id: string
  cohorte_id: string
  estado: EstadoInscripcion
  via: ViaInscripcion
  motivo_rechazo: string | null
  nota_admin: string | null
  revisada_en: string | null
  /** El descuento del cupón con que se inscribió, si usó uno. */
  descuento_pct: number | null
  created_at: string
  updated_at: string
}

export type Inscripcion = InscripcionRow & {
  cohorte_nombre?: string
  escuela_nombre?: string
  escuela_slug?: string
  escuela_color?: string
  /** Datos de quien se inscribe, para la bandeja del administrador. */
  usuario_nombre?: string
  usuario_email?: string
  usuario_telefono?: string | null
  usuario_documento?: string | null
  /** El texto del cupón, para mostrarlo en el panel. */
  cupon?: string | null
  pagos?: Pago[]
}

export type CodigoAccesoRow = {
  id: string
  codigo: string
  cohorte_id: string
  usos_maximos: number
  usos: number
  expira_en: string | null
  nota: string | null
  /** 100 = entra gratis; menos de 100 = descuento sobre la matrícula. */
  descuento_pct: number
  created_at: string
}

export type CodigoAcceso = CodigoAccesoRow & {
  cohorte_nombre?: string
  escuela_nombre?: string
  escuela_color?: string
  /** false si se agotó o caducó: sigue en la tabla pero ya no abre nada. */
  vigente: boolean
}

function toIso(valor: unknown): string | null {
  if (valor == null) return null
  return valor instanceof Date ? valor.toISOString() : String(valor)
}

function numeroONulo(valor: unknown) {
  return valor == null ? null : Number(valor)
}

export function toCohorte(row: Record<string, unknown>): Cohorte {
  const base = row as unknown as CohorteRow
  const inscritos = row.inscritos == null ? undefined : Number(row.inscritos)
  const cupo = numeroONulo(row.cupo)

  return {
    ...base,
    precio_cop: numeroONulo(row.precio_cop),
    cupo,
    // Las fechas son `date`, sin hora: se parten por la T para quedarse con
    // el día tal cual lo escribió el administrador, sin que una conversión
    // a hora local lo mueva al día anterior.
    fecha_inicio: toIso(row.fecha_inicio)?.slice(0, 10) ?? null,
    fecha_fin: toIso(row.fecha_fin)?.slice(0, 10) ?? null,
    created_at: toIso(row.created_at)!,
    updated_at: toIso(row.updated_at)!,
    escuela_nombre: row.escuela_nombre as string | undefined,
    escuela_slug: row.escuela_slug as string | undefined,
    escuela_color: row.escuela_color as string | undefined,
    inscritos,
    hayCupo: cupo == null || inscritos == null || inscritos < cupo,
    abierta: base.estado === 'inscripciones',
  }
}

export function toPago(row: Record<string, unknown>): Pago {
  const base = row as unknown as PagoRow

  return {
    ...base,
    comprobante_bytes: numeroONulo(row.comprobante_bytes),
    monto_cop: numeroONulo(row.monto_cop),
    revisado_en: toIso(row.revisado_en),
    created_at: toIso(row.created_at)!,
  }
}

export function toInscripcion(row: Record<string, unknown>): Inscripcion {
  const base = row as unknown as InscripcionRow

  return {
    ...base,
    revisada_en: toIso(row.revisada_en),
    descuento_pct: row.descuento_pct == null ? null : Number(row.descuento_pct),
    cupon: (row.cupon as string | null) ?? null,
    created_at: toIso(row.created_at)!,
    updated_at: toIso(row.updated_at)!,
    cohorte_nombre: row.cohorte_nombre as string | undefined,
    escuela_nombre: row.escuela_nombre as string | undefined,
    escuela_slug: row.escuela_slug as string | undefined,
    escuela_color: row.escuela_color as string | undefined,
    usuario_nombre: row.usuario_nombre as string | undefined,
    usuario_email: row.usuario_email as string | undefined,
    usuario_telefono: (row.usuario_telefono as string | null) ?? undefined,
    usuario_documento: (row.usuario_documento as string | null) ?? undefined,
  }
}

export function toCodigoAcceso(row: Record<string, unknown>): CodigoAcceso {
  const base = row as unknown as CodigoAccesoRow
  const expira = toIso(row.expira_en)
  const usos = Number(row.usos)
  const maximos = Number(row.usos_maximos)

  return {
    ...base,
    usos,
    usos_maximos: maximos,
    descuento_pct: Number(row.descuento_pct ?? 100),
    expira_en: expira,
    created_at: toIso(row.created_at)!,
    cohorte_nombre: row.cohorte_nombre as string | undefined,
    escuela_nombre: row.escuela_nombre as string | undefined,
    escuela_color: row.escuela_color as string | undefined,
    vigente: usos < maximos && (expira == null || new Date(expira) > new Date()),
  }
}

/**
 * Lo que cuesta la matrícula con un cupón. Se redondea a pesos enteros: nadie
 * consigna $ 24.000,5.
 */
export function conDescuento(precio: number | null | undefined, pct: number | null | undefined) {
  if (precio == null) return null
  if (!pct) return precio
  return Math.max(0, Math.round((precio * (100 - pct)) / 100))
}

/** 350000 → "$ 350.000" */
export function formatearPesos(monto: number | null | undefined) {
  if (monto == null) return null
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(monto)
}

export const ETIQUETA_INSCRIPCION: Record<EstadoInscripcion, string> = {
  pendiente: 'En revisión',
  aprobada: 'Aprobada',
  rechazada: 'Rechazada',
  cancelada: 'Cancelada',
}

export const ETIQUETA_COHORTE: Record<EstadoCohorte, string> = {
  borrador: 'Borrador',
  inscripciones: 'Inscripciones abiertas',
  en_curso: 'En curso',
  cerrada: 'Cerrada',
}

/** "2026-03-01" → "1 de marzo de 2026", sin que la zona horaria lo mueva. */
export function formatearFechaSuelta(fecha: string | null | undefined) {
  if (!fecha) return null
  const [a, m, d] = fecha.split('-').map(Number)
  if (!a || !m || !d) return null

  return new Intl.DateTimeFormat('es-CO', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(a, m - 1, d)))
}
