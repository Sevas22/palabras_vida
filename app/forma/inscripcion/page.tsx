import { NO_INDEXAR } from '@/lib/seo'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ChevronLeft } from 'lucide-react'
import { getCohortesParaInscribirse, getInscripcionesDeUsuario } from '@/lib/queries'
import { usuarioActual } from '@/lib/sesion'
import { escuelasPedidas } from '@/lib/usuarios'
import { leerEscuelas } from '@/lib/forma-contenido'
import InscripcionForm from '@/components/forma/inscripcion-form'

export const metadata = { ...NO_INDEXAR, title: 'Mi inscripción · FORMA' }
export const dynamic = 'force-dynamic'

type Props = { searchParams: Promise<{ escuelas?: string | string[] }> }

export default async function InscripcionPage({ searchParams }: Props) {
  const elegidas: string[] = leerEscuelas((await searchParams).escuelas)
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

        <h1>Elige tus escuelas</h1>
        <p className="forma-acceso-texto">
          Puedes inscribirte a una o a varias de una vez. Consignas el valor, le tomas una foto al
          comprobante y lo subes aquí. El administrador lo revisa y te abre el contenido.
        </p>

        {elegidas.length === 0 && faltan.length > 0 && (
          <p className="forma-acceso-texto">
            En el formulario pediste:{' '}
            <strong>{faltan.map((c) => c.escuela_nombre).join(', ')}</strong>.
            {faltan.length > 1 ? ' Ya están marcadas; quita las que no quieras.' : ' Ya está marcada.'}
          </p>
        )}

        <InscripcionForm
          cohortes={cohortes}
          yaSolicitadas={yaSolicitadas}
          sugeridas={(elegidas.length
            ? cohortes.filter((c) => elegidas.includes(c.escuela_slug ?? ''))
            : faltan
          ).map((c) => c.id)}
        />

      </div>
    </main>
  )
}
