import {
  getAdminCohortes,
  getBandejaInscripciones,
  getCodigosAcceso,
  getPagosDeModulos,
} from '@/lib/queries'
import AdminHeader from '@/components/admin/admin-header'
import BandejaInscripciones from '@/components/admin/bandeja-inscripciones'
import EscuelaPestanas from '@/components/admin/escuela-pestanas'
import GestorCohortes from '@/components/admin/gestor-cohortes'
import GestorCodigos from '@/components/admin/gestor-codigos'
import PagosModulos from '@/components/admin/pagos-modulos'

export const metadata = { title: 'Escuela FORMA · Palabras de Vida' }
export const dynamic = 'force-dynamic'

export default async function EscuelaPage() {
  const [bandeja, cohortes, codigos, pagos] = await Promise.all([
    getBandejaInscripciones(),
    getAdminCohortes(),
    getCodigosAcceso(),
    getPagosDeModulos(),
  ])

  const problema = bandeja.error ?? cohortes.error

  return (
    <>
      <AdminHeader title="Escuela FORMA" />
      <div className="admin-content">
        {problema && <p className="form-error">No hay conexión con la base de datos. {problema}</p>}

        <EscuelaPestanas
          pendientes={bandeja.pendientes + pagos.length}
          solicitudes={
            <>
              <PagosModulos items={pagos} />
              <BandejaInscripciones items={bandeja.items} />
            </>
          }
          promociones={<GestorCohortes items={cohortes.items} />}
          codigos={<GestorCodigos codigos={codigos} cohortes={cohortes.items} />}
        />
      </div>
    </>
  )
}
