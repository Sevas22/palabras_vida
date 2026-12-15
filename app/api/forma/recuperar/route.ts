import { after, NextResponse } from 'next/server'
import { correoActivo, enviarCorreoDeClave } from '@/lib/correo'
import { crearEnlacePorCorreo, pedirClave } from '@/lib/enlaces'
import { demasiadosIntentos, ipDe } from '@/lib/freno'
import { emailValido, normalizarEmail } from '@/lib/usuarios'

/**
 * Manda el enlace por correo. Si el envío falla, o la persona lo prefiere,
 * la petición pasa al panel para que la escuela se lo mande por WhatsApp.
 *
 * Responde lo mismo, y en el mismo tiempo, exista o no el correo: por eso el
 * envío ocurre después de contestar. Así no regala quién está inscrito.
 */
export async function POST(request: Request) {
  if (demasiadosIntentos('recuperar', ipDe(request), 10)) {
    return NextResponse.json({ error: 'Demasiados intentos. Espera unos minutos.' }, { status: 429 })
  }

  const cuerpo = await request.json().catch(() => null)
  const email = typeof cuerpo?.email === 'string' ? normalizarEmail(cuerpo.email) : ''
  if (!emailValido(email)) {
    return NextResponse.json({ error: 'Escribe un correo válido.' }, { status: 400 })
  }

  try {
    if (correoActivo() && cuerpo.canal !== 'whatsapp') {
      after(async () => {
        try {
          const enlace = await crearEnlacePorCorreo(email)
          if (enlace) await enviarCorreoDeClave(enlace)
        } catch (error) {
          console.error('[forma/recuperar] no salió el correo:', (error as Error).message)
          await pedirClave(email).catch(() => {})
        }
      })
      return NextResponse.json({ ok: true, canal: 'correo' })
    }

    await pedirClave(email)
    return NextResponse.json({ ok: true, canal: 'whatsapp' })
  } catch (error) {
    console.error('[forma/recuperar] falló:', (error as Error).message)
    return NextResponse.json({ error: 'No se pudo enviar. Inténtalo en un momento.' }, { status: 502 })
  }
}
