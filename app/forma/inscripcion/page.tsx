import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ChevronLeft } from 'lucide-react'
import { getCohortesParaInscribirse, getInscripcionesDeUsuario } from '@/lib/queries'
import { usuarioActual } from '@/lib/sesion'
import { escuelasPedidas } from '@/lib/usuarios'
import InscripcionForm from '@/components/forma/inscripcion-form'

export const metadata = { title: 'Mi inscripción · FORMA' }
export const dynamic = 'force-dynamic'

export default async function InscripcionPage() {
  const usuario = await usuarioActual()
  if (!usuario) redirect('/forma/entrar')

  const [cohortes, mias, pedidas] = await Promise.all([
    getCohortesParaInscribirse(),
    getInscripcionesDeUsuario(usuario.id),
    escuelasPedidas(usuario.id),
  ])

  // Una solicitud cancelada o rechazada no bloquea: puede volver a intentarlo
  // con un comprobante legible. Una pendiente o aprobada sí.
  const yaSolicitadas = mias
    .filter((i) => i.estado === 'pendiente' || i.estado === 'aprobada')
    .map((i) => i.cohorte_id)

  const faltan = cohortes.filter((c) => pedidas.includes(c.escuela_slug ?? '') && !yaSolicitadas.includes(c.id))

  return (
    <main className="forma-acceso">
      <div className="forma-acceso-caja es-ancha">
        <Link className="forma-volver" href="/forma/aula">
          <ChevronLeft size={15} /> Volver a mi aula
        </Link>

        <h1>Elige tu escuela</h1>
        <p className="forma-acceso-texto">
          Consignas el valor del curso, le tomas una foto al comprobante y lo subes aquí. El
          administrador lo revisa y te abre el contenido. ¿Tienes un cupón? Escríbelo y verás el
          precio con descuento.
        </p>

        {faltan.length > 0 && (
          <p className="forma-acceso-texto">
            En el formulario pediste:{' '}
            <strong>{faltan.map((c) => c.escuela_nombre).join(', ')}</strong>.
            {faltan.length > 1 && ' Cada escuela se matricula por separado.'}
          </p>
        )}

        <InscripcionForm
          cohortes={cohortes}
          yaSolicitadas={yaSolicitadas}
          sugerida={faltan.length === 1 ? faltan[0].id : undefined}
        />

      </div>
    </main>
  )
}
