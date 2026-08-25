import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import type { ResourceItem } from '@/lib/resources'
import ResourceCard from './resource-card'

/** Adelanto en la portada. La lista completa vive en /recursos. */
export default function ResourcesSection({ items, total }: { items: ResourceItem[]; total: number }) {
  if (items.length === 0) return null

  return (
    <section id="recursos" className="resources-section">
      <div className="wrap">
        <div className="section-heading">
          <div>
            <p className="eyebrow">
              <span /> Para tu camino
            </p>
            <h2>Recursos</h2>
          </div>
          {total > items.length && (
            <Link className="text-link" href="/recursos">
              Ver los {total} recursos <ArrowUpRight size={15} />
            </Link>
          )}
        </div>

        <div className="resource-grid">
          {items.map((item) => (
            <ResourceCard key={item.id} item={item} />
          ))}
        </div>
      </div>
    </section>
  )
}
