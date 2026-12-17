import { redirect } from 'next/navigation'
import { Inter } from 'next/font/google'
import { esAdministrador } from '@/lib/guardia'
import AdminSidebar from '@/components/admin/admin-sidebar'
import { NO_INDEXAR } from '@/lib/seo'

export const metadata = NO_INDEXAR

/**
 * Puerta y armazón del panel. Cada ruta de /api/admin vuelve a verificar la
 * sesión por su cuenta — este layout es comodidad de navegación, no la única
 * defensa.
 */
// La letra de FORMA, para las franjas de la escuela dentro del panel.
const inter = Inter({ subsets: ['latin'], weight: ['600', '800', '900'], variable: '--fuente-forma', display: 'swap' })

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  if (!(await esAdministrador())) redirect('/admin/login')

  return (
    <main className={`admin-shell ${inter.variable}`}>
      <AdminSidebar />
      <section className="admin-main">{children}</section>
    </main>
  )
}
