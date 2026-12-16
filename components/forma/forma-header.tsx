import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import type { UsuarioSesion } from '@/lib/sesion'

/**
 * Cabecera de la escuela.
 *
 * El logo es el SVG del kit, no texto: "FOR" en crema y "MA" en aguamarina
 * es una regla de marca, y reproducirla con CSS acabaría desviándose en
 * cuanto alguien cambie una fuente.
 */
export default function FormaHeader({ usuario }: { usuario: UsuarioSesion | null }) {
  return (
    <header className="forma-header">
      <Link href="/forma" className="forma-logo">
        <img src="/marca/forma-horizontal.svg" alt="FORMA · Escuela de Formación Mazurén" />
      </Link>

      <nav aria-label="Navegación de FORMA">
        <a href="/forma#escuelas">Las escuelas</a>
        <a href="/forma#semana">Horarios</a>
        <a href="/forma#aporte">Aporte</a>
        <a href="/forma#preguntas">Preguntas</a>
        <Link href="/">Palabras de Vida</Link>
      </nav>

      <div className="forma-header-acciones">
        {usuario ? (
          <Link className="forma-boton forma-boton-claro" href="/forma/aula">
            Mi aula <ArrowUpRight size={15} />
          </Link>
        ) : (
          <>
            <Link className="forma-enlace" href="/forma/entrar">
              Entrar
            </Link>
            <Link className="forma-boton forma-boton-claro" href="/forma/registro">
              Inscribirme <ArrowUpRight size={15} />
            </Link>
          </>
        )}
      </div>
    </header>
  )
}
