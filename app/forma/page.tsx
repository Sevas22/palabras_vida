import Link from 'next/link'
import { usuarioActual } from '@/lib/sesion'
import FormaHeader from '@/components/forma/forma-header'
import Landing from '@/components/forma/landing'
import { ESCUELAS, PREGUNTAS, leerEscuelas } from '@/lib/forma-contenido'
import DatosEstructurados from '@/components/datos-estructurados'
import { datosDeForma, migas, seo } from '@/lib/seo'
import './landing.css'

export const metadata = seo({
  titulo: 'FORMA, escuela virtual de líderes y predicadores · Mazurén',
  descripcion:
    'Escuela bíblica virtual para líderes, predicadores, líderes de célula y equipos de alcance. Seis módulos y una clase por semana. Inscríbete.',
  ruta: '/forma',
  imagen: 'forma',
  alt: 'FORMA, Escuela de Formación Mazurén',
})

export const dynamic = 'force-dynamic'

type Props = { searchParams: Promise<{ escuela?: string | string[] }> }

export default async function FormaPage({ searchParams }: Props) {
  const usuario = await usuarioActual()
  // Desde el inicio se llega con una escuela ya escogida: la página abre en ella.
  const [inicial] = leerEscuelas((await searchParams).escuela)

  return (
    <>
      <DatosEstructurados datos={[...datosDeForma(ESCUELAS, PREGUNTAS), migas('Escuela FORMA', '/forma')]} />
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
