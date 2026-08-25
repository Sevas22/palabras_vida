import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'
import { getPublishedResources } from '@/lib/queries'
import SiteHeader from '@/components/site/site-header'
import SiteFooter from '@/components/site/site-footer'
import ResourceCard from '@/components/site/resource-card'

export const metadata = {
  title: 'Recursos · Palabras de Vida',
  description: 'Guías de estudio, devocionales y material para acompañar tu camino.',
}

export const revalidate = 60

export default async function RecursosPage() {
  const items = await getPublishedResources(60)

  // Agrupa por categoría para que una lista larga siga siendo navegable.
  const porCategoria = new Map<string, typeof items>()
  for (const item of items) {
    const clave = item.category?.trim() || 'General'
    porCategoria.set(clave, [...(porCategoria.get(clave) ?? []), item])
  }

  return (
    <main>
      <SiteHeader />

      <section className="page-hero wrap">
        <Link className="back-link" href="/">
          <ChevronLeft size={15} /> Volver al inicio
        </Link>
        <p className="eyebrow">
          <span /> Para tu camino
        </p>
        <h1>Recursos</h1>
        <p className="hero-text">
          Guías de estudio, devocionales y material para seguir creciendo entre domingo y domingo.
        </p>
      </section>

      <section className="wrap resources-page">
        {items.length === 0 ? (
          <p className="empty-state">Aún no hay recursos publicados. Vuelve pronto.</p>
        ) : (
          [...porCategoria.entries()].map(([categoria, recursos]) => (
            <div className="resource-group" key={categoria}>
              <h2 className="group-title">{categoria}</h2>
              <div className="resource-grid">
                {recursos.map((item) => (
                  <ResourceCard key={item.id} item={item} />
                ))}
              </div>
            </div>
          ))
        )}
      </section>

      <SiteFooter />
    </main>
  )
}
