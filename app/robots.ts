import type { MetadataRoute } from 'next'
import { SITIO } from '@/lib/sitio'

/**
 * Abierto a todos los buscadores, también a los de IA (ChatGPT, Claude,
 * Perplexity, Gemini): que puedan leer el sitio es lo que permite que lo citen.
 *
 * El panel y el aula no se listan aquí sino que llevan "noindex": si se
 * bloquearan, Google no podría leer esa orden.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: '/api/' },
    sitemap: `${SITIO}/sitemap.xml`,
  }
}
