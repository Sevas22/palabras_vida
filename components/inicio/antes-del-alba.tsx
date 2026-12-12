import { ArrowUpRight } from 'lucide-react'
import AlbaEstado from './alba-estado'

const TIKTOK = 'https://www.tiktok.com/@pastordiegosierra'

/**
 * Antes del Alba: la oración en vivo de cada mañana. El banner es ancho y
 * en celular su letra pequeña no se lee, así que el horario va también en
 * texto debajo, y en pantallas angostas la imagen se recorta al título.
 */
export default function AntesDelAlba() {
  return (
    <section className="inicio-alba" aria-labelledby="alba-titulo">
      <div className="inicio-ancho">
        <a className="alba-tarjeta" href={TIKTOK} target="_blank" rel="noreferrer">
          <img
            src="/banners/antes-del-alba.webp"
            alt="Antes del Alba, oración de la mañana en vivo por TikTok con el pastor Diego Sierra. Lunes a viernes, 5:00 a.m., hora de Colombia. Marcos 1:35."
            width={1707}
            height={282}
          />
          <span className="alba-pie">
            <span className="alba-texto">
              <AlbaEstado />
              <span>
                <strong id="alba-titulo">Antes del Alba</strong> Oración de la mañana con el pastor Diego
                Sierra, en vivo por TikTok.
              </span>
            </span>
            <span className="alba-ir">
              Orar en TikTok <ArrowUpRight size={16} />
            </span>
          </span>
        </a>
      </div>
    </section>
  )
}
