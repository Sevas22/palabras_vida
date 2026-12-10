import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ChevronLeft } from 'lucide-react'
import { getClaseAdmin, getMaterialesDeClase } from '@/lib/queries'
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

  return (
    <>
      <AdminHeader title={datos.clase.titulo} />
      <div className="admin-content">
        <Link className="admin-volver" href="/admin/escuela?tab=cursos">
          <ChevronLeft size={15} /> Volver a los cursos
        </Link>

        <p className="clase-ruta" style={{ '--escuela': datos.escuelaColor } as React.CSSProperties}>
          <span className="cohorte-punto" />
          {datos.escuelaNombre} · Módulo {datos.moduloNumero}
          {datos.moduloNombre !== `Módulo ${datos.moduloNumero}` && `: ${datos.moduloNombre}`} ·
          Clase {datos.clase.numero}
        </p>

        <EditorClase clase={datos.clase} />
        <GestorMateriales claseId={claseId} materiales={materiales} />
      </div>
    </>
  )
}
