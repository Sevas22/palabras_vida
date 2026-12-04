import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ChevronLeft } from 'lucide-react'
import { getCohortesAbiertas, getInscripcionesDeUsuario, getModuloPorId } from '@/lib/queries'
import { formatearPesos } from '@/lib/inscripciones'
import { usuarioActual } from '@/lib/sesion'
import CompraForm from '@/components/forma/compra-form'

type Props = { params: Promise<{ id: string }> }

export const metadata = { title: 'Pagar un módulo · FORMA' }
export const dynamic = 'force-dynamic'

export default async function ModuloPage({ params }: Props) {
  const usuario = await usuarioActual()
  if (!usuario) redirect('/forma/entrar')

  const { id } = await params
  const modulo = await getModuloPorId(id)
  if (!modulo || !modulo.publicado) notFound()

  // Los datos para consignar viven en la cohorte, no en el módulo: la cuenta
  // del banco es la misma para toda la escuela.
  const [mias, cohortes] = await Promise.all([
    getInscripcionesDeUsuario(usuario.id),
    getCohortesAbiertas(),
  ])

  const inscrito = mias.some(
    (i) => i.estado === 'aprobada' && i.escuela_slug === modulo.escuela_slug,
  )
  if (!inscrito) redirect('/forma/aula')

  const datosPago = cohortes.find((c) => c.escuela_slug === modulo.escuela_slug)?.datos_pago

  return (
    <main className="forma-acceso">
      <div className="forma-acceso-caja es-ancha">
        <Link className="forma-volver" href="/forma/aula">
          <ChevronLeft size={15} /> Volver a mi aula
        </Link>

        <p className="forma-eyebrow">
          {modulo.escuela_nombre} · Módulo {modulo.numero}
        </p>
        <h1>{modulo.nombre}</h1>

        {modulo.descripcion && <p className="forma-acceso-texto">{modulo.descripcion}</p>}

        <div
          className="forma-precio-caja"
          style={{ '--escuela': modulo.escuela_color } as React.CSSProperties}
        >
          <strong>{formatearPesos(modulo.precio_cop)}</strong>
          <span>Seis clases, una por semana desde que te lo aprueben.</span>
        </div>

        {datosPago && (
          <div className="forma-datos-pago">
            <p className="forma-eyebrow">Dónde consignar</p>
            <pre>{datosPago}</pre>
          </div>
        )}

        <CompraForm moduloId={modulo.id} precio={modulo.precio_cop} />
      </div>
    </main>
  )
}
