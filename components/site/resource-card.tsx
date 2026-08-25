import { ArrowUpRight, Download, FileText, ImageIcon, Link2, Type } from 'lucide-react'
import { RESOURCE_ACTIONS, RESOURCE_LABELS, type ResourceItem, type ResourceKind } from '@/lib/resources'
import { formatBytes } from '@/lib/format'

const ICONOS: Record<ResourceKind, typeof FileText> = {
  archivo: FileText,
  enlace: Link2,
  texto: Type,
  imagen: ImageIcon,
}

export default function ResourceCard({ item }: { item: ResourceItem }) {
  const Icono = ICONOS[item.kind]

  // Un documento se descarga; un enlace abre fuera; una lectura navega dentro.
  const abreFuera = item.isExternal || item.kind === 'imagen'
  const descarga = item.kind === 'archivo'

  return (
    <a
      className="resource-card"
      href={item.href}
      {...(abreFuera ? { target: '_blank', rel: 'noreferrer' } : {})}
      {...(descarga ? { download: '' } : {})}
    >
      {item.coverUrl ? (
        <div className="resource-cover" style={{ backgroundImage: `url(${item.coverUrl})` }} />
      ) : (
        <div className="resource-icon">
          <Icono size={20} />
        </div>
      )}

      <div className="resource-body">
        <p className="resource-kind">
          {item.category || RESOURCE_LABELS[item.kind]}
          {item.file_size_bytes ? ` · ${formatBytes(item.file_size_bytes)}` : ''}
        </p>
        <h3>{item.title}</h3>
        {item.description && <p className="resource-desc">{item.description}</p>}
        <span className="resource-action">
          {RESOURCE_ACTIONS[item.kind]}{' '}
          {descarga ? <Download size={14} /> : <ArrowUpRight size={14} />}
        </span>
      </div>
    </a>
  )
}
