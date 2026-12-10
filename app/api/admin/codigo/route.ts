import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { guardiaAdmin } from '@/lib/guardia'
import { UUID } from '@/lib/admin-storage'

/**
 * Alfabeto sin caracteres que se confunden al dictar por teléfono o al
 * leerlos de una captura: fuera I, L, O, 0 y 1.
 */
const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const LIMITE = Math.floor(256 / ALFABETO.length) * ALFABETO.length

function generarCodigo() {
  const bytes = new Uint8Array(16)
  const letras: string[] = []

  // Se rechazan los bytes del tramo que sobra en vez de usar el resto de la
  // división: con módulo, las primeras letras del alfabeto saldrían más a
  // menudo que las últimas.
  while (letras.length < 8) {
    crypto.getRandomValues(bytes)
    for (const byte of bytes) {
      if (byte >= LIMITE) continue
      letras.push(ALFABETO[byte % ALFABETO.length])
      if (letras.length === 8) break
    }
  }

  return `${letras.slice(0, 4).join('')}-${letras.slice(4).join('')}`
}

function esDuplicado(error: unknown) {
  const { code, message } = error as { code?: string; message?: string }
  return code === '23505' || /duplicate key|unique constraint/i.test(message ?? '')
}

/**
 * Crear un cupón.
 *
 * Lleva un porcentaje de descuento sobre la matrícula (100 = entra gratis) y
 * un número de usos: se comparte con cuantos se quiera y se cierra solo al
 * gastarse. El texto se puede elegir (NAVIDAD20) o dejar que se genere.
 */
export async function POST(request: Request) {
  if (!(await guardiaAdmin()).permitido) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 })
  }

  let body: {
    cohorteId?: string
    usosMaximos?: number
    dias?: number
    nota?: string
    descuentoPct?: number
    codigo?: string
  }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Petición inválida.' }, { status: 400 })
  }

  const { cohorteId } = body
  if (!cohorteId || !UUID.test(cohorteId)) {
    return NextResponse.json({ error: 'Elige la promoción del código.' }, { status: 400 })
  }

  const usos = Number.isInteger(body.usosMaximos) ? body.usosMaximos! : 1
  if (usos < 1 || usos > 1000) {
    return NextResponse.json({ error: 'Los usos van de 1 a 1000.' }, { status: 400 })
  }

  const descuento = Number.isInteger(body.descuentoPct) ? body.descuentoPct! : 100
  if (descuento < 1 || descuento > 100) {
    return NextResponse.json({ error: 'El descuento va de 1 % a 100 %.' }, { status: 400 })
  }

  // Un texto elegido a mano: letras, números y guiones, para que se pueda
  // dictar y escribir en el celular sin equivocarse.
  const elegido = body.codigo?.trim().toUpperCase() || ''
  if (elegido && !/^[A-Z0-9-]{4,24}$/.test(elegido)) {
    return NextResponse.json(
      { error: 'El código lleva de 4 a 24 letras, números o guiones, sin espacios.' },
      { status: 400 },
    )
  }

  const dias = Number.isInteger(body.dias) ? body.dias! : 30
  if (dias < 1 || dias > 365) {
    return NextResponse.json({ error: 'La vigencia va de 1 a 365 días.' }, { status: 400 })
  }

  // Tres intentos por si el azar repite un código ya existente. Con 31^8
  // combinaciones no debería pasar nunca, pero el unique de la tabla manda.
  for (let intento = 0; intento < (elegido ? 1 : 3); intento++) {
    const codigo = elegido || generarCodigo()

    try {
      const filas = await db()`
        insert into codigos_acceso (codigo, cohorte_id, usos_maximos, expira_en, nota, descuento_pct)
        values (
          ${codigo},
          ${cohorteId}::uuid,
          ${usos}::smallint,
          now() + ${`${dias} days`}::interval,
          ${body.nota?.trim() || null},
          ${descuento}::smallint
        )
        returning id, codigo, usos_maximos, expira_en
      `

      return NextResponse.json({ ok: true, codigo: filas[0] }, { status: 201 })
    } catch (error) {
      if (esDuplicado(error)) {
        if (elegido) {
          return NextResponse.json({ error: `Ya existe un cupón ${elegido}. Elige otro texto.` }, { status: 409 })
        }
        continue
      }

      // Una cohorte que no existe choca contra la clave ajena, no contra el
      // unique: merece su propio mensaje.
      const mensaje = (error as Error).message
      if (/foreign key/i.test(mensaje)) {
        return NextResponse.json({ error: 'Esa promoción ya no existe.' }, { status: 404 })
      }

      console.error('[admin/codigo] falló:', mensaje)
      return NextResponse.json({ error: 'No se pudo crear el código.' }, { status: 502 })
    }
  }

  return NextResponse.json({ error: 'No se pudo crear el código. Inténtalo otra vez.' }, { status: 500 })
}

/** Retirar un código que ya no debe funcionar. */
export async function DELETE(request: Request) {
  if (!(await guardiaAdmin()).permitido) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 })
  }

  let id: unknown
  try {
    id = (await request.json())?.id
  } catch {
    return NextResponse.json({ error: 'Petición inválida.' }, { status: 400 })
  }

  if (typeof id !== 'string' || !UUID.test(id)) {
    return NextResponse.json({ error: 'Identificador inválido.' }, { status: 400 })
  }

  try {
    // Se borra el código, no las inscripciones que ya entraron con él: esas
    // son cupos reales que alguien está usando.
    await db()`delete from codigos_acceso where id = ${id}::uuid`
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('[admin/codigo] no se pudo borrar:', (error as Error).message)
    return NextResponse.json({ error: 'No se pudo borrar el código.' }, { status: 502 })
  }
}
