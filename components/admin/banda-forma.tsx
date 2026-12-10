import Marca from '@/components/marca'

/**
 * La franja con la identidad de FORMA que encabeza las secciones de la
 * escuela en el panel (Estudiantes y Escuela): fondo negro con grano, el logo
 * y los brochazos en los bordes. Lo que va dentro —cifras, avisos— llega
 * como children.
 */
export default function BandaForma({
  titulo,
  texto,
  children,
}: {
  titulo: string
  texto?: string
  children?: React.ReactNode
}) {
  return (
    <section className="banda-forma">
      <Marca forma="trazo-a" color="var(--agua)" className="banda-forma-trazo-1" />
      <Marca forma="salpicadura-a" color="var(--naranja)" className="banda-forma-gotas" />
      <Marca forma="trazo-b" color="var(--naranja)" className="banda-forma-trazo-2" />

      <div className="banda-forma-cabeza">
        <img src="/marca/forma-horizontal.svg" alt="FORMA" className="banda-forma-logo" />
        <div>
          <p className="banda-forma-capsula">Escuela de Formación Mazurén</p>
          <h2>{titulo}</h2>
          {texto && <p className="banda-forma-texto">{texto}</p>}
        </div>
      </div>

      {children && <div className="banda-forma-cuerpo">{children}</div>}
    </section>
  )
}
