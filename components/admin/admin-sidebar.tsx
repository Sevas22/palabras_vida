'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { BookOpen, CalendarDays, FileText, GraduationCap, Library, LogOut } from 'lucide-react'
import Brand from '@/components/site/brand'

const SECCIONES = [
  { href: '/admin', label: 'Contenido', icon: Library },
  { href: '/admin/eventos', label: 'Eventos', icon: CalendarDays },
  { href: '/admin/recursos', label: 'Recursos', icon: FileText },
  { href: '/admin/escuela', label: 'Escuela FORMA', icon: GraduationCap },
  { href: '/admin/catalogo', label: 'Catálogo', icon: BookOpen },
]

export default function AdminSidebar() {
  const pathname = usePathname()

  const logout = async () => {
    await fetch('/api/admin/logout', { method: 'POST' })
    // Recarga completa para vaciar cualquier resto del panel en la caché del router.
    window.location.assign('/admin/login')
  }

  return (
    <aside className="admin-sidebar">
      <Brand compact href="/" />
      <div className="admin-label">Administración</div>

      <nav>
        {SECCIONES.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className={pathname === href ? 'active' : ''}>
            <Icon size={17} /> {label}
          </Link>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <button onClick={logout}>
          <LogOut size={17} /> Cerrar sesión
        </button>
      </div>
    </aside>
  )
}
