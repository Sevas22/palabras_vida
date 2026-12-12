'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, Copy, RotateCcw, Send } from 'lucide-react'

/**
 * La cajita de promesas: la de las abuelas, la que está en la mesa de la
 * sala. Se saca una tarjeta y ahí está la palabra para hoy.
 *
 * Es el corazón del home: "Hay una palabra para ti" deja de ser una frase y
 * se vuelve algo que la persona hace. Los versículos son Reina-Valera 1960.
 */
const PROMESAS: { texto: string; cita: string }[] = [
  { texto: 'Lámpara es a mis pies tu palabra, y lumbrera a mi camino.', cita: 'Salmo 119:105' },
  { texto: 'No temas, porque yo estoy contigo; no desmayes, porque yo soy tu Dios que te esfuerzo; siempre te ayudaré, siempre te sustentaré con la diestra de mi justicia.', cita: 'Isaías 41:10' },
  { texto: 'Porque yo sé los pensamientos que tengo acerca de vosotros, dice Jehová, pensamientos de paz, y no de mal, para daros el fin que esperáis.', cita: 'Jeremías 29:11' },
  { texto: 'Venid a mí todos los que estáis trabajados y cargados, y yo os haré descansar.', cita: 'Mateo 11:28' },
  { texto: 'Dios es nuestro amparo y fortaleza, nuestro pronto auxilio en las tribulaciones.', cita: 'Salmo 46:1' },
  { texto: 'Mira que te mando que te esfuerces y seas valiente; no temas ni desmayes, porque Jehová tu Dios estará contigo en dondequiera que vayas.', cita: 'Josué 1:9' },
  { texto: 'Por la misericordia de Jehová no hemos sido consumidos, porque nunca decayeron sus misericordias. Nuevas son cada mañana; grande es tu fidelidad.', cita: 'Lamentaciones 3:22-23' },
  { texto: 'Jehová es mi pastor; nada me faltará.', cita: 'Salmo 23:1' },
  { texto: 'Fíate de Jehová de todo tu corazón, y no te apoyes en tu propia prudencia. Reconócelo en todos tus caminos, y él enderezará tus veredas.', cita: 'Proverbios 3:5-6' },
  { texto: 'Pero los que esperan a Jehová tendrán nuevas fuerzas; levantarán alas como las águilas; correrán, y no se cansarán; caminarán, y no se fatigarán.', cita: 'Isaías 40:31' },
  { texto: 'Cercano está Jehová a los quebrantados de corazón; y salva a los contritos de espíritu.', cita: 'Salmo 34:18' },
  { texto: 'La paz os dejo, mi paz os doy; yo no os la doy como el mundo la da. No se turbe vuestro corazón, ni tenga miedo.', cita: 'Juan 14:27' },
  { texto: 'Bástate mi gracia; porque mi poder se perfecciona en la debilidad.', cita: '2 Corintios 12:9' },
  { texto: 'Jehová está en medio de ti, poderoso, él salvará; se gozará sobre ti con alegría, callará de amor, se regocijará sobre ti con cánticos.', cita: 'Sofonías 3:17' },
  { texto: 'Y sabemos que a los que aman a Dios, todas las cosas les ayudan a bien, esto es, a los que conforme a su propósito son llamados.', cita: 'Romanos 8:28' },
  { texto: 'Todo lo puedo en Cristo que me fortalece.', cita: 'Filipenses 4:13' },
]

type Estado = 'en-caja' | 'abierta' | 'guardando'

export default function Promesas() {
  const [estado, setEstado] = useState<Estado>('en-caja')
  const [indice, setIndice] = useState(0)
  const [copiada, setCopiada] = useState(false)
  const caja = useRef<HTMLDivElement>(null)
  const vistas = useRef<number[]>([])

  // La que sale no repite las últimas que ya salieron.
  const elegir = () => {
    const libres = PROMESAS.map((_, i) => i).filter((i) => !vistas.current.includes(i))
    const nueva = libres[Math.floor(Math.random() * libres.length)]
    vistas.current = [...vistas.current, nueva].slice(-(PROMESAS.length - 1))
    return nueva
  }

  const sacar = () => {
    setCopiada(false)
    if (estado === 'en-caja') {
      setIndice(elegir())
      setEstado('abierta')
      return
    }
    // Primero vuelve a la caja, luego sale la siguiente.
    setEstado('guardando')
    window.setTimeout(() => {
      setIndice(elegir())
      setEstado('abierta')
    }, 520)
  }

  // La caja se inclina un poco hacia el puntero.
  useEffect(() => {
    const el = caja.current
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce), (hover: none)').matches) return
    const mover = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      const x = (e.clientX - r.left) / r.width - 0.5
      const y = (e.clientY - r.top) / r.height - 0.5
      el.style.setProperty('--giro-x', `${(-y * 7).toFixed(2)}deg`)
      el.style.setProperty('--giro-y', `${(x * 9).toFixed(2)}deg`)
    }
    const soltar = () => {
      el.style.setProperty('--giro-x', '0deg')
      el.style.setProperty('--giro-y', '0deg')
    }
    const zona = el.parentElement!
    zona.addEventListener('pointermove', mover)
    zona.addEventListener('pointerleave', soltar)
    return () => {
      zona.removeEventListener('pointermove', mover)
      zona.removeEventListener('pointerleave', soltar)
    }
  }, [])

  const promesa = PROMESAS[indice]
  const textoCompartir = `"${promesa.texto}" ${promesa.cita}\n\nSaqué esta promesa en palabrasdevida.co`

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(textoCompartir)
      setCopiada(true)
    } catch {
      setCopiada(false)
    }
  }

  return (
    <div className="promesas">
      <div className={`promesas-caja estado-${estado}`} ref={caja}>
        {/* El mazo: tres dorsos asomando por la boca de la caja. */}
        <span className="promesa-dorso dorso-1" aria-hidden="true" />
        <span className="promesa-dorso dorso-2" aria-hidden="true" />

        <div className="promesa-tarjeta" aria-hidden={estado === 'en-caja'}>
          <div className={`promesa-cara${promesa.texto.length > 110 ? ' es-larga' : ''}`}>
            <blockquote>
              <p>{promesa.texto}</p>
              <footer>{promesa.cita}</footer>
            </blockquote>
          </div>
          <div className="promesa-dorso promesa-dorso-tarjeta" />
        </div>

        <div className="promesas-frente" aria-hidden="true">
          <Corona />
          <span>Promesas</span>
        </div>
      </div>

      <div className="promesas-acciones" aria-live="polite">
        <button type="button" className="inicio-boton inicio-boton-oro" onClick={sacar}>
          {estado === 'en-caja' ? (
            'Sacar una promesa'
          ) : (
            <>
              <RotateCcw size={16} /> Sacar otra
            </>
          )}
        </button>

        {estado === 'abierta' && (
          <>
            <a
              className="inicio-boton inicio-boton-vidrio"
              href={`https://wa.me/?text=${encodeURIComponent(textoCompartir)}`}
              target="_blank"
              rel="noreferrer"
            >
              <Send size={15} /> Enviar por WhatsApp
            </a>
            <button type="button" className="inicio-icono" onClick={copiar} aria-label="Copiar la promesa">
              {copiada ? <Check size={16} /> : <Copy size={16} />}
            </button>
          </>
        )}
        <span className="sr-only">{estado === 'abierta' ? `${promesa.texto} ${promesa.cita}` : ''}</span>
      </div>
    </div>
  )
}

/** La corona del logo, dibujada a línea. */
function Corona() {
  return (
    <svg viewBox="0 0 48 30" width="34" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
      <path d="M5 24 3 7l11 9 10-13 10 13 11-9-2 17Z" />
      <path d="M6 28h36" />
      <circle cx="3" cy="7" r="1.6" fill="currentColor" />
      <circle cx="24" cy="3" r="1.6" fill="currentColor" />
      <circle cx="45" cy="7" r="1.6" fill="currentColor" />
    </svg>
  )
}
