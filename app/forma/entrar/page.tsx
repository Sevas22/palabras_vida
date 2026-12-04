import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ChevronLeft } from 'lucide-react'
import { usuarioActual } from '@/lib/sesion'
import EntrarForm from '@/components/forma/entrar-form'

export const metadata = { title: 'Entrar · FORMA' }
export const dynamic = 'force-dynamic'

export default async function EntrarPage() {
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

        <h1>Entra a tu aula</h1>
        <p className="forma-acceso-texto">
          Con el correo y la contraseña que registraste.
        </p>

        <EntrarForm />
      </div>
    </main>
  )
}
