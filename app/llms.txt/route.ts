import { ESCUELAS, PREGUNTAS } from '@/lib/forma-contenido'
import { getPublishedResources, getSecciones } from '@/lib/queries'
import { TIKTOK, YOUTUBE } from '@/lib/seo'
import { SITIO } from '@/lib/sitio'

export const revalidate = 3600

/** Resumen del sitio en texto simple, para los asistentes de IA. */
export async function GET() {
  const [secciones, recursos] = await Promise.all([getSecciones(), getPublishedResources(50)])
  const lecturas = recursos.filter((r) => r.kind === 'texto')

  const texto = `# Palabras de Vida

> Comunidad cristiana que comparte el mensaje de Jesús con prédicas, conversaciones, oración en vivo y formación para servir. Sitio en español, de Colombia.

## Espacios
${secciones.map((s) => `- [${s.nombre}](${SITIO}${s.href}): ${s.descripcion || s.lema}`).join('\n')}

## Antes del Alba
Oración de la mañana en vivo por TikTok con el pastor Diego Sierra, de lunes a viernes a las 5:00 a. m., hora de Colombia: ${TIKTOK}

## FORMA, Escuela de Formación Mazurén
Escuela virtual de IPUC Mazurén con cuatro escuelas: ${SITIO}/forma

${ESCUELAS.map((e) => `### Escuela de ${e.nombre}\n${e.para}\nHorario: ${e.dia}, ${e.hora}, hora de Colombia.\nMódulos: ${e.modulos.join('; ')}.`).join('\n\n')}

### Preguntas frecuentes
${PREGUNTAS.map((p) => `- ${p.pregunta} ${p.paraBuscadores ?? p.respuesta}`).join('\n')}

Inscripciones: ${SITIO}/forma/registro
${lecturas.length ? `\n## Lecturas\n${lecturas.map((r) => `- [${r.title}](${SITIO}/recursos/${r.slug})${r.description ? `: ${r.description}` : ''}`).join('\n')}\n` : ''}
## Canales oficiales
- YouTube: ${YOUTUBE}
- TikTok: ${TIKTOK}
`
  return new Response(texto, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
}
