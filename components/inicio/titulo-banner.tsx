/**
 * Titulares a la manera del banner de Antes del Alba: palabras grandes y
 * condensadas, unas llenas y otras huecas, unidas por una palabra pequeña
 * subrayada en oro ("ANTES del ALBA").
 *
 *   <TituloBanner como="h2" lineas={[
 *     [{ t: 'Lo' }, { t: 'más', chico: true }, { t: 'reciente', hueco: true }],
 *   ]} />
 */
type Pieza = { t: string; hueco?: boolean; chico?: boolean; menor?: boolean }

export default function TituloBanner({
  lineas,
  como: Etiqueta = 'h2',
  className = '',
  id,
}: {
  lineas: Pieza[][]
  como?: 'h1' | 'h2' | 'h3'
  className?: string
  id?: string
}) {
  // Lo que lee un lector de pantalla: la frase corrida, sin la escenografía.
  const frase = lineas.map((l) => l.map((p) => p.t).join(' ')).join(' ')

  return (
    <Etiqueta className={`tb ${className}`} id={id} aria-label={frase}>
      {lineas.map((linea, i) => (
        <span className="tb-linea" key={i} aria-hidden="true">
          {linea.map((p, j) => (
            <span
              key={j}
              className={p.chico ? 'tb-chico' : `tb-grande${p.hueco ? ' tb-hueco' : ''}${p.menor ? ' tb-menor' : ''}`}
            >
              {p.t}
            </span>
          ))}
        </span>
      ))}
    </Etiqueta>
  )
}
