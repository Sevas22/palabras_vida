import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Anton, Archivo, Literata } from 'next/font/google'
import './globals.css'

// Archivo con su eje de ancho: titulares comprimidos y texto normal, una
// sola familia. Literata, una serif de libro, para la Escritura. Se cargan
// aquí para que el home y el pie las tengan en todas las páginas.
const archivo = Archivo({ subsets: ['latin'], axes: ['wdth'], variable: '--f-archivo' })
// Anton: la letra condensada y gruesa de los banners ("ANTES DEL ALBA").
const anton = Anton({ subsets: ['latin'], weight: '400', variable: '--f-anton' })
const literata = Literata({ subsets: ['latin'], style: ['normal', 'italic'], variable: '--f-literata' })

export const metadata: Metadata = {
  title: 'Palabras de Vida | Una palabra para tu vida',
  description: 'Mensajes, podcasts, recursos y comunidad para caminar con propósito.',
  generator: 'v0.app',
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#f7f5f0',
  userScalable: true,
}

/**
 * El script de analíticas lo sirve Vercel, no la aplicación. Si se monta
 * fuera de Vercel —al compilar en local, o el día que esto viva en un VPS—
 * el navegador pide un archivo que nadie responde y deja un error 404 en la
 * consola de cada página. Por eso la condición es VERCEL y no NODE_ENV.
 */
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="es" className={`bg-[#f7f5f0] ${archivo.variable} ${literata.variable} ${anton.variable}`}><body className="antialiased">{children}{process.env.VERCEL === '1' && <Analytics />}</body></html>
}
