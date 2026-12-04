import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ChevronLeft } from 'lucide-react'
import { usuarioActual } from '@/lib/sesion'
import RegistroForm from '@/components/forma/registro-form'

export const metadata = { title: 'Inscribirme · FORMA' }
export const dynamic = 'force-dynamic'

export default async function RegistroPage() {
  if (await usuarioActual()) redirect('/forma/aula')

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

        <RegistroForm />
      </div>
    </main>
  )
}
