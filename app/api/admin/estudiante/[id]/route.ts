import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { guardiaAdmin } from '@/lib/guardia'
import { UUID } from '@/lib/admin-storage'
import { emailValido, esEmailDuplicado, normalizarEmail } from '@/lib/usuarios'

type Context = { params: Promise<{ id: string }> }

/**
 * Corregir los datos de un estudiante: nombre, contacto y lo que puso en el
 * formulario. Solo estudiantes: las cuentas del equipo no se tocan desde aquí,
 * porque cambiarles el correo sería una forma de quedarse con ellas.
 */
export async function PATCH(request: Request, { params }: Context) {
  if (!(await guardiaAdmin()).permitido) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 })
  }

  const { id } = await params
  const cuerpo = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!UUID.test(id) || !cuerpo || typeof cuerpo !== 'object') {
    return NextResponse.json({ error: 'Petición inválida.' }, { status: 400 })
  }

  const texto = (campo: string, largo: number) => {
    const valor = cuerpo[campo]
    return typeof valor === 'string' ? valor.trim().replace(/\s+/g, ' ').slice(0, largo) : ''
  }

  const nombre = texto('nombre', 80)
  const apellido = texto('apellido', 80)
  const email = normalizarEmail(texto('email', 200))
  const telefono = texto('telefono', 40)
  const documento = texto('documento', 40)

  if (!nombre) return NextResponse.json({ error: 'Escribe el nombre.' }, { status: 400 })
  if (!emailValido(email)) return NextResponse.json({ error: 'Escribe un correo válido.' }, { status: 400 })
  if (telefono && telefono.replace(/\D/g, '').length < 7) {
    return NextResponse.json({ error: 'Ese celular está incompleto.' }, { status: 400 })
  }

  const respuestas = JSON.stringify({
    congregacion: texto('congregacion', 200) || null,
    autorizacion: texto('autorizacion', 200) || null,
    pais: texto('pais', 80),
  })

  try {
    const sql = db()
    // Si cambia el correo, se anulan los enlaces de recuperación que se
    // mandaron al anterior: podría ser el buzón de otra persona.
    const filas = await sql`
      with antes as (
        select id, email from usuarios where id = ${id}::uuid and rol = 'estudiante'
      ),
      cambio as (
        update usuarios u
        set nombre = ${nombre}, apellido = ${apellido}, email = ${email},
            telefono = ${telefono || null}, documento = ${documento || null},
            formulario = case
              when u.formulario is null then null
              else (u.formulario::jsonb || ${respuestas}::jsonb)
            end,
            updated_at = now()
        from antes where u.id = antes.id
        returning u.id
      ),
      anulados as (
        delete from enlaces_acceso
        where usuario_id in (select id from antes where email <> ${email})
          and canal = 'correo' and usado_en is null
      )
      select antes.email <> ${email} as cambio_correo from antes join cambio on cambio.id = antes.id
    `
    if (filas.length === 0) {
      return NextResponse.json({ error: 'Ese estudiante no existe.' }, { status: 404 })
    }
    return NextResponse.json({
      ok: true,
      aviso: filas[0].cambio_correo ? `Desde ahora entra con ${email}. Su contraseña sigue siendo la misma.` : null,
    })
  } catch (error) {
    if (esEmailDuplicado(error)) {
      return NextResponse.json({ error: 'Otra cuenta ya usa ese correo.' }, { status: 409 })
    }
    console.error('[admin/estudiante] no se pudo guardar:', (error as Error).message)
    return NextResponse.json({ error: 'No se pudieron guardar los datos.' }, { status: 502 })
  }
}
