/**
 * Lo que cuenta la página de la escuela: horarios, plan de estudios, aporte y
 * preguntas. Es información para quien todavía no se inscribe; las clases
 * reales y los precios de cada promoción viven en la base (panel → Cursos).
 *
 * Aquí no se importa nada del servidor: lo usa también el navegador.
 */

export type SlugEscuela = 'lideres' | 'predicadores' | 'lideres-celula' | 'alcance'

export type EscuelaLanding = {
  slug: SlugEscuela
  nombre: string
  color: string
  /** Texto encima de ese color, para que se lea. */
  sobre: string
  dia: 'Lunes' | 'Viernes'
  hora: string
  para: string
  modulos: string[]
}

export const ESCUELAS: EscuelaLanding[] = [
  {
    slug: 'lideres',
    nombre: 'Líderes',
    color: '#25A7AA',
    sobre: '#161616',
    dia: 'Lunes',
    hora: '7:30 a 8:15 p. m.',
    para: 'Para todos los líderes de la iglesia, de cualquier ministerio o comité. Forma el carácter, la vida espiritual y la manera de servir del líder.',
    modulos: [
      'El llamado y la identidad del líder',
      'La vida espiritual y la doctrina del líder',
      'Carácter e integridad',
      'La visión y la unidad de la iglesia',
      'Liderazgo práctico',
      'Formar a otros',
    ],
  },
  {
    slug: 'predicadores',
    nombre: 'Predicadores',
    color: '#E8622C',
    sobre: '#161616',
    dia: 'Lunes',
    hora: '8:30 a 9:15 p. m.',
    para: 'Para quienes transmiten la Palabra a través de la predicación y quieren llevarla para edificación de la iglesia.',
    modulos: [
      'El llamado y la vida del predicador',
      'El mensaje que predicamos',
      'Estudiar la Biblia',
      'Preparar el sermón',
      'Predicar con el poder del Espíritu',
      'Predicar en cada lugar',
    ],
  },
  {
    slug: 'lideres-celula',
    nombre: 'Líderes de Célula',
    color: '#F0B43C',
    sobre: '#161616',
    dia: 'Viernes',
    hora: '7:30 a 8:15 p. m.',
    para: 'Para los líderes que enseñan el discipulado en los grupos celulares.',
    modulos: [
      'La iglesia en las casas',
      'El corazón del líder de célula',
      'Dirigir y enseñar en la célula',
      'Ganar almas desde la célula',
      'Cuidar a las personas',
      'Multiplicar la célula',
    ],
  },
  {
    slug: 'alcance',
    nombre: 'Alcance',
    color: '#D2365A',
    sobre: '#FFFFFF',
    dia: 'Viernes',
    hora: '8:30 a 9:15 p. m.',
    para: 'Para evangelistas. Formación para cada etapa de crecimiento en el evangelio, desde la célula hasta la consolidación.',
    modulos: [
      'El llamado a alcanzar',
      'El corazón del evangelista',
      'El mensaje que anunciamos',
      'Cómo evangelizar',
      'Del alcance al discípulo',
      'Discipular para multiplicar',
    ],
  },
]

export const APORTE = {
  modulo: 50_000,
  clase: 10_000,
  llave: '0078384658',
  titular: 'Ipuc Mazurén',
}

export const WHATSAPP_VISIBLE = '350 268 3239'
export const WHATSAPP_SOPORTE =
  'https://wa.me/573502683239?text=Hola%2C%20env%C3%ADo%20el%20soporte%20de%20pago%20de%20FORMA'
export const CANAL_WHATSAPP = 'https://whatsapp.com/channel/0029Vb9XdhIJJhzUxbslrc0d'

/** "lideres,alcance" → los slugs que existen, sin repetir. Lo que no exista se ignora. */
export function leerEscuelas(valor: string | string[] | undefined | null): SlugEscuela[] {
  const pedidas = String(Array.isArray(valor) ? valor[0] : (valor ?? '')).split(',')
  return ESCUELAS.filter((e) => pedidas.includes(e.slug)).map((e) => e.slug)
}

/** Le agrega las escuelas elegidas a una ruta, si hay alguna. */
export function conEscuelas(ruta: string, slugs: readonly string[]) {
  return slugs.length ? `${ruta}?escuelas=${slugs.join(',')}` : ruta
}
