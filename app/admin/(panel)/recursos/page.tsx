import { getAdminResources } from '@/lib/queries'
import AdminHeader from '@/components/admin/admin-header'
import ResourceManager from '@/components/admin/resource-manager'

export const metadata = { title: 'Recursos · Palabras de Vida' }
export const dynamic = 'force-dynamic'

export default async function RecursosPage() {
  const { items, error } = await getAdminResources()

  return (
    <>
      <AdminHeader title="Recursos" />
      <div className="admin-content">
        {error && <p className="form-error">No hay conexión con la base de datos. {error}</p>}
        <ResourceManager items={items} />
      </div>
    </>
  )
}
