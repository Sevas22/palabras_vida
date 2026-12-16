'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowDown, ArrowRight, Check, Copy, MessageCircle, Plus, Radio } from 'lucide-react'
import {
  APORTE,
  CANAL_WHATSAPP,
  ESCUELAS,
  WHATSAPP_SOPORTE,
  WHATSAPP_VISIBLE,
  conEscuelas,
  type SlugEscuela,
} from '@/lib/forma-contenido'

/** A mano y no con Intl: servidor y navegador deben escribir exactamente lo mismo. */
const pesos = (n: number) => `$${String(n).replace(/\B(?=(\d{3})+$)/g, '.')}`
const color = (c: string, sobre = '#161616') =>
  ({ '--escuela': c, '--sobre': sobre }) as React.CSSProperties

const CIFRAS = [
  ['4', 'escuelas'],
  ['6', 'módulos por escuela'],
  ['36', 'clases en cada una'],
  ['45', 'minutos, una vez por semana'],
]

const PASOS = [
  ['Crea tu cuenta', 'Con tu nombre, tu correo y tu celular.'],
  ['Elige tus escuelas', 'Una o varias, en la misma inscripción.'],
  ['Envía tu aporte', 'Desde tu banco, y subes la foto del comprobante.'],
  ['Empieza a estudiar', 'Confirmamos tu aporte y se abre tu aula.'],
]

const PREGUNTAS: [string, React.ReactNode][] = [
  [
    '¿Cómo es la escuela?',
    'Es virtual, por Google Meet. Tienes una clase por semana, siempre el mismo día y a la misma hora, de 45 minutos.',
  ],
  [
    '¿Cuántas clases son?',
    'Cada escuela tiene 6 módulos de 6 clases: 36 clases en total. Cada módulo dura 6 semanas y la escuela completa, unos 8 meses.',
  ],
  [
    '¿Cuánto cuesta?',
    `El aporte es de ${pesos(APORTE.modulo)} por módulo o ${pesos(APORTE.clase)} por clase. Lo envías a la llave Bre-B ${APORTE.llave}, a nombre de ${APORTE.titular}.`,
  ],
  [
    '¿Me puedo inscribir en más de una escuela?',
    'Sí. Las del lunes y las del viernes van en horarios distintos, así que puedes tomar una el lunes y otra el viernes. Si te inscribes en Predicadores, Líderes de Célula o Alcance, los módulos de la Escuela de Líderes vienen incluidos.',
  ],
  [
    'Ya empezaron las clases, ¿todavía puedo entrar?',
    'Sí. Inscríbete y te ubicamos en el módulo que corresponde.',
  ],
  [
    '¿Qué necesito para las clases?',
    'Un celular o un computador con internet y la aplicación de Google Meet. Antes de cada clase recibes el enlace para entrar.',
  ],
  [
    '¿Dónde recibo los enlaces y las novedades?',
    <>
      En el canal oficial de WhatsApp de FORMA.{' '}
      <a href={CANAL_WHATSAPP} target="_blank" rel="noreferrer">
        Unirme al canal
      </a>
    </>,
  ],
  ['¿Recibo algún certificado?', 'Sí. MZ Formación certifica a quien termina la escuela.'],
]

/**
 * La página de la escuela.
 *
 * Se pinta del color de la escuela que la persona mira: los brochazos de la
 * portada, el trazo grande y los botones. Mientras no elige ninguna, quedan
 * el aguamarina y el naranja de la marca.
 */
export default function Landing({ conSesion, inicial }: { conSesion: boolean; inicial?: SlugEscuela }) {
  const [elegida, setElegida] = useState<SlugEscuela | null>(inicial ?? null)
  const [plan, setPlan] = useState<SlugEscuela[]>([])
  const [porClase, setPorClase] = useState(false)
  const [copiada, setCopiada] = useState<'si' | 'no' | null>(null)
  const [barra, setBarra] = useState(false)
  const portada = useRef<HTMLElement>(null)
  const cierre = useRef<HTMLElement>(null)
  const pestanas = useRef<(HTMLButtonElement | null)[]>([])

  const activa = ESCUELAS.find((e) => e.slug === elegida) ?? ESCUELAS[0]
  const inscribir = (slugs: readonly string[]) =>
    conEscuelas(conSesion ? '/forma/inscripcion' : '/forma/registro', slugs)

  // En el celular, el botón de inscribirse acompaña entre la portada y el cierre.
  useEffect(() => {
    const visibles = new Set<Element>()
    const observador = new IntersectionObserver((cambios) => {
      for (const c of cambios) {
        if (c.isIntersecting) visibles.add(c.target)
        else visibles.delete(c.target)
      }
      setBarra(visibles.size === 0)
    })
    for (const r of [portada, cierre]) if (r.current) observador.observe(r.current)
    return () => observador.disconnect()
  }, [])

  const conTeclado = (evento: React.KeyboardEvent, indice: number) => {
    const paso = { ArrowRight: 1, ArrowLeft: -1 }[evento.key]
    if (!paso) return
    evento.preventDefault()
    const siguiente = (indice + paso + ESCUELAS.length) % ESCUELAS.length
    setElegida(ESCUELAS[siguiente].slug)
    pestanas.current[siguiente]?.focus()
  }

  const alternar = (slug: SlugEscuela) =>
    setPlan((p) => (p.includes(slug) ? p.filter((s) => s !== slug) : [...p, slug]))

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(APORTE.llave)
      setCopiada('si')
    } catch {
      setCopiada('no')
    }
    setTimeout(() => setCopiada(null), 3000)
  }

  const enPlan = ESCUELAS.filter((e) => plan.includes(e.slug))
  // Con cualquiera de las otras tres, los módulos de Líderes van incluidos.
  const lideresIncluida = enPlan.some((e) => e.slug !== 'lideres')
  const seCobran = enPlan.filter((e) => e.slug !== 'lideres' || !lideresIncluida)
  const valor = porClase ? APORTE.clase : APORTE.modulo

  /** Lo que la persona ya dejó elegido, para no preguntárselo otra vez. */
  const suyas = plan.length ? plan : elegida ? [elegida] : []

  return (
    <div
      className="fl"
      style={
        {
          '--tinta-a': elegida ? activa.color : '#25A7AA',
          '--tinta-b': elegida ? activa.color : '#E8622C',
        } as React.CSSProperties
      }
    >
      <section className="fl-portada" ref={portada}>
        <span className="fl-brocha es-a" aria-hidden />
        <span className="fl-brocha es-b" aria-hidden />

        <div className="forma-wrap fl-portada-caja">
          <img className="fl-logo" src="/marca/forma-vertical.svg" alt="FORMA" />
          <p className="forma-capsula">Escuela de Formación Mazurén</p>
          <h1>
            Hasta que Cristo <br />
            sea <span className="fl-subrayado">formado</span>
          </h1>
          <p className="fl-verso">
            «Hijitos míos, por quienes vuelvo a sufrir dolores de parto, hasta que Cristo sea formado
            en vosotros». <b>Gálatas 4:19</b>
          </p>

          <div className="fl-acciones">
            <Link className="fl-boton" href={inscribir(elegida ? [elegida] : [])}>
              {elegida ? `Inscribirme en ${activa.nombre}` : 'Inscribirme'}
              <ArrowRight size={19} aria-hidden />
            </Link>
            <a className="fl-boton es-borde" href="#escuelas">
              Ver qué se estudia <ArrowDown size={19} aria-hidden />
            </a>
          </div>

          <div className="fl-elige">
            <p id="fl-elige">¿Dónde quieres servir?</p>
            <div role="group" aria-labelledby="fl-elige">
              {ESCUELAS.map((e) => (
                <button
                  key={e.slug}
                  type="button"
                  aria-pressed={elegida === e.slug}
                  style={color(e.color, e.sobre)}
                  onClick={() => setElegida(elegida === e.slug ? null : e.slug)}
                >
                  {e.nombre}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="fl-datos" aria-label="La escuela en cifras">
        <dl className="forma-wrap">
          {CIFRAS.map(([numero, texto], i) => (
            <div key={texto} style={color(ESCUELAS[i].color)}>
              <dt>{texto}</dt>
              <dd>{numero}</dd>
            </div>
          ))}
        </dl>
        <p className="forma-wrap">
          Clases virtuales en vivo por Google Meet, siempre el mismo día y a la misma hora. Cada módulo
          dura 6 semanas y cada escuela, unos 8 meses.
        </p>
      </section>

      <section id="escuelas" className="fl-escuelas" style={color(activa.color, activa.sobre)}>
        <div className="forma-wrap">
          <h2>Escoge tu escuela</h2>

          <div className="fl-pestanas" role="tablist" aria-label="Las cuatro escuelas">
            {ESCUELAS.map((e, i) => (
              <button
                key={e.slug}
                ref={(nodo) => {
                  pestanas.current[i] = nodo
                }}
                type="button"
                role="tab"
                id={`tab-${e.slug}`}
                aria-controls="fl-panel"
                aria-selected={activa.slug === e.slug}
                tabIndex={activa.slug === e.slug ? 0 : -1}
                style={color(e.color, e.sobre)}
                onClick={() => setElegida(e.slug)}
                onKeyDown={(evento) => conTeclado(evento, i)}
              >
                <strong>{e.nombre}</strong>
                <small>{e.dia}</small>
              </button>
            ))}
          </div>
        </div>

        {/* La key hace que el trazo se vuelva a pintar con cada escuela. */}
        <div id="fl-panel" role="tabpanel" aria-labelledby={`tab-${activa.slug}`} key={activa.slug}>
          <div className="fl-trazo">
            <span className="fl-trazo-pintura" aria-hidden />
            <div className="forma-wrap">
              <h3>{activa.nombre}</h3>
              <p>
                {activa.dia}, {activa.hora}
              </p>
            </div>
          </div>

          <div className="forma-wrap fl-escuela">
            <div className="fl-escuela-para">
              <p>{activa.para}</p>
              {activa.slug !== 'lideres' && (
                <p className="fl-incluye">
                  <Check size={19} aria-hidden /> Incluye los módulos de la Escuela de Líderes.
                </p>
              )}
              <Link className="fl-boton es-escuela" href={inscribir([activa.slug])}>
                Inscribirme en {activa.nombre} <ArrowRight size={19} aria-hidden />
              </Link>
            </div>

            <div>
              <h4>Lo que vas a estudiar</h4>
              <ol className="fl-ruta">
                {activa.modulos.map((modulo, i) => (
                  <li key={modulo} style={{ '--i': i } as React.CSSProperties}>
                    <span>{modulo}</span>
                    <small>6 clases</small>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </section>

      <section id="semana" className="fl-semana">
        <div className="forma-wrap">
          <h2>Arma tu semana</h2>
          <p className="fl-intro">
            Toca las clases que quieres tomar y mira cómo quedan tus horarios y tu aporte.
          </p>

          <div className="fl-semana-grid">
            <div className="fl-dias">
              {(['Lunes', 'Viernes'] as const).map((dia) => (
                <fieldset key={dia}>
                  <legend>{dia}</legend>
                  {ESCUELAS.filter((e) => e.dia === dia).map((e) => (
                    <label key={e.slug} style={color(e.color, e.sobre)}>
                      <input
                        type="checkbox"
                        checked={plan.includes(e.slug)}
                        onChange={() => alternar(e.slug)}
                      />
                      <span>
                        <strong>{e.nombre}</strong>
                        {e.hora}
                      </span>
                      <i aria-hidden>
                        {plan.includes(e.slug) ? <Check size={22} strokeWidth={3} /> : <Plus size={22} />}
                      </i>
                    </label>
                  ))}
                </fieldset>
              ))}
            </div>

            <div className="fl-plan" aria-live="polite">
              {enPlan.length === 0 ? (
                <>
                  <h3>Tu plan</h3>
                  <p>Todavía no has elegido clases. Puedes tomar una el lunes y otra el viernes.</p>
                </>
              ) : (
                <>
                  <h3>
                    {enPlan.length === 1 ? 'Una clase por semana' : `${enPlan.length} clases por semana`}
                  </h3>
                  <ul>
                    {enPlan.map((e) => (
                      <li key={e.slug} style={color(e.color)}>
                        <span>{e.nombre}</span>
                        <b>{seCobran.includes(e) ? pesos(valor) : 'Incluida'}</b>
                      </li>
                    ))}
                  </ul>
                  {lideresIncluida && !plan.includes('lideres') && (
                    <p>Los módulos de la Escuela de Líderes también vienen incluidos.</p>
                  )}

                  <div className="fl-modo" role="group" aria-label="Cómo quieres aportar">
                    <button type="button" aria-pressed={!porClase} onClick={() => setPorClase(false)}>
                      Por módulo
                    </button>
                    <button type="button" aria-pressed={porClase} onClick={() => setPorClase(true)}>
                      Por clase
                    </button>
                  </div>

                  <p className="fl-total">
                    <strong>{pesos(seCobran.length * valor)}</strong>
                    {porClase ? 'cada semana' : 'cada 6 semanas'}
                  </p>

                  <Link className="fl-boton" href={inscribir(plan)}>
                    {plan.length === 1 ? 'Inscribirme' : `Inscribirme en las ${plan.length}`}
                    <ArrowRight size={19} aria-hidden />
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      <section id="como-funciona" className="fl-pasos">
        <div className="forma-wrap">
          <h2>De la inscripción al aula</h2>
          <ol>
            {PASOS.map(([titulo, texto], i) => (
              <li key={titulo} style={color(ESCUELAS[i].color)}>
                <h3>{titulo}</h3>
                <p>{texto}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="aporte" className="fl-aporte">
        <span className="fl-brocha es-b" aria-hidden />
        <div className="forma-wrap fl-aporte-grid">
          <div>
            <h2>Tu aporte</h2>
            <p className="fl-intro">Puedes aportar por módulo completo o por clase.</p>
            <dl className="fl-precios">
              <div>
                <dt>Por módulo, con sus 6 clases</dt>
                <dd>{pesos(APORTE.modulo)}</dd>
              </div>
              <div>
                <dt>Por clase</dt>
                <dd>{pesos(APORTE.clase)}</dd>
              </div>
            </dl>
          </div>

          <div className="fl-llave">
            <p>Llave Bre-B, a nombre de {APORTE.titular}</p>
            <button type="button" onClick={copiar} aria-label={`Copiar la llave ${APORTE.llave}`}>
              <span>{APORTE.llave}</span>
              {copiada === 'si' ? <Check size={26} aria-hidden /> : <Copy size={24} aria-hidden />}
            </button>
            <p className="fl-copiada" role="status">
              {copiada === 'si'
                ? 'Copiada. Pégala en la app de tu banco.'
                : copiada === 'no'
                  ? 'No se pudo copiar. Escríbela en la app de tu banco.'
                  : 'Toca el número para copiarlo.'}
            </p>
            <p>
              Sube la foto del comprobante al inscribirte. Si prefieres, mándala al WhatsApp{' '}
              {WHATSAPP_VISIBLE} con tu nombre y la escuela.
            </p>
            <a className="fl-boton es-whatsapp" href={WHATSAPP_SOPORTE} target="_blank" rel="noreferrer">
              <MessageCircle size={20} aria-hidden /> Enviar soporte por WhatsApp
            </a>
          </div>
        </div>
      </section>

      <section className="fl-canal">
        <div className="forma-wrap">
          <Radio size={44} aria-hidden />
          <div>
            <h2>Canal oficial de WhatsApp</h2>
            <p>
              Ahí publicamos los horarios, los enlaces de las clases, los materiales y los avisos
              importantes.
            </p>
          </div>
          <a className="fl-boton es-whatsapp" href={CANAL_WHATSAPP} target="_blank" rel="noreferrer">
            Unirme al canal
          </a>
        </div>
      </section>

      <section id="preguntas" className="fl-preguntas">
        <div className="forma-wrap">
          <h2>Preguntas frecuentes</h2>
          <div>
            {PREGUNTAS.map(([pregunta, respuesta]) => (
              <details key={pregunta} name="preguntas">
                <summary>
                  {pregunta} <Plus size={22} aria-hidden />
                </summary>
                <p>{respuesta}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="fl-cierre" ref={cierre}>
        <span className="fl-brocha es-a" aria-hidden />
        <span className="fl-brocha es-b" aria-hidden />
        <div className="forma-wrap">
          <h2>Tu proceso empieza hoy</h2>
          <div className="fl-acciones">
            <Link className="fl-boton" href={inscribir(suyas)}>
              Inscribirme <ArrowRight size={19} aria-hidden />
            </Link>
            {!conSesion && (
              <Link className="fl-boton es-borde" href="/forma/entrar">
                Ya tengo cuenta
              </Link>
            )}
          </div>
        </div>
      </section>

      <div className={`fl-barra${barra ? ' es-visible' : ''}`} inert={!barra}>
        <Link className="fl-boton" href={inscribir(suyas)}>
          {suyas.length > 1
            ? `Inscribirme en ${suyas.length} escuelas`
            : suyas.length === 1
              ? `Inscribirme en ${ESCUELAS.find((e) => e.slug === suyas[0])?.nombre}`
              : 'Inscribirme'}
          <ArrowRight size={19} aria-hidden />
        </Link>
      </div>
    </div>
  )
}
