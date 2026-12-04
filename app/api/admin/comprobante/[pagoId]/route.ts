import { NextResponse } from 'next/server'
import { guardiaAdmin } from '@/lib/guardia'
import { getRutaComprobante } from '@/lib/queries'
import { urlFirmada, UUID } from '@/lib/admin-storage'

type Context = { params: Promise<{ pagoId: string }> }

/**
 * Abrir el comprobante de un pago.
 *
 * Firma el enlace en el momento y redirige. Así el enlace temporal nunca
 * queda escrito en el HTML de la bandeja: si el administrador comparte la
 * URL de esta ruta, quien la reciba se topa con el 401, no con el documento.
 *
 * Diez minutos es de sobra para mirar una imagen y poco para que sirva de
 * nada si se filtra.
 */
export async function GET(_request: Request, { params }: Context) {
  if (!(await guardiaAdmin()).permitido) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 })
  }

  const { pagoId } = await params
  if (!UUID.test(pagoId)) {
    return NextResponse.json({ error: 'Identificador inválido.' }, { status: 400 })
  }

  const ruta = await getRutaComprobante(pagoId)
  if (!ruta) {
    return NextResponse.json({ error: 'Ese comprobante no existe.' }, { status: 404 })
  }

  const firmada = await urlFirmada(ruta, 600)
  if (!firmada) {
    return NextResponse.json(
      { error: 'No se pudo abrir el comprobante. Revisa el almacenamiento.' },
      { status: 502 },
    )
  }

  // 302 y sin caché: el destino caduca, así que guardarlo dejaría al admin
  // con un enlace muerto al volver a pulsar.
  return NextResponse.redirect(firmada, {
    status: 302,
    headers: { 'Cache-Control': 'no-store' },
  })
}
