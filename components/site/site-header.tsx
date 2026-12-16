'use client'

import { useEffect, useState } from 'react'
import { ArrowUpRight, Menu, Video, X } from 'lucide-react'
import Brand from './brand'

/**
 * Los enlaces de ancla van con la barra delante ("/#escuchar") a propósito.
 *
 * La cabecera se muestra también en /recursos y en cada subpágina, donde un
 * "#escuchar" suelto no apunta a nada y el menú entero se queda muerto. Con
 * la ruta completa, desde la portada hace el desplazamiento de siempre y
 * desde cualquier otra página vuelve al inicio y baja hasta la sección.
 */
const LINKS = [
  { href: '/#programas', label: 'Espacios' },
  { href: '/#escuchar', label: 'Escuchar' },
  { href: '/#eventos', label: 'Eventos' },
  { href: '/recursos', label: 'Recursos' },
]

/** tono "oscuro": la cabecera va encima de una portada oscura (el home). */
export default function SiteHeader({ tono = 'claro' }: { tono?: 'claro' | 'oscuro' }) {
  const [menuOpen, setMenuOpen] = useState(false)

  // Se cierra con Escape o tocando por fuera.
  useEffect(() => {
    if (!menuOpen) return
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false)
    const toque = (e: PointerEvent) => {
      if (!(e.target as Element).closest('.site-header nav, .menu-button')) setMenuOpen(false)
    }
    document.addEventListener('keydown', tecla)
    document.addEventListener('pointerdown', toque)
    return () => {
      document.removeEventListener('keydown', tecla)
      document.removeEventListener('pointerdown', toque)
    }
  }, [menuOpen])

  return (
    <header className={`site-header${tono === 'oscuro' ? ' site-header-oscuro' : ''}`}>
      <Brand href="/" />
      <nav className={menuOpen ? 'nav-open' : ''} aria-label="Navegación principal">
        {LINKS.map(({ href, label }) => (
          <a key={href} href={href} onClick={() => setMenuOpen(false)}>
            {label}
          </a>
        ))}
        <a className="nav-forma" href="/forma" onClick={() => setMenuOpen(false)}>
          Escuela FORMA <ArrowUpRight size={18} aria-hidden />
        </a>
      </nav>
      <div className="header-actions">
        <a
          className="youtube-link"
          href="https://youtube.com/@PDVPalabrasDeVida"
          target="_blank"
          rel="noreferrer"
        >
          <Video size={16} /> YouTube
        </a>
        <a className="admin-trigger" href="/forma">
          Escuela FORMA <ArrowUpRight size={15} />
        </a>
      </div>
      <button
        className="menu-button"
        aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen(!menuOpen)}
      >
        {menuOpen ? <X /> : <Menu />}
      </button>
    </header>
  )
}
