import Link from 'next/link'
import { ArrowUpRight, Play } from 'lucide-react'
import {
  getPublishedContent,
  getPublishedEvents,
  getPublishedResources,
  getSecciones,
} from '@/lib/queries'
import PlayerProvider from '@/components/site/player-provider'
import SiteHeader from '@/components/site/site-header'
import SiteFooter from '@/components/site/site-footer'
import ResourceCard from '@/components/site/resource-card'
import Promesas from '@/components/inicio/promesas'
import Espacios from '@/components/inicio/espacios'
import Mensajes from '@/components/inicio/mensajes'
import Encuentros from '@/components/inicio/encuentros'
import FormaBanda from '@/components/inicio/forma-banda'
import AntesDelAlba from '@/components/inicio/antes-del-alba'
import TituloBanner from '@/components/inicio/titulo-banner'
import DatosEstructurados from '@/components/datos-estructurados'
import { DATOS_SITIO, seo } from '@/lib/seo'
import './inicio.css'

export const metadata = seo({
  titulo: 'Palabras de Vida | Prédicas, oración en vivo y Escuela FORMA',
  descripcion:
    'Prédicas, conversaciones honestas, oración en vivo cada mañana y la Escuela FORMA. Una comunidad cristiana para volver a encontrar esperanza.',
  ruta: '/',
  alt: 'Palabras de Vida: hay una palabra para ti',
})

// El contenido se refresca cada minuto sin tener que reconstruir el sitio.
export const revalidate = 60

export default async function Page() {
  const [contenido, eventos, recursos, secciones] = await Promise.all([
    getPublishedContent(undefined, 8),
    getPublishedEvents(4),
    getPublishedResources(24),
    getSecciones(),
  ])

  return (
    <PlayerProvider>
      <main id="inicio" className="inicio">
        <DatosEstructurados datos={DATOS_SITIO} />
        <section className="inicio-portada">
          <SiteHeader tono="oscuro" />

          <div className="inicio-ancho portada-grid">
            <div className="portada-texto">
              <span className="portada-chip">Palabras de Vida</span>
              <TituloBanner
                como="h1"
                className="tb-portada"
                lineas={[
                  [{ t: 'Hay una palabra' }],
                  [{ t: 'para ti', hueco: true }],
                ]}
              />
              <p>
                Prédicas, conversaciones y encuentros para volver a encontrar esperanza en cada
                temporada. Empieza por la promesa de hoy.
              </p>
              <div className="portada-acciones">
                <a className="inicio-boton inicio-boton-vidrio" href="#escuchar">
                  <Play size={15} fill="currentColor" /> Lo más reciente
                </a>
                <Link className="inicio-enlace" href="/forma">
                  Escuela FORMA <ArrowUpRight size={15} />
                </Link>
              </div>
            </div>

            <Promesas />
          </div>
        </section>

        <AntesDelAlba />

        <Espacios items={secciones} />

        <Mensajes items={contenido} secciones={secciones} />

        <FormaBanda />

        <Encuentros items={eventos} />

        {recursos.length > 0 && (
          <section id="recursos" className="inicio-recursos">
            <div className="inicio-ancho">
              <header className="inicio-titulo inicio-titulo-fila">
                <TituloBanner lineas={[[{ t: 'Para' }, { t: 'leer y', chico: true }, { t: 'compartir', hueco: true }]]} />
                {recursos.length > 3 && (
                  <Link className="inicio-enlace" href="/recursos">
                    Ver los {recursos.length} recursos <ArrowUpRight size={15} />
                  </Link>
                )}
              </header>
              <div className="resource-grid">
                {recursos.slice(0, 3).map((item) => (
                  <ResourceCard key={item.id} item={item} />
                ))}
              </div>
            </div>
          </section>
        )}

        <section id="nosotros" className="inicio-mision">
          <div className="inicio-ancho mision-grid">
            <TituloBanner
              className="tb-foto"
              lineas={[[{ t: 'Palabras' }], [{ t: 'que dan', chico: true }, { t: 'vida', hueco: true }]]}
            />
            <p className="mision-frase">
              Palabras de Vida nace para compartir el mensaje de Jesús de una manera cercana,
              relevante y transformadora.
            </p>
            <p className="mision-texto">
              Somos una comunidad que cree en la esperanza, en las segundas oportunidades y en el
              poder de caminar juntos. Si llegaste hasta aquí, también hay un lugar para ti.
            </p>
          </div>
        </section>

        <SiteFooter />
      </main>
    </PlayerProvider>
  )
}
