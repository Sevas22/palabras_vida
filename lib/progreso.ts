/**
 * En qué punto va una persona con cada módulo.
 *
 * Sin 'server-only': son funciones puras que usan las dos caras — el aula
 * para pintar, el panel para que el administrador vea lo mismo que el
 * alumno, y las rutas de API para decidir si se acepta un pago. Escribir la
 * regla una sola vez es la única forma de que las tres digan lo mismo.
 *
 * El ciclo de un módulo:
 *
 *   bloqueado → en_curso → por_pagar → pago_en_revision → pagado
 *                                ↑            │
 *                                └─ pago_rechazado (vuelve a enviar)
 */

export type EstadoModulo =
  | 'bloqueado'
  | 'en_curso'
  /** No tiene el módulo, pero pagó algunas de sus clases. */
  | 'por_clases'
  | 'por_pagar'
  | 'pago_en_revision'
  | 'pago_rechazado'
  | 'pagado'

export type EstadoPagoModulo = 'pendiente' | 'aprobado' | 'rechazado'

export type EntradaEstado = {
  tieneAcceso: boolean
  /** Clases del módulo, publicadas o no: un módulo a medio cargar no está terminado. */
  totalClases: number
  completadas: number
  /** Clases de este módulo pagadas por separado. */
  clasesSueltas?: number
  /** El pago más reciente de este módulo, si hay. */
  ultimoPago: { estado: EstadoPagoModulo } | null
}

export function estadoDeModulo({
  tieneAcceso,
  totalClases,
  completadas,
  clasesSueltas = 0,
  ultimoPago,
}: EntradaEstado): EstadoModulo {
  // Un pago aprobado manda aunque se haya quitado el acceso: ya está pagado.
  if (ultimoPago?.estado === 'aprobado') return 'pagado'

  const terminado = totalClases > 0 && completadas >= totalClases

  if (!tieneAcceso) {
    if (clasesSueltas === 0) return 'bloqueado'
    // Las pagó todas una por una y las vio: no se le cobra otra vez el módulo.
    return terminado && clasesSueltas >= totalClases ? 'pagado' : 'por_clases'
  }

  if (!terminado) return 'en_curso'

  if (!ultimoPago) return 'por_pagar'
  if (ultimoPago.estado === 'pendiente') return 'pago_en_revision'
  return 'pago_rechazado'
}

/** ¿Puede la persona enviar ahora el comprobante de este módulo? */
export function puedePagar(estado: EstadoModulo) {
  return estado === 'por_pagar' || estado === 'pago_rechazado'
}

export const ETIQUETA_MODULO: Record<EstadoModulo, string> = {
  bloqueado: 'Bloqueado',
  en_curso: 'En curso',
  por_clases: 'Por clases',
  por_pagar: 'Listo para pagar',
  pago_en_revision: 'Comprobando pago',
  pago_rechazado: 'Pago rechazado',
  pagado: 'Completado',
}

/** Porcentaje entero, sin pasarse de 100 ni dividir por cero. */
export function porcentaje(hechas: number, total: number) {
  if (total <= 0) return 0
  return Math.min(100, Math.round((hechas / total) * 100))
}
