import { NO_INDEXAR } from '@/lib/seo'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { Check, ChevronLeft, Clock3 } from 'lucide-react'
import { getDatosPagoDeModulo, getModulosParaUsuario } from '@/lib/queries'
import { formatearPesos } from '@/lib/inscripciones'
import { puedePagar } from '@/lib/progreso'
import { usuarioActual } from '@/lib/sesion'
import { UUID } from '@/lib/admin-storage'
import PagoModuloForm from '@/components/forma/pago-modulo-form'

type Props = { params: Promise<{ id: string }> }

export const metadata = { ...NO_INDEXAR, title: 'Pagar módulo · FORMA' }
export const dynamic = 'force-dynamic'

/**
 * El pago de un módulo terminado.
 *
 * Solo se llega aquí desde el aviso del aula, pero la página vuelve a mirar
 * en qué punto va la persona: si todavía le faltan clases, o si ya envió el
 * pago, le dice eso en vez de enseñarle un formulario que la API rechazaría.
 */
export default async function PagarModuloPage({ params }: Props) {
  const usuario = await usuarioActual()
  if (!usuario) redirect('/forma/entrar')

  const { id } = await params
  if (!UUID.test(id)) notFound()

  const [modulos, datosPago] = await Promise.all([
    getModulosParaUsuario(usuario.id),
    getDatosPagoDeModulo(id),
  ])

  const modulo = modulos.find((m) => m.id === id)
  if (!modulo || !modulo.estado) notFound()

  const estilo = { '--escuela': modulo.escuela_color } as React.CSSProperties

  return (
    <main className="forma-clase-pagina" style={estilo}>
      <div className="forma-wrap forma-clase-cuerpo" style={{ maxWidth: 680 }}>
        <Link className="forma-volver" href="/forma/aula">
          <ChevronLeft size={15} /> Volver a mi aula
        </Link>

        <section className="pago-modulo-resumen" style={{ marginTop: 26 }}>
          <p className="forma-eyebrow" style={{ color: 'var(--escuela)' }}>
            {modulo.escuela_nombre} · Módulo {modulo.numero}
          </p>
          <h1>
            {modulo.estado === 'pago_en_revision'
              ? 'Estamos comprobando tu pago'
              : modulo.estado === 'pagado'
                ? 'Este módulo ya está pagado'
                : `Terminaste el módulo ${modulo.numero}`}
          </h1>
          <p>
            <Check size={14} style={{ verticalAlign: '-2px', color: 'var(--agua)' }} />{' '}
            {modulo.completadas} de {modulo.totalClases} clases vistas
          </p>
          <div className="pago-modulo-monto">
            <strong>{formatearPesos(modulo.precio_cop)}</strong>
            <span>valor del módulo</span>
          </div>
        </section>

        {modulo.estado === 'pago_en_revision' ? (
          <div className="aula-aviso-pago es-revision">
            <span className="aula-latido" />
            <div>
              <strong>Ya recibimos tu comprobante</strong>
              <p>
                En cuanto lo confirmemos se abre el módulo {modulo.numero + 1}. No tienes que hacer
                nada más.
              </p>
            </div>
          </div>
        ) : modulo.estado === 'pagado' ? (
          <Link className="forma-boton forma-boton-claro" href="/forma/aula">
            Ir a mi aula
          </Link>
        ) : !puedePagar(modulo.estado) ? (
          <div className="forma-aviso">
            <Clock3 size={18} />
            <div>
              <strong>Todavía te faltan clases</strong>
              <p>
                El módulo se paga al terminarlo. Marca como vistas sus {modulo.totalClases} clases y
                aquí te aparece el pago.
              </p>
            </div>
          </div>
        ) : (
          <>
            {modulo.estado === 'pago_rechazado' && (
              <p className="forma-error">
                Tu pago anterior no se pudo confirmar
                {modulo.ultimoPago?.nota ? `: ${modulo.ultimoPago.nota}` : '.'} Envíalo de nuevo.
              </p>
            )}

            {datosPago ? (
              <div className="forma-datos-pago">
                <p className="forma-eyebrow">Dónde consignar</p>
                <pre>{datosPago}</pre>
              </div>
            ) : (
              <p className="forma-aviso" style={{ marginBottom: 26 }}>
                Pregúntale al equipo de la escuela a qué cuenta consignar.
              </p>
            )}

            <PagoModuloForm moduloId={modulo.id} precio={modulo.precio_cop} />
          </>
        )}
      </div>
    </main>
  )
}
