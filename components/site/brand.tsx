const LOGO =
  'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/image-3OhJuzZQTo33uNQONDVwa3Fwylzdra.png'

export default function Brand({ compact = false, href = '/' }: { compact?: boolean; href?: string }) {
  return (
    <a href={href} className={`brand ${compact ? 'brand-compact' : ''}`}>
      <img src={LOGO} alt="Palabras de Vida" />
    </a>
  )
}
