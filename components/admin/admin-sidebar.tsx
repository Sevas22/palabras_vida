'use client'

import { CalendarDays, FileText, Library, LogOut } from 'lucide-react'
import Brand from '@/components/site/brand'

export default function AdminSidebar() {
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
        <button className="active">
          <Library size={17} /> Contenido
        </button>
        {/* Estas secciones todavía no tienen tabla en la base de datos. */}
        <button disabled title="Próximamente">
          <CalendarDays size={17} /> Eventos
        </button>
        <button disabled title="Próximamente">
          <FileText size={17} /> Recursos
        </button>
      </nav>

      <div className="sidebar-bottom">
        <button onClick={logout}>
          <LogOut size={17} /> Cerrar sesión
        </button>
      </div>
    </aside>
  )
}
