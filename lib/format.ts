/** 2530 → "42 min" · 95 → "1:35" para duraciones cortas */
export function formatDuration(seconds: number | null | undefined) {
  if (!seconds || seconds <= 0) return null
  const minutes = Math.round(seconds / 60)
  if (minutes >= 1) return `${minutes} min`
  return `${seconds} s`
}

/** 41231234 → "39.3 MB" */
export function formatBytes(bytes: number | null | undefined) {
  if (!bytes || bytes <= 0) return null
  const units = ['B', 'KB', 'MB', 'GB']
  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit++
  }
  // Number() quita el .0 sobrante: 50.0 → 50, pero conserva 38.4
  const rounded = unit >= 2 ? Number(value.toFixed(1)) : Math.round(value)
  return `${rounded} ${units[unit]}`
}

const dateFormatter = new Intl.DateTimeFormat('es-CO', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
})

export function formatDate(iso: string | null | undefined) {
  if (!iso) return '—'
  return dateFormatter.format(new Date(iso))
}

/** Texto bajo el título: "Prédica dominical · 42 min" */
export function contentMeta(item: {
  episode_label?: string | null
  series?: string | null
  duration_seconds?: number | null
  kind: 'audio' | 'video'
}) {
  const parts = [
    item.episode_label || item.series || (item.kind === 'video' ? 'Mensaje' : 'Episodio'),
    formatDuration(item.duration_seconds),
  ].filter(Boolean)
  return parts.join(' · ')
}
