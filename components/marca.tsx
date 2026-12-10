/**
 * Las piezas gráficas del kit FORMA: brochazos y salpicaduras recortados del
 * fondo oficial (public/marca/trazos), como máscaras que toman cualquier
 * color. Por defecto el de la escuela (--escuela) o el aguamarina.
 *
 * Reglas del kit: los brochazos van en los BORDES y nunca encima del logo.
 * Son decoración: el lector de pantalla no los anuncia y no reciben clics.
 */
export type FormaMarca = 'trazo-a' | 'trazo-b' | 'trazo-c' | 'salpicadura-a' | 'salpicadura-b'

export default function Marca({
  forma,
  className = '',
  color,
}: {
  forma: FormaMarca
  className?: string
  /** Un color de la marca: '#E8622C', 'var(--naranja)'... */
  color?: string
}) {
  return (
    <span
      aria-hidden
      className={`marca marca-${forma} ${className}`}
      style={color ? ({ '--tinta': color } as React.CSSProperties) : undefined}
    />
  )
}
