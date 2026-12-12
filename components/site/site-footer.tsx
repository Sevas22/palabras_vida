import Link from 'next/link'
import { Mail, Video } from 'lucide-react'
import './site-footer.css'

const LOGO =
  'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/image-3OhJuzZQTo33uNQONDVwa3Fwylzdra.png'

const EXPLORA = [
  { href: '/#programas', label: 'Espacios' },
  { href: '/#escuchar', label: 'Lo más reciente' },
  { href: '/#eventos', label: 'Encuentros' },
  { href: '/recursos', label: 'Recursos' },
]

const FORMA = [
  { href: '/forma', label: 'Conoce la escuela' },
  { href: '/forma/inscripcion', label: 'Inscribirme' },
  { href: '/forma/entrar', label: 'Entrar a mi aula' },
]

export default function SiteFooter() {
  return (
    <footer id="contacto" className="pie">
      <div className="pie-ancho pie-grid">
        <div className="pie-marca">
          <a href="/" className="pie-logo" aria-label="Palabras de Vida, ir al inicio">
            <img src={LOGO} alt="" />
          </a>
          <p>Una palabra para tu vida, cada día.</p>
          <div className="pie-redes">
            <a href="https://youtube.com/@PDVPalabrasDeVida" target="_blank" rel="noreferrer">
              <Video size={17} /> YouTube
            </a>
            <a href="mailto:hola@palabrasdevida.org">
              <Mail size={17} /> Escríbenos
            </a>
          </div>
        </div>

        <nav className="pie-columna" aria-label="Explora">
          <h2>Explora</h2>
          {EXPLORA.map((l) => (
            <a key={l.href} href={l.href}>
              {l.label}
            </a>
          ))}
        </nav>

        <nav className="pie-columna pie-columna-forma" aria-label="Escuela FORMA">
          <h2>Escuela FORMA</h2>
          {FORMA.map((l) => (
            <Link key={l.href} href={l.href}>
              {l.label}
            </Link>
          ))}
        </nav>

      </div>

      <div className="pie-ancho pie-final">
        <span>© {new Date().getFullYear()} Palabras de Vida</span>
        {/* El panel se baja al pie: es para una persona, no para quien visita. */}
        <a href="/admin">Panel administrativo</a>
      </div>
    </footer>
  )
}
