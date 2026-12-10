import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { demasiadosIntentos, ipDe } from '@/lib/freno'
import { usuarioActual } from '@/lib/sesion'
import { otorgarModulo, primerModuloDe } from '@/lib/acceso'

/**
 * Entrar con un código en vez de comprobante.
 *
 * Es la vía para las excepciones: alguien becado, un pastor invitado, el que
 * pagó en efectivo el domingo. La inscripción nace ya aprobada; el código ES
 * la aprobación.
 */
function esDuplicado(error: unknown) {
  const { code, message } = error as { code?: string; message?: string }
  return code === '23505' || /duplicate key|unique constraint/i.test(message ?? '')
}

export async function POST(request: Request) {
  const usuario = await usuarioActual()
  if (!usuario) {
    return NextResponse.json({ error: 'Necesitas iniciar sesión.' }, { status: 401 })
  }

  // Un código corto se puede adivinar probando. Esto lo hace inviable.
  if (demasiadosIntentos('codigo', ipDe(request), 10, 15 * 60 * 1000)) {
    return NextResponse.json(
      { error: 'Demasiados intentos. Espera unos minutos.' },
      { status: 429 },
    )
  }

  let codigo: unknown
  try {
    codigo = (await request.json())?.codigo
  } catch {
    return NextResponse.json({ error: 'Petición inválida.' }, { status: 400 })
  }

  if (typeof codigo !== 'string' || !codigo.trim()) {
    return NextResponse.json({ error: 'Escribe el código.' }, { status: 400 })
  }

  const limpio = codigo.trim().toUpperCase()

  // Un solo mensaje para "no existe", "ya se usó" y "caducó": decir cuál de
  // los tres es le serviría de pista a quien está probando códigos.
  const noSirve = NextResponse.json(
    { error: 'Ese código no es válido o ya se usó.' },
    { status: 404 },
  )

  try {
    const sql = db()

    // Primero se mira el código sin tocarlo. Gastarlo para descubrir después
    // que la persona ya tenía el cupo dejaría un uso quemado a cambio de
    // nada, y son códigos que el administrador reparte de a uno.
    const codigos = await sql`
      select c.id, c.cohorte_id, c.descuento_pct, co.escuela_id
      from codigos_acceso c
      join cohortes co on co.id = c.cohorte_id
      where upper(c.codigo) = ${limpio}
        and c.usos < c.usos_maximos
        and (c.expira_en is null or c.expira_en > now())
        and co.estado <> 'cerrada'
      limit 1
    `

    if (codigos.length === 0) return noSirve

    // Un cupón con descuento parcial no deja entrar gratis: se usa al subir
    // el comprobante de la matrícula, que ya sale con el descuento aplicado.
    if (Number(codigos[0].descuento_pct) < 100) {
      return NextResponse.json(
        {
          error: `Ese cupón te da ${codigos[0].descuento_pct}% de descuento en la matrícula. Úsalo al subir tu comprobante.`,
        },
        { status: 409 },
      )
    }

    const cohorteId = codigos[0].cohorte_id as string

    const previas = await sql`
      select estado from inscripciones
      where usuario_id = ${usuario.id}::uuid and cohorte_id = ${cohorteId}::uuid
      limit 1
    `

    if (previas.length > 0 && previas[0].estado === 'aprobada') {
      return NextResponse.json(
        { error: 'Ya tienes el cupo en esa escuela. Mírala en tu aula.' },
        { status: 409 },
      )
    }

    // Ahora sí, en una sola sentencia: el contador solo avanza si la
    // inscripción queda escrita. El código vale por encima de una solicitud
    // pendiente —es el administrador diciendo que esa persona entra—, así
    // que la pisa en vez de chocar contra ella.
    const filas = await sql`
      with consumido as (
        update codigos_acceso
        set usos = usos + 1
        where id = ${codigos[0].id}::uuid
          and usos < usos_maximos
        returning cohorte_id
      )
      insert into inscripciones (usuario_id, cohorte_id, estado, via, revisada_en, codigo_id, descuento_pct)
      select ${usuario.id}::uuid, consumido.cohorte_id, 'aprobada', 'codigo', now(), ${codigos[0].id}::uuid, 100
      from consumido
      on conflict (usuario_id, cohorte_id) do update
        set estado = 'aprobada',
            via = 'codigo',
            codigo_id = excluded.codigo_id,
            descuento_pct = 100,
            motivo_rechazo = null,
            revisada_en = now(),
            updated_at = now()
      returning id
    `

    // Cero filas aquí solo pasa si alguien gastó el último uso entre las dos
    // consultas de arriba.
    if (filas.length === 0) return noSirve

    // El código no trae pago, así que el primer módulo se abre aquí mismo.
    // Si no se hiciera, la persona entraría a un aula vacía y tendría que
    // pagar el módulo 1 aparte, que es justo lo que el código evita.
    const moduloUno = await primerModuloDe(codigos[0].escuela_id as string)
    if (moduloUno) {
      await otorgarModulo(usuario.id, moduloUno, { via: 'codigo', nota: `Código ${limpio}` })
    }

    return NextResponse.json({ ok: true, inscripcionId: filas[0].id }, { status: 201 })
  } catch (error) {
    if (esDuplicado(error)) {
      return NextResponse.json(
        { error: 'Ya tienes una solicitud para esa escuela. Mírala en tu aula.' },
        { status: 409 },
      )
    }

    console.error('[forma/codigo] falló:', (error as Error).message)
    return NextResponse.json({ error: 'No se pudo canjear el código.' }, { status: 502 })
  }
}
