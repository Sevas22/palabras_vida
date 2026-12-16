import Link from 'next/link'
import { usuarioActual } from '@/lib/sesion'
import FormaHeader from '@/components/forma/forma-header'
import Landing from '@/components/forma/landing'
import { leerEscuelas } from '@/lib/forma-contenido'
import './landing.css'

export const dynamic = 'force-dynamic'

type Props = { searchParams: Promise<{ escuela?: string | string[] }> }

export default async function FormaPage({ searchParams }: Props) {
  const usuario = await usuarioActual()
  // Desde el inicio se llega con una escuela ya escogida: la página abre en ella.
  const [inicial] = leerEscuelas((await searchParams).escuela)

  return (
    <>
      <FormaHeader usuario={usuario} />
      <main>
        <Landing conSesion={Boolean(usuario)} inicial={inicial} />
      </main>

      <footer className="forma-pie">
        <div className="forma-wrap forma-pie-caja">
          <img src="/marca/forma-horizontal.svg" alt="FORMA" />
          <p>
            Hasta que Cristo sea formado
            <br />
            <span>IPUC Mazurén</span>
          </p>
          <Link href="/">Volver a Palabras de Vida</Link>
        </div>
      </footer>
    </>
  )
}
