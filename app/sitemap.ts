import type { MetadataRoute } from 'next'
import { getPublishedResources, getSecciones } from '@/lib/queries'
import { SITIO } from '@/lib/sitio'

export const revalidate = 3600

/**
 * Los espacios y los recursos entran solos cuando tienen algo publicado: una
 * página que dice "vuelve pronto" le resta al sitio entero ante Google.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [secciones, recursos] = await Promise.all([getSecciones(), getPublishedResources(500)])

  return [
    { url: `${SITIO}/` },
    { url: `${SITIO}/forma` },
    { url: `${SITIO}/forma/registro` },
    ...secciones.filter((s) => s.publicados).map((s) => ({ url: `${SITIO}${s.href}` })),
    ...(recursos.length ? [{ url: `${SITIO}/recursos` }] : []),
    // Solo las lecturas tienen página propia.
    ...recursos
      .filter((r) => r.kind === 'texto')
      .map((r) => ({ url: `${SITIO}/recursos/${r.slug}`, lastModified: r.updated_at })),
  ]
}
