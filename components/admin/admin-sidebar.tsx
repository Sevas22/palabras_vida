'use client'

import Link from 'next/link'
import Marca from '@/components/marca'
import { usePathname } from 'next/navigation'
import { CalendarDays, FileText, GraduationCap, Library, LogOut, Users } from 'lucide-react'
import Brand from '@/components/site/brand'

const SECCIONES: { href: string; label: string; icon: typeof Library; tambien?: string }[] = [
  { href: '/admin', label: 'Contenido', icon: Library },
  { href: '/admin/eventos', label: 'Eventos', icon: CalendarDays },
  { href: '/admin/recursos', label: 'Recursos', icon: FileText },
  { href: '/admin/estudiantes', label: 'Estudiantes', icon: Users },
  // Cursos, promociones y códigos. /admin/catalogo/[claseId] es el editor de
  // una clase y también cuenta como estar en Escuela.
  { href: '/admin/escuela', label: 'Escuela', icon: GraduationCap, tambien: '/admin/catalogo' },
]

export default function AdminSidebar() {
  const pathname = usePathname()

  const logout = async () => {
    // Se cierran las dos puertas: la clave compartida y la cuenta personal.
    await Promise.all([
      fetch('/api/admin/logout', { method: 'POST' }).catch(() => {}),
      fetch('/api/forma/salir', { method: 'POST' }).catch(() => {}),
    ])
    // Recarga completa para vaciar cualquier resto del panel en la caché del router.
    window.location.assign('/admin/login')
  }

  return (
    <aside className="admin-sidebar">
      <Brand compact href="/" />
      <div className="admin-label">Administración</div>

      <nav>
        {SECCIONES.map(({ href, label, icon: Icon, ...resto }) => (
          <Link key={href} href={href} className={
              pathname === href ||
              (href !== '/admin' && pathname.startsWith(href + '/')) ||
              (resto.tambien != null && pathname.startsWith(resto.tambien))
                ? 'active'
                : ''
            }>
            <Icon size={17} /> {label}
          </Link>
        ))}
      </nav>

      <Marca forma="salpicadura-b" color="#25A7AA" className="sidebar-gotas" />
      <Marca forma="trazo-b" color="#E8622C" className="sidebar-trazo" />

      <div className="sidebar-bottom">
        <button onClick={logout}>
          <LogOut size={17} /> Cerrar sesión
        </button>
      </div>
    </aside>
  )
}
