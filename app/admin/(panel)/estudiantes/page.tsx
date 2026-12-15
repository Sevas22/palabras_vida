import { CheckCircle2 } from 'lucide-react'
import { getBandejaInscripciones, getEstudiantes, getModulosParaAbrir, getPagosDeModulos } from '@/lib/queries'
import { getAccesosPendientes } from '@/lib/enlaces'
import AccesosPendientes from '@/components/admin/accesos-pendientes'
import AdminHeader from '@/components/admin/admin-header'
import BandaForma from '@/components/admin/banda-forma'
import BandejaInscripciones from '@/components/admin/bandeja-inscripciones'
import ListaEstudiantes from '@/components/admin/lista-estudiantes'
import PagosModulos from '@/components/admin/pagos-modulos'

export const metadata = { title: 'Estudiantes · Palabras de Vida' }
export const dynamic = 'force-dynamic'

/**
 * Todo lo que tiene que ver con personas, en un solo lugar.
 *
 * Arriba la bandeja —lo que espera una decisión: matrículas y pagos de
 * módulo—, para aprobar sin entrar ficha por ficha. Abajo la lista completa,
 * de donde se abre la ficha de cada estudiante.
 */
export default async function EstudiantesPage() {
  const [{ items, error }, bandeja, pagos, accesos, modulos] = await Promise.all([
    getEstudiantes(),
    getBandejaInscripciones(),
    getPagosDeModulos(),
    getAccesosPendientes(),
    getModulosParaAbrir(),
  ])

  const matriculas = bandeja.items.filter((i) => i.estado === 'pendiente')
  const pendientes = matriculas.length + pagos.length

  const personas = new Set(matriculas.map((i) => i.usuario_id)).size

  const activos = items.filter((e) => e.escuelas.some((s) => s.estado === 'aprobada')).length
  const clases = items.reduce((suma, e) => suma + e.clasesHechas, 0)
  const problema = error ?? bandeja.error ?? accesos.error

  return (
    <>
      <AdminHeader title="Estudiantes" />
      <div className="admin-content">
        {problema && <p className="form-error">No hay conexión con la base de datos. {problema}</p>}

        <BandaForma
          titulo="Estudiantes"
          texto="Quién está matriculado, en qué módulo va y qué pagos esperan tu revisión."
        >
        <div className="est-cifras">
          <div>
            <strong>{items.length}</strong>
            <span>Registrados</span>
          </div>
          <div>
            <strong>{activos}</strong>
            <span>Con aula abierta</span>
          </div>
          <div className={pendientes > 0 ? 'es-alerta' : ''}>
            <strong>{pendientes}</strong>
            <span>Esperan tu revisión</span>
          </div>
          <div>
            <strong>{clases}</strong>
            <span>Clases vistas en total</span>
          </div>
        </div>
        </BandaForma>

        <section className="est-bandeja">
          <h2 className="admin-subtitulo">
            Por revisar {pendientes > 0 && <span className="pestana-aviso">{pendientes}</span>}
          </h2>

          {pendientes === 0 ? (
            <p className="est-al-dia">
              <CheckCircle2 size={16} /> Todo al día. No hay matrículas ni pagos esperando.
            </p>
          ) : (
            <>
              <PagosModulos items={pagos} />
              {matriculas.length > 0 && (
                <>
                  <h3 className="est-bandeja-sub">Matrículas nuevas</h3>
                  <p className="revision-intro">
                    {personas} {personas === 1 ? 'persona espera' : 'personas esperan'} respuesta. Toca una
                    escuela para revisar el pago y decidir qué le abres.
                  </p>
                  <BandejaInscripciones items={matriculas} modulos={modulos} />
                </>
              )}
            </>
          )}
        </section>

        <AccesosPendientes items={accesos.items} />

        <h2 className="admin-subtitulo">Todos los estudiantes</h2>
        <ListaEstudiantes items={items} />
      </div>
    </>
  )
}
