import { ArrowUpRight } from 'lucide-react'
import Brand from './brand'

export default function SiteFooter() {
  return (
    <footer id="contacto" className="footer">
      <div className="wrap footer-top">
        <Brand compact />
        <p>
          Una palabra para tu vida,
          <br />
          cada día.
        </p>
        <div className="footer-links">
          <a href="mailto:hola@palabrasdevida.org">hola@palabrasdevida.org</a>
          <a href="https://youtube.com/@PDVPalabrasDeVida" target="_blank" rel="noreferrer">
            YouTube <ArrowUpRight size={13} />
          </a>
          <a href="/forma">Escuela FORMA</a>
        </div>
      </div>
      <div className="wrap footer-bottom">
        <span>© 2026 Palabras de Vida</span>
        {/* El panel se baja al pie: es para una persona, no para quien visita. */}
        <a className="footer-admin" href="/admin">
          Panel administrativo
        </a>
      </div>
    </footer>
  )
}
