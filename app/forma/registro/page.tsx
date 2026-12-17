import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ChevronLeft } from 'lucide-react'
import { usuarioActual } from '@/lib/sesion'
import { conEscuelas, leerEscuelas } from '@/lib/forma-contenido'
import { seo } from '@/lib/seo'
import RegistroForm from '@/components/forma/registro-form'

export const metadata = seo({
  titulo: 'Inscripciones a la Escuela FORMA · Mazurén',
  descripcion: 'Crea tu cuenta, elige una o varias escuelas y empieza a estudiar en FORMA, la Escuela de Formación Mazurén.',
  ruta: '/forma/registro',
  imagen: 'forma',
})
export const dynamic = 'force-dynamic'

type Props = { searchParams: Promise<{ escuelas?: string | string[] }> }

export default async function RegistroPage({ searchParams }: Props) {
  // Las que eligió en la página de la escuela: llegan marcadas a la inscripción.
  const escuelas = leerEscuelas((await searchParams).escuelas)
  const destino = escuelas.length ? conEscuelas('/forma/inscripcion', escuelas) : '/forma/aula'
  if (await usuarioActual()) redirect(destino)

  return (
    <main className="forma-acceso">
      <div className="forma-acceso-caja">
        <Link className="forma-volver" href="/forma">
          <ChevronLeft size={15} /> Volver a FORMA
        </Link>

        <img
          className="forma-acceso-logo"
          src="/marca/forma-vertical.svg"
          alt="FORMA · Escuela de Formación Mazurén"
        />

        <h1>Crea tu cuenta</h1>
        <p className="forma-acceso-texto">
          Primero la cuenta. Después eliges tu escuela y envías el comprobante de pago.
        </p>

        <RegistroForm destino={destino} entrar={conEscuelas('/forma/entrar', escuelas)} />
      </div>
    </main>
  )
}
