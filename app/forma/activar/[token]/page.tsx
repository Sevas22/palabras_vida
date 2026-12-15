import Link from 'next/link'
import { leerEnlace } from '@/lib/enlaces'
import ActivarForm from '@/components/forma/activar-form'

export const metadata = {
  title: 'Crea tu contraseña · FORMA',
  robots: { index: false, follow: false },
  // El enlace es una llave: que no viaje a otros sitios en el Referer.
  referrer: 'no-referrer' as const,
}
export const dynamic = 'force-dynamic'

export default async function ActivarPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const enlace = await leerEnlace(token)

  return (
    <main className="forma-acceso">
      <div className="forma-acceso-caja">
        <img
          className="forma-acceso-logo"
          src="/marca/forma-vertical.svg"
          alt="FORMA · Escuela de Formación Mazurén"
        />

        {enlace ? (
          <>
            <h1>Hola, {enlace.nombre}</h1>
            <p className="forma-acceso-texto">
              {enlace.motivo === 'activacion'
                ? 'Tu cuenta ya está lista. Crea tu contraseña para entrar a tu aula.'
                : 'Crea una contraseña nueva. La anterior dejará de funcionar.'}
              <br />
              Tu correo para entrar es <strong>{enlace.email}</strong>.
            </p>
            <ActivarForm token={token} email={enlace.email} pideConsentimiento={enlace.pideConsentimiento} />
          </>
        ) : (
          <>
            <h1>Este enlace ya no sirve</h1>
            <p className="forma-acceso-texto">
              Ya se usó, venció o se reemplazó por uno más nuevo. Si ya creaste tu contraseña, entra
              con ella. Si no, pide otro enlace.
            </p>
            <Link className="forma-boton forma-boton-claro forma-boton-ancho" href="/forma/recuperar">
              Pedir otro enlace
            </Link>
            <p className="forma-pie-form">
              <Link href="/forma/entrar">Ya tengo contraseña</Link>
            </p>
          </>
        )}
      </div>
    </main>
  )
}
