import { ArrowUpRight } from 'lucide-react'

/** Cabecera común a las tres secciones del panel. */
export default function AdminHeader({ title }: { title: string }) {
  return (
    <header className="admin-header">
      <div>
        <p className="eyebrow">
          <span /> Panel administrativo
        </p>
        <h1>{title}</h1>
      </div>
      <div className="admin-header-actions">
        <a className="preview-button" href="/" target="_blank" rel="noreferrer">
          Ver sitio <ArrowUpRight size={15} />
        </a>
      </div>
    </header>
  )
}
