/** Datos estructurados para Google y los buscadores con IA. No se ven en la página. */
export default function DatosEstructurados({ datos }: { datos: object[] }) {
  // El "<" se escapa: un título escrito en el panel no puede cerrar el script.
  const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': datos }).replace(/</g, '\\u003c')
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />
}
