'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { CalendarDays, ChevronDown, FileText, GraduationCap, Library, LogOut, Users } from 'lucide-react'
import Brand from '@/components/site/brand'
import Marca from '@/components/marca'

type Seccion = { href: string; label: string; icon: typeof Library; tambien?: string }
type Grupo = { clave: string; titulo: string; color: string; secciones: Seccion[] }

/**
 * El panel administra dos cosas distintas, y el menú lo dice:
 *
 *   - Palabras de Vida  el sitio de la iglesia: prédicas, eventos, recursos
 *   - Escuela FORMA     la escuela: estudiantes, cursos, promociones, cupones
 *
 * Cada grupo se despliega al tocarlo. Abierto solo uno a la vez: el de la
 * página en la que estás, hasta que toques el otro.
 */
const GRUPOS: Grupo[] = [
  {
    clave: 'pdv',
    titulo: 'Palabras de Vida',
    color: '#b08a3e',
    secciones: [
      { href: '/admin', label: 'Contenido', icon: Library },
      { href: '/admin/eventos', label: 'Eventos', icon: CalendarDays },
      { href: '/admin/recursos', label: 'Recursos', icon: FileText },
    ],
  },
  {
    clave: 'forma',
    titulo: 'Escuela FORMA',
    color: '#25A7AA',
    secciones: [
      { href: '/admin/estudiantes', label: 'Estudiantes', icon: Users },
      // Cursos, promociones y códigos. /admin/catalogo/[claseId] es el editor
      // de una clase y también cuenta como estar en Escuela.
      { href: '/admin/escuela', label: 'Cursos y promociones', icon: GraduationCap, tambien: '/admin/catalogo' },
    ],
  },
]

function estaActiva(pathname: string, { href, tambien }: Seccion) {
  return (
    pathname === href ||
    (href !== '/admin' && pathname.startsWith(href + '/')) ||
    (tambien != null && pathname.startsWith(tambien))
  )
}

export default function AdminSidebar() {
  const pathname = usePathname()
  const grupoActual = GRUPOS.find((g) => g.secciones.some((s) => estaActiva(pathname, s)))?.clave ?? 'pdv'
  const [abierto, setAbierto] = useState<string | null>(grupoActual)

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
        {GRUPOS.map((grupo) => {
          const desplegado = abierto === grupo.clave
          const contieneActual = grupo.clave === grupoActual

          return (
            <div
              key={grupo.clave}
              className={`sidebar-grupo${desplegado ? ' es-abierto' : ''}${contieneActual ? ' es-actual' : ''}`}
              style={{ '--grupo': grupo.color } as React.CSSProperties}
            >
              <button
                type="button"
                className="sidebar-grupo-cabeza"
                aria-expanded={desplegado}
                onClick={() => setAbierto(desplegado ? null : grupo.clave)}
              >
                <span className="sidebar-grupo-punto" />
                {grupo.titulo}
                <ChevronDown size={15} className="sidebar-grupo-flecha" />
              </button>

              <div className="sidebar-grupo-links">
                <div>
                  {grupo.secciones.map((seccion) => {
                    const Icon = seccion.icon
                    return (
                      <Link
                        key={seccion.href}
                        href={seccion.href}
                        tabIndex={desplegado ? undefined : -1}
                        className={estaActiva(pathname, seccion) ? 'active' : ''}
                      >
                        <Icon size={17} /> {seccion.label}
                      </Link>
                    )
                  })}
                </div>
              </div>
            </div>
          )
        })}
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
