import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ChevronLeft } from 'lucide-react'
import { getCohortesParaInscribirse, getInscripcionesDeUsuario } from '@/lib/queries'
import { usuarioActual } from '@/lib/sesion'
import InscripcionForm from '@/components/forma/inscripcion-form'
import CodigoForm from '@/components/forma/codigo-form'

export const metadata = { title: 'Mi inscripción · FORMA' }
export const dynamic = 'force-dynamic'

export default async function InscripcionPage() {
  const usuario = await usuarioActual()
  if (!usuario) redirect('/forma/entrar')

  const [cohortes, mias] = await Promise.all([
    getCohortesParaInscribirse(),
    getInscripcionesDeUsuario(usuario.id),
  ])

  // Una solicitud cancelada o rechazada no bloquea: puede volver a intentarlo
  // con un comprobante legible. Una pendiente o aprobada sí.
  const yaSolicitadas = mias
    .filter((i) => i.estado === 'pendiente' || i.estado === 'aprobada')
    .map((i) => i.cohorte_id)

  return (
    <main className="forma-acceso">
      <div className="forma-acceso-caja es-ancha">
        <Link className="forma-volver" href="/forma/aula">
          <ChevronLeft size={15} /> Volver a mi aula
        </Link>

        <h1>Elige tu escuela</h1>
        <p className="forma-acceso-texto">
          Consignas el valor del curso, le tomas una foto al comprobante y lo subes aquí. El
          administrador lo revisa y te abre el contenido.
        </p>

        <InscripcionForm cohortes={cohortes} yaSolicitadas={yaSolicitadas} />

        <hr className="forma-separador" />

        <CodigoForm />
      </div>
    </main>
  )
}
