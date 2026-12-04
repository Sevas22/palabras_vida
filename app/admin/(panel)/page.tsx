import { getAdminDashboard, getSecciones } from '@/lib/queries'
import { formatDate } from '@/lib/format'
import AdminHeader from '@/components/admin/admin-header'
import ContentManager from '@/components/admin/content-manager'

export const metadata = { title: 'Contenido · Palabras de Vida' }

// El panel siempre debe mostrar el estado real, nunca una versión cacheada.
export const dynamic = 'force-dynamic'

export default async function AdminPage() {
  const [{ items, stats, connectionError }, secciones] = await Promise.all([
    getAdminDashboard(),
    getSecciones(),
  ])

  return (
    <>
      <AdminHeader title="Contenido de Palabras de Vida" />

      <div className="admin-content">
        {connectionError && (
          <p className="form-error">No hay conexión con la base de datos. {connectionError}</p>
        )}

        <div className="stats-grid">
          <div className="stat-card">
            <span>Contenido total</span>
            <strong>{stats.total}</strong>
            <small>
              {stats.thisMonth > 0 && <span className="stat-up">+{stats.thisMonth}</span>}
              {stats.thisMonth > 0 ? ' este mes' : 'Sin cargas este mes'}
            </small>
          </div>
          <div className="stat-card">
            <span>Reproducciones</span>
            <strong>{stats.totalPlays.toLocaleString('es-CO')}</strong>
            <small>Desde el inicio</small>
          </div>
          <div className="stat-card">
            <span>Podcasts publicados</span>
            <strong>{String(stats.publishedAudio).padStart(2, '0')}</strong>
            <small>
              {stats.lastPublishedAt
                ? `Último: ${formatDate(stats.lastPublishedAt)}`
                : 'Aún no hay publicaciones'}
            </small>
          </div>
        </div>

        <ContentManager items={items} secciones={secciones} />
      </div>
    </>
  )
}
