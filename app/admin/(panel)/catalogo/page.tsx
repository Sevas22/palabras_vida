import { redirect } from 'next/navigation'

/**
 * Los cursos ahora viven como pestaña dentro de Escuela. Esta dirección se
 * conserva para que los enlaces guardados no lleven a un 404; las clases
 * siguen editándose en /admin/catalogo/[claseId].
 */
export default function CatalogoPage() {
  redirect('/admin/escuela?tab=cursos')
}
