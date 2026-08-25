import { redirect } from 'next/navigation'
import { hasValidSession } from '@/lib/auth'

/**
 * Puerta del panel. Cada ruta de /api/admin vuelve a verificar la sesión por
 * su cuenta — este layout es comodidad de navegación, no la única defensa.
 */
export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  if (!(await hasValidSession())) redirect('/admin/login')
  return <>{children}</>
}
