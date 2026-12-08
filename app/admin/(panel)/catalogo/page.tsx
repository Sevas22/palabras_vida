import { getCatalogoAdmin } from '@/lib/queries'
import AdminHeader from '@/components/admin/admin-header'
import GestorCatalogo from '@/components/admin/gestor-catalogo'

export const metadata = { title: 'Configuración de cursos · Palabras de Vida' }
export const dynamic = 'force-dynamic'

export default async function CatalogoPage() {
  const { modulos, error } = await getCatalogoAdmin()

  return (
    <>
      <AdminHeader title="Configuración de cursos" />
      <div className="admin-content">
        {error && <p className="form-error">No hay conexión con la base de datos. {error}</p>}
        <GestorCatalogo modulos={modulos} />
      </div>
    </>
  )
}
