import Link from 'next/link'
import { ArrowRight, LogIn, Mail, Video } from 'lucide-react'
import './site-footer.css'

const LOGO =
  'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/image-3OhJuzZQTo33uNQONDVwa3Fwylzdra.png'

const EXPLORA = [
  { href: '/#programas', label: 'Espacios' },
  { href: '/#escuchar', label: 'Lo más reciente' },
  { href: '/#eventos', label: 'Encuentros' },
  { href: '/recursos', label: 'Recursos' },
]

export default function SiteFooter() {
  return (
    <footer id="contacto" className="pie">
      <div className="pie-ancho pie-firma">
        <a href="/" className="pie-logo" aria-label="Palabras de Vida, ir al inicio">
          <img src={LOGO} alt="" />
        </a>
        <p>Una palabra para tu vida, cada día.</p>
      </div>

      <nav className="pie-ancho pie-enlaces" aria-label="Explora">
        {EXPLORA.map((l) => (
          <a key={l.href} href={l.href}>
            {l.label}
          </a>
        ))}
      </nav>

      {/* La escuela va en su propio bloque, con su negro y sus brochazos. */}
      <section className="pie-ancho pie-forma" aria-label="Escuela FORMA">
        <div className="pie-forma-texto">
          <h2>Escuela FORMA</h2>
          <p>Cuatro escuelas para aprender a servir mejor.</p>
        </div>
        <div className="pie-forma-acciones">
          <Link className="pie-forma-boton" href="/forma/inscripcion">
            Inscribirme <ArrowRight size={17} aria-hidden />
          </Link>
          <Link href="/forma">Conoce la escuela</Link>
          <Link href="/forma/entrar">Entrar a mi aula</Link>
        </div>
      </section>

      <div className="pie-ancho pie-final">
        <span>© {new Date().getFullYear()} Palabras de Vida</span>
        <div className="pie-iconos">
          <a
            href="https://youtube.com/@PDVPalabrasDeVida"
            target="_blank"
            rel="noreferrer"
            aria-label="YouTube"
            title="YouTube"
          >
            <Video size={19} aria-hidden />
          </a>
          <a href="mailto:hola@palabrasdevida.org" aria-label="Escríbenos" title="Escríbenos">
            <Mail size={19} aria-hidden />
          </a>
          {/* El ingreso al panel: es para el equipo, no para quien visita. */}
          <a href="/admin" aria-label="Ingresar al panel" title="Ingresar">
            <LogIn size={19} aria-hidden />
          </a>
        </div>
      </div>
    </footer>
  )
}
