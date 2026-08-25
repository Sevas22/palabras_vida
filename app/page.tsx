import { ArrowUpRight, ChevronRight, Clock3, Play } from 'lucide-react'
import { getPublishedContent } from '@/lib/queries'
import Brand from '@/components/site/brand'
import PlayerProvider from '@/components/site/player-provider'
import SiteHeader from '@/components/site/site-header'
import VideoSection from '@/components/site/video-section'
import PodcastSection from '@/components/site/podcast-section'

// El contenido se refresca cada minuto sin tener que reconstruir el sitio.
export const revalidate = 60

export default async function Page() {
  const [videos, podcasts] = await Promise.all([
    getPublishedContent('video', 3),
    getPublishedContent('audio', 6),
  ])

  return (
    <PlayerProvider>
      <main id="inicio">
        <SiteHeader />

        <section className="hero wrap">
          <div className="hero-copy">
            <p className="eyebrow">
              <span /> Una palabra para tu vida
            </p>
            <h1>
              Hay una palabra
              <br />
              <em>para ti.</em>
            </h1>
            <p className="hero-text">
              Un espacio para escuchar, aprender y volver a encontrar esperanza en medio de cada
              temporada.
            </p>
            <div className="hero-actions">
              <a className="button button-dark" href="#escuchar">
                <Play size={16} fill="currentColor" /> Escuchar ahora
              </a>
              <a className="text-link" href="#nosotros">
                Conoce Palabras de Vida <ChevronRight size={15} />
              </a>
            </div>
          </div>
          <div className="hero-art">
            <div className="hero-photo" />
            <div className="hero-script">PDV</div>
          </div>
        </section>

        <section className="intro-band">
          <div className="wrap intro-grid">
            <div>
              <span className="section-number">01</span>
              <h2>
                Contenido que
                <br />
                <em>habla al corazón.</em>
              </h2>
            </div>
            <p>
              Creemos que una palabra a tiempo puede cambiarlo todo. Aquí encontrarás mensajes,
              conversaciones y recursos para caminar con propósito.
            </p>
          </div>
        </section>

        <VideoSection items={videos} />
        <PodcastSection items={podcasts} />

        <section id="eventos" className="events-section wrap">
          <div className="section-heading">
            <div>
              <p className="eyebrow">
                <span /> Próximamente
              </p>
              <h2>Encuéntranos en comunidad</h2>
            </div>
          </div>
          <div className="event-card">
            <div className="event-date">
              <strong>24</strong>
              <span>
                AGO
                <br />
                2026
              </span>
            </div>
            <div>
              <p className="event-type">Reunión presencial</p>
              <h3>Domingo de Palabra</h3>
              <p className="muted">
                <Clock3 size={15} /> 10:00 AM · Auditorio principal
              </p>
            </div>
            <a className="button button-outline" href="#contacto">
              Más información <ArrowUpRight size={15} />
            </a>
          </div>
        </section>

        <section id="nosotros" className="about-section">
          <div className="wrap about-grid">
            <div>
              <p className="eyebrow">
                <span /> Nuestra misión
              </p>
              <h2>
                Palabras que
                <br />
                <em>dan vida.</em>
              </h2>
            </div>
            <div>
              <p>
                Palabras de Vida nace con el deseo de compartir el mensaje de Jesús de una manera
                cercana, relevante y transformadora.
              </p>
              <p>
                Somos una comunidad que cree en la esperanza, en las segundas oportunidades y en el
                poder de caminar juntos.
              </p>
            </div>
          </div>
        </section>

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
            </div>
          </div>
          <div className="wrap footer-bottom">
            <span>© 2026 Palabras de Vida</span>
            <span>Hecho con fe y propósito</span>
          </div>
        </footer>
      </main>
    </PlayerProvider>
  )
}
