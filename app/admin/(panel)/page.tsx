import { ArrowUpRight } from 'lucide-react'
import { getAdminDashboard } from '@/lib/queries'
import { formatDate } from '@/lib/format'
import AdminSidebar from '@/components/admin/admin-sidebar'
import ContentManager from '@/components/admin/content-manager'

export const metadata = { title: 'Panel administrativo · Palabras de Vida' }

// El panel siempre debe mostrar el estado real, nunca una versión cacheada.
export const dynamic = 'force-dynamic'

export default async function AdminPage() {
  const { items, stats, connectionError } = await getAdminDashboard()

  return (
    <main className="admin-shell">
      <AdminSidebar />

      <section className="admin-main">
        <header className="admin-header">
          <div>
            <p className="eyebrow">
              <span /> Panel administrativo
            </p>
            <h1>Contenido de Palabras de Vida</h1>
          </div>
          <div className="admin-header-actions">
            <a className="preview-button" href="/" target="_blank" rel="noreferrer">
              Ver sitio <ArrowUpRight size={15} />
            </a>
          </div>
        </header>

        <div className="admin-content">
          {connectionError && (
            <p className="form-error">
              No hay conexión con la base de datos: {connectionError}. Revisa las variables de
              entorno en <code>.env.local</code> y que <code>pnpm db:migrate</code> se haya
              ejecutado.
            </p>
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

          <ContentManager items={items} />
        </div>
      </section>
    </main>
  )
}
