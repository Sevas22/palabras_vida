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

/** A mano y no con Intl: servidor y navegador deben escribir exactamente lo mismo. */
export const pesos = (n: number) => `$${String(n).replace(/\B(?=(\d{3})+$)/g, '.')}`

/** Las lee la página, y también Google y los asistentes de IA (lib/seo, llms.txt). */
export const PREGUNTAS: {
  pregunta: string
  respuesta: string
  /** Lo que leen Google y la IA, si debe ser distinto. */
  paraBuscadores?: string
  enlace?: { texto: string; href: string }
}[] = [
  {
    pregunta: '¿Cómo es la escuela?',
    respuesta:
      'Es virtual, por Google Meet. Tienes una clase por semana, siempre el mismo día y a la misma hora, de 45 minutos.',
  },
  {
    pregunta: '¿Cuántas clases son?',
    respuesta:
      'Cada escuela tiene 6 módulos de 6 clases: 36 clases en total. Cada módulo dura 6 semanas y la escuela completa, unos 8 meses.',
  },
  {
    pregunta: '¿Cuánto cuesta?',
    respuesta: `El aporte es de ${pesos(APORTE.modulo)} por módulo o ${pesos(APORTE.clase)} por clase. Lo envías a la llave Bre-B ${APORTE.llave}, a nombre de ${APORTE.titular}.`,
    // Sin la llave: si un día cambia, un asistente podría seguir dando la vieja.
    paraBuscadores: `El aporte es de ${pesos(APORTE.modulo)} por módulo o ${pesos(APORTE.clase)} por clase. Los datos de pago están en la página de la escuela.`,
  },
  {
    pregunta: '¿Me puedo inscribir en más de una escuela?',
    respuesta:
      'Sí. Las del lunes y las del viernes van en horarios distintos, así que puedes tomar una el lunes y otra el viernes. Si te inscribes en Predicadores, Líderes de Célula o Alcance, los módulos de la Escuela de Líderes vienen incluidos.',
  },
  {
    pregunta: 'Ya empezaron las clases, ¿todavía puedo entrar?',
    respuesta: 'Sí. Inscríbete y te ubicamos en el módulo que corresponde.',
  },
  {
    pregunta: '¿Qué necesito para las clases?',
    respuesta:
      'Un celular o un computador con internet y la aplicación de Google Meet. Antes de cada clase recibes el enlace para entrar.',
  },
  {
    pregunta: '¿Dónde recibo los enlaces y las novedades?',
    respuesta: 'En el canal oficial de WhatsApp de FORMA.',
    enlace: { texto: 'Unirme al canal', href: CANAL_WHATSAPP },
  },
  {
    pregunta: '¿Recibo algún certificado?',
    respuesta: 'Sí. MZ Formación certifica a quien termina la escuela.',
  },
]

/** "lideres,alcance" → los slugs que existen, sin repetir. Lo que no exista se ignora. */
export function leerEscuelas(valor: string | string[] | undefined | null): SlugEscuela[] {
  const pedidas = String(Array.isArray(valor) ? valor[0] : (valor ?? '')).split(',')
  return ESCUELAS.filter((e) => pedidas.includes(e.slug)).map((e) => e.slug)
}

/** Le agrega las escuelas elegidas a una ruta, si hay alguna. */
export function conEscuelas(ruta: string, slugs: readonly string[]) {
  return slugs.length ? `${ruta}?escuelas=${slugs.join(',')}` : ruta
}
