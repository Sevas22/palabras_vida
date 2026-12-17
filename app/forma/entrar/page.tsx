import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ChevronLeft } from 'lucide-react'
import { usuarioActual } from '@/lib/sesion'
import { conEscuelas, leerEscuelas } from '@/lib/forma-contenido'
import { seo } from '@/lib/seo'
import EntrarForm from '@/components/forma/entrar-form'

export const metadata = seo({
  titulo: 'Entrar a mi aula · Escuela FORMA',
  descripcion: 'Entra a tu aula de FORMA, la Escuela de Formación Mazurén, con tu correo y tu contraseña.',
  ruta: '/forma/entrar',
  imagen: 'forma',
})
export const dynamic = 'force-dynamic'

type Props = { searchParams: Promise<{ escuelas?: string | string[] }> }

export default async function EntrarPage({ searchParams }: Props) {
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

        <h1>Entra a tu aula</h1>
        <p className="forma-acceso-texto">
          Con el correo y la contraseña que registraste.
        </p>

        <EntrarForm destino={destino} registro={conEscuelas('/forma/registro', escuelas)} />
      </div>
    </main>
  )
}
