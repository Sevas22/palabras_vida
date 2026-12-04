import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import './globals.css'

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
  return <html lang="es" className="bg-[#f7f5f0]"><body className="antialiased">{children}{process.env.VERCEL === '1' && <Analytics />}</body></html>
}
