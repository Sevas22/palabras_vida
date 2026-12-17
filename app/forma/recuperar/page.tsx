import { NO_INDEXAR } from '@/lib/seo'
import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'
import { correoActivo } from '@/lib/correo'
import RecuperarForm from '@/components/forma/recuperar-form'

export const metadata = { ...NO_INDEXAR, title: 'Recuperar contraseña · FORMA' }
// Depende de si el correo está configurado en el servidor.
export const dynamic = 'force-dynamic'

export default function RecuperarPage() {
  return (
    <main className="forma-acceso">
      <div className="forma-acceso-caja">
        <Link className="forma-volver" href="/forma/entrar">
          <ChevronLeft size={15} /> Volver a entrar
        </Link>
        <img
          className="forma-acceso-logo"
          src="/marca/forma-vertical.svg"
          alt="FORMA · Escuela de Formación Mazurén"
        />
        <h1>Recupera tu contraseña</h1>
        <RecuperarForm porCorreo={correoActivo()} />
      </div>
    </main>
  )
}
