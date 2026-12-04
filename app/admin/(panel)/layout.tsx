import { redirect } from 'next/navigation'
import { esAdministrador } from '@/lib/guardia'
import AdminSidebar from '@/components/admin/admin-sidebar'

/**
 * Puerta y armazón del panel. Cada ruta de /api/admin vuelve a verificar la
 * sesión por su cuenta — este layout es comodidad de navegación, no la única
 * defensa.
 */
export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  if (!(await esAdministrador())) redirect('/admin/login')

  return (
    <main className="admin-shell">
      <AdminSidebar />
      <section className="admin-main">{children}</section>
    </main>
  )
}
