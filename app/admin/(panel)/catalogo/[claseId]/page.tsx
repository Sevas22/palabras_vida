import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ChevronLeft } from 'lucide-react'
import { getClaseAdmin, getMaterialesDeClase } from '@/lib/queries'
import Marca from '@/components/marca'
import AdminHeader from '@/components/admin/admin-header'
import EditorClase from '@/components/admin/editor-clase'
import GestorMateriales from '@/components/admin/gestor-materiales'

type Props = { params: Promise<{ claseId: string }> }

export const metadata = { title: 'Clase · Palabras de Vida' }
export const dynamic = 'force-dynamic'

export default async function ClaseAdminPage({ params }: Props) {
  const { claseId } = await params
  const datos = await getClaseAdmin(claseId)
  if (!datos) notFound()

  const materiales = await getMaterialesDeClase(claseId)

  const { clase } = datos
  const conNombre = datos.moduloNombre !== `Módulo ${datos.moduloNumero}`

  return (
    <>
      <AdminHeader title="Contenido de la clase" />
      <div
        className="admin-content escuela-panel"
        style={{ '--escuela': datos.escuelaColor } as React.CSSProperties}
      >
        <Link className="admin-volver" href="/admin/escuela?tab=cursos">
          <ChevronLeft size={15} /> Volver a los cursos
        </Link>

        <header className={`clase-cartel${clase.publicada ? ' es-publicada' : ''}`}>
          <Marca
            forma="trazo-b"
            color={clase.publicada ? '#161616' : 'var(--escuela)'}
            className="promo-trazo"
          />
          <div className="curso-cartel-alto">
            <span className="promo-estado">{clase.publicada ? 'Publicada' : 'Sin publicar'}</span>
            <span className="curso-numero">
              <small>Clase</small> {clase.numero}
            </span>
          </div>
          <div>
            <h2>{clase.titulo}</h2>
            <p>
              {datos.escuelaNombre}, módulo {datos.moduloNumero}
              {conNombre && `: ${datos.moduloNombre}`}
            </p>
          </div>
        </header>

        <nav className="curso-clases clase-saltos" aria-label="Clases de este módulo">
          {datos.hermanas.map((h) => {
            const detalle = `Clase ${h.numero}: ${h.titulo}, ${h.materiales > 0 ? 'con contenido' : 'sin contenido'}`
            return (
              <Link
                key={h.id}
                href={`/admin/catalogo/${h.id}`}
                className={h.materiales > 0 ? 'es-lleno' : ''}
                aria-current={h.id === clase.id ? 'page' : undefined}
                aria-label={detalle}
                title={detalle}
              >
                {h.numero}
              </Link>
            )
          })}
        </nav>

        <div className="clase-columnas">
          <GestorMateriales key={`m-${claseId}`} claseId={claseId} materiales={materiales} />
          <EditorClase key={`e-${claseId}`} clase={clase} vacia={materiales.length === 0} />
        </div>
      </div>
    </>
  )
}
