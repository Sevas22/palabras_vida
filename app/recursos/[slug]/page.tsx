import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ChevronLeft } from 'lucide-react'
import { getResourceBySlug } from '@/lib/queries'
import { formatDate } from '@/lib/format'
import SiteHeader from '@/components/site/site-header'
import SiteFooter from '@/components/site/site-footer'
import DatosEstructurados from '@/components/datos-estructurados'
import { migas, seo } from '@/lib/seo'
import { SITIO } from '@/lib/sitio'

export const revalidate = 60

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props) {
  const { slug } = await params
  const recurso = await getResourceBySlug(slug)
  if (!recurso) return { title: 'Recurso no encontrado · Palabras de Vida' }

  return seo({
    titulo: `${recurso.title} · Palabras de Vida`,
    descripcion: recurso.description || `${recurso.title}: una lectura de Palabras de Vida.`,
    ruta: `/recursos/${recurso.slug}`,
    imagen: 'recursos',
    tipo: 'article',
  })
}

export default async function RecursoPage({ params }: Props) {
  const { slug } = await params
  const recurso = await getResourceBySlug(slug)

  // Solo las lecturas tienen página propia; el resto se descarga o abre fuera.
  if (!recurso || recurso.kind !== 'texto') notFound()

  // El texto se escribe en el panel como párrafos separados por línea en
  // blanco. Se renderiza así en lugar de interpretar HTML, que permitiría
  // inyectar marcado en el sitio.
  const parrafos = (recurso.body ?? '').split(/\n\s*\n/).filter((p) => p.trim())

  return (
    <main>
      <DatosEstructurados
        datos={[
          {
            '@type': 'Article',
            headline: recurso.title,
            description: recurso.description || undefined,
            url: `${SITIO}/recursos/${recurso.slug}`,
            image: `${SITIO}/og/recursos.jpg`,
            inLanguage: 'es',
            datePublished: recurso.published_at ?? recurso.created_at,
            dateModified: recurso.updated_at,
            author: { '@type': 'Organization', name: 'Palabras de Vida', url: `${SITIO}/` },
          },
          migas(recurso.title, `/recursos/${recurso.slug}`, { nombre: 'Recursos', ruta: '/recursos' }),
        ]}
      />
      <SiteHeader />

      <article className="reading wrap">
        <Link className="back-link" href="/recursos">
          <ChevronLeft size={15} /> Todos los recursos
        </Link>

        <p className="eyebrow">
          <span /> {recurso.category || 'Lectura'}
        </p>
        <h1>{recurso.title}</h1>

        {recurso.description && <p className="reading-lead">{recurso.description}</p>}

        <p className="reading-date">{formatDate(recurso.published_at ?? recurso.created_at)}</p>

        <div className="reading-body">
          {parrafos.map((parrafo, indice) => (
            <p key={indice}>{parrafo}</p>
          ))}
        </div>
      </article>

      <SiteFooter />
    </main>
  )
}
