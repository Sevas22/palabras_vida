import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ChevronLeft } from 'lucide-react'
import { getContenidoDeSeccion, getSeccionPorSlug } from '@/lib/queries'
import { colorSuave } from '@/lib/secciones'
import PlayerProvider from '@/components/site/player-provider'
import SiteHeader from '@/components/site/site-header'
import SiteFooter from '@/components/site/site-footer'
import ListaContenido from '@/components/site/lista-contenido'

/**
 * La página de cada subpágina: /predicaciones, /cartas-sin-filtro, etc.
 *
 * Va en la raíz y no bajo /programas porque estas direcciones se comparten
 * por WhatsApp y se dictan en voz alta; cuanto más corta, mejor. Next.js
 * resuelve antes los segmentos fijos, así que /admin, /recursos y /forma
 * siguen ganando sobre esta ruta.
 */

export const revalidate = 60

type Props = { params: Promise<{ seccion: string }> }

export async function generateMetadata({ params }: Props) {
  const { seccion: slug } = await params
  const seccion = await getSeccionPorSlug(slug)
  if (!seccion) return { title: 'Página no encontrada · Palabras de Vida' }

  return {
    title: `${seccion.nombre} · Palabras de Vida`,
    description: seccion.descripcion || seccion.lema || undefined,
  }
}

export default async function SeccionPage({ params }: Props) {
  const { seccion: slug } = await params
  const seccion = await getSeccionPorSlug(slug)
  if (!seccion) notFound()

  const items = await getContenidoDeSeccion(seccion.id, 48)

  return (
    <PlayerProvider>
      <main
        style={
          {
            '--acento': seccion.color,
            '--acento-suave': colorSuave(seccion.color),
          } as React.CSSProperties
        }
      >
        <SiteHeader />

        <section className="seccion-hero">
          <div className="wrap">
            <Link className="back-link" href="/">
              <ChevronLeft size={15} /> Volver al inicio
            </Link>
            <p className="eyebrow eyebrow-acento">
              <span /> {seccion.lema || 'Palabras de Vida'}
            </p>
            <h1>{seccion.nombre}</h1>
            {seccion.descripcion && <p className="hero-text">{seccion.descripcion}</p>}
          </div>
        </section>

        <section className="wrap seccion-cuerpo">
          <ListaContenido items={items} />
        </section>

        <SiteFooter />
      </main>
    </PlayerProvider>
  )
}
