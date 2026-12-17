import type { Metadata } from 'next'
import { SITIO } from '@/lib/sitio'

export const NOMBRE_SITIO = 'Palabras de Vida'

/** Espacios que tienen su propia imagen en public/og. El resto usa la del inicio. */
const CON_IMAGEN = ['predicaciones', 'cartas-sin-filtro', 'pa-toda-la-vida', 'biblia-aventuras']
export const imagenDeSeccion = (slug: string) => (CON_IMAGEN.includes(slug) ? slug : 'inicio')

/**
 * Todo lo que ve Google y lo que se ve al compartir el enlace: título,
 * descripción, dirección oficial e imagen.
 *
 * Se arma completo en cada página porque Next no mezcla `openGraph` con el de
 * la página madre: lo reemplaza entero, y se perdería la imagen.
 */
export function seo({
  titulo,
  descripcion,
  ruta,
  imagen = 'inicio',
  alt,
  tipo = 'website',
}: {
  titulo: string
  descripcion: string
  ruta: string
  /** Nombre del archivo en public/og, sin extensión. */
  imagen?: string
  alt?: string
  tipo?: 'website' | 'article'
}): Metadata {
  const foto = { url: `/og/${imagen}.jpg`, width: 1200, height: 630, alt: alt ?? titulo }

  return {
    title: titulo,
    description: descripcion,
    alternates: { canonical: ruta },
    openGraph: {
      title: titulo,
      description: descripcion,
      url: ruta,
      siteName: NOMBRE_SITIO,
      locale: 'es_CO',
      type: tipo,
      images: [foto],
    },
    twitter: { card: 'summary_large_image', title: titulo, description: descripcion, images: [foto] },
  }
}

/** Páginas privadas o de trámite: que no salgan en los buscadores. */
export const NO_INDEXAR: Metadata = { robots: { index: false, follow: false } }

// ── Datos estructurados (schema.org) ───────────────────────────────────────
// Solo lo que la página dice de verdad. La dirección y los horarios de las
// reuniones faltan a propósito hasta que la iglesia los confirme.

export const YOUTUBE = 'https://www.youtube.com/@PDVPalabrasDeVida'
export const TIKTOK = 'https://www.tiktok.com/@pastordiegosierra'

const ID_ORG = `${SITIO}/#organizacion`
const ID_SITIO = `${SITIO}/#sitio`
const ID_FORMA = `${SITIO}/forma#escuela`

export const DATOS_SITIO = [
  {
    '@type': 'Organization',
    '@id': ID_ORG,
    name: NOMBRE_SITIO,
    alternateName: ['PDV', 'PDV Palabras de Vida'],
    url: `${SITIO}/`,
    logo: `${SITIO}/icono-512.png`,
    image: `${SITIO}/og/inicio.jpg`,
    description:
      'Comunidad cristiana que comparte el mensaje de Jesús con prédicas, conversaciones, oración en vivo y formación para servir.',
    sameAs: [YOUTUBE, TIKTOK],
  },
  {
    '@type': 'WebSite',
    '@id': ID_SITIO,
    name: NOMBRE_SITIO,
    url: `${SITIO}/`,
    inLanguage: 'es-CO',
    publisher: { '@id': ID_ORG },
  },
]

export function datosDeForma(
  escuelas: { slug: string; nombre: string; para: string; dia: string; modulos: string[] }[],
  preguntas: { pregunta: string; respuesta: string; paraBuscadores?: string }[],
) {
  const dias: Record<string, string> = { Lunes: 'Monday', Viernes: 'Friday' }

  return [
    {
      '@type': 'EducationalOrganization',
      '@id': ID_FORMA,
      name: 'FORMA · Escuela de Formación Mazurén',
      alternateName: 'FORMA',
      url: `${SITIO}/forma`,
      image: `${SITIO}/og/forma.jpg`,
      slogan: 'Hasta que Cristo sea formado',
      parentOrganization: { '@type': 'Organization', name: 'IPUC Mazurén' },
    },
    ...escuelas.map((e) => ({
      '@type': 'Course',
      '@id': `${SITIO}/forma#${e.slug}`,
      name: `Escuela de ${e.nombre}`,
      description: e.para,
      url: `${SITIO}/forma?escuela=${e.slug}`,
      inLanguage: 'es',
      provider: { '@id': ID_FORMA },
      offers: { '@type': 'Offer', category: 'Paid' },
      syllabusSections: e.modulos.map((m) => ({ '@type': 'Syllabus', name: m })),
      hasCourseInstance: {
        '@type': 'CourseInstance',
        courseMode: 'Online',
        courseSchedule: {
          '@type': 'Schedule',
          repeatFrequency: 'Weekly',
          repeatCount: e.modulos.length * 6,
          duration: 'PT45M',
          byDay: `https://schema.org/${dias[e.dia]}`,
          scheduleTimezone: 'America/Bogota',
        },
      },
    })),
    {
      '@type': 'FAQPage',
      '@id': `${SITIO}/forma#preguntas`,
      mainEntity: preguntas.map((p) => ({
        '@type': 'Question',
        name: p.pregunta,
        acceptedAnswer: { '@type': 'Answer', text: p.paraBuscadores ?? p.respuesta },
      })),
    },
  ]
}

/** Inicio › Página: el camino que Google muestra en lugar de la dirección. */
export function migas(nombre: string, ruta: string, medio?: { nombre: string; ruta: string }) {
  const pasos = [{ nombre: 'Inicio', ruta: '/' }, ...(medio ? [medio] : []), { nombre, ruta }]
  return {
    '@type': 'BreadcrumbList',
    itemListElement: pasos.map((p, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: p.nombre,
      item: `${SITIO}${p.ruta}`,
    })),
  }
}
