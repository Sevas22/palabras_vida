import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'
import { seo } from '@/lib/seo'

/**
 * FORMA vive dentro del mismo proyecto que el sitio de la iglesia pero no
 * comparte una sola línea de su estilo: el sitio es crema, serif y dorado;
 * la escuela es negra, sans y de brochazos. Son dos marcas y el kit lo dice
 * con todas sus letras.
 *
 * Por eso la zona entera va envuelta en .forma-zona, que reinicia el fondo
 * y la tipografía sin tocar nada de lo que ya existe.
 */
const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '600', '800', '900'],
  variable: '--fuente-forma',
  display: 'swap',
})

export const metadata: Metadata = {
  ...seo({
    titulo: 'FORMA · Escuela de Formación Mazurén',
    descripcion:
      'Escuela bíblica virtual para líderes, predicadores, líderes de célula y equipos de alcance. Una clase por semana.',
    ruta: '/forma',
    imagen: 'forma',
  }),
  // Cada página pública de la escuela declara la suya.
  alternates: null,
}

export const viewport: Viewport = {
  colorScheme: 'dark',
  themeColor: '#161616',
}

export default function FormaLayout({ children }: { children: React.ReactNode }) {
  return <div className={`${inter.variable} forma-zona`}>{children}</div>
}
