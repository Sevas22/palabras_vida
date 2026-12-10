import 'server-only'
import { db } from '@/lib/db'

export type CuponValido = {
  id: string
  codigo: string
  descuentoPct: number
  cohorteId: string
  escuelaId: string
  escuelaNombre: string
}

/**
 * Busca un cupón que todavía sirva: con usos libres, sin vencer y de una
 * promoción que no esté cerrada. No lo gasta; eso pasa al inscribirse.
 */
export async function buscarCupon(texto: string): Promise<CuponValido | null> {
  const limpio = texto.trim().toUpperCase()
  if (!limpio) return null

  const filas = await db()`
    select c.id, c.codigo, c.descuento_pct, c.cohorte_id, co.escuela_id, e.nombre as escuela_nombre
    from codigos_acceso c
    join cohortes co on co.id = c.cohorte_id
    join escuelas e on e.id = co.escuela_id
    where upper(c.codigo) = ${limpio}
      and c.usos < c.usos_maximos
      and (c.expira_en is null or c.expira_en > now())
      and co.estado <> 'cerrada'
    limit 1
  `

  if (filas.length === 0) return null
  const fila = filas[0]

  return {
    id: fila.id as string,
    codigo: fila.codigo as string,
    descuentoPct: Number(fila.descuento_pct),
    cohorteId: fila.cohorte_id as string,
    escuelaId: fila.escuela_id as string,
    escuelaNombre: fila.escuela_nombre as string,
  }
}

/**
 * Gasta un uso del cupón. Devuelve false si otro se llevó el último uso
 * entre que se validó y se canjeó: la condición va en el mismo UPDATE para
 * que dos personas no puedan gastar el mismo último cupo.
 */
export async function gastarCupon(id: string): Promise<boolean> {
  const filas = await db()`
    update codigos_acceso
    set usos = usos + 1
    where id = ${id}::uuid
      and usos < usos_maximos
      and (expira_en is null or expira_en > now())
    returning id
  `
  return filas.length > 0
}

/** Devuelve un uso, cuando la inscripción que lo gastó no llegó a guardarse. */
export async function devolverCupon(id: string) {
  await db()`
    update codigos_acceso set usos = greatest(usos - 1, 0) where id = ${id}::uuid
  `
}
