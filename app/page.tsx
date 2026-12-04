import { ChevronRight, Play } from 'lucide-react'
import {
  getPublishedContent,
  getPublishedEvents,
  getPublishedResources,
  getSecciones,
} from '@/lib/queries'
import PlayerProvider from '@/components/site/player-provider'
import SiteHeader from '@/components/site/site-header'
import SiteFooter from '@/components/site/site-footer'
import VideoSection from '@/components/site/video-section'
import PodcastSection from '@/components/site/podcast-section'
import EventsSection from '@/components/site/events-section'
import ResourcesSection from '@/components/site/resources-section'
import SeccionesSection from '@/components/site/secciones-section'

// El contenido se refresca cada minuto sin tener que reconstruir el sitio.
export const revalidate = 60

export default async function Page() {
  const [videos, podcasts, eventos, recursos, secciones] = await Promise.all([
    getPublishedContent('video', 3),
    getPublishedContent('audio', 6),
    getPublishedEvents(4),
    getPublishedResources(24),
    getSecciones(),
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

        <SeccionesSection items={secciones} />

        <VideoSection items={videos} />
        <PodcastSection items={podcasts} />

        <EventsSection items={eventos} />

        <ResourcesSection items={recursos.slice(0, 3)} total={recursos.length} />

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

        <SiteFooter />
      </main>
    </PlayerProvider>
  )
}
