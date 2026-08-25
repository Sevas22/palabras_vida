'use client'

import { useState } from 'react'
import { ArrowUpRight, Menu, Video, X } from 'lucide-react'
import Brand from './brand'

const LINKS = [
  { href: '#escuchar', label: 'Escuchar' },
  { href: '#ver', label: 'Ver' },
  { href: '#eventos', label: 'Eventos' },
  { href: '#nosotros', label: 'Nosotros' },
]

export default function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <header className="site-header">
      <Brand href="#inicio" />
      <nav className={menuOpen ? 'nav-open' : ''} aria-label="Navegación principal">
        {LINKS.map(({ href, label }) => (
          <a key={href} href={href} onClick={() => setMenuOpen(false)}>
            {label}
          </a>
        ))}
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
        <a className="admin-trigger" href="/admin">
          Panel administrativo <ArrowUpRight size={15} />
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
