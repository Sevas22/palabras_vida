import { getAdminEvents } from '@/lib/queries'
import AdminHeader from '@/components/admin/admin-header'
import EventManager from '@/components/admin/event-manager'

export const metadata = { title: 'Eventos · Palabras de Vida' }
export const dynamic = 'force-dynamic'

export default async function EventosPage() {
  const { items, error } = await getAdminEvents()

  return (
    <>
      <AdminHeader title="Eventos" />
      <div className="admin-content">
        {error && <p className="form-error">No hay conexión con la base de datos. {error}</p>}
        <EventManager items={items} />
      </div>
    </>
  )
}
