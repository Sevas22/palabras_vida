import {
  getAdminCohortes,
  getBandejaInscripciones,
  getCodigosAcceso,
  getCohortesParaInscribirse,
  getModulosElegibles,
  getPagosDeModulos,
  getPersonas,
} from '@/lib/queries'
import AdminHeader from '@/components/admin/admin-header'
import BandejaInscripciones from '@/components/admin/bandeja-inscripciones'
import EscuelaPestanas from '@/components/admin/escuela-pestanas'
import GestorCohortes from '@/components/admin/gestor-cohortes'
import GestorCodigos from '@/components/admin/gestor-codigos'
import ListaPersonas from '@/components/admin/lista-personas'
import PagosModulos from '@/components/admin/pagos-modulos'

export const metadata = { title: 'Escuela FORMA · Palabras de Vida' }
export const dynamic = 'force-dynamic'

export default async function EscuelaPage() {
  const [bandeja, cohortes, codigos, pagos, personas, elegibles, recibiendo] = await Promise.all([
    getBandejaInscripciones(),
    getAdminCohortes(),
    getCodigosAcceso(),
    getPagosDeModulos(),
    getPersonas(),
    getModulosElegibles(),
    getCohortesParaInscribirse(),
  ])

  const problema = bandeja.error ?? cohortes.error ?? personas.error

  // Las cuatro escuelas se pueden elegir siempre, así que lo único que puede
  // dejar a alguien a medias es llegar a la pantalla de pago y no encontrar a
  // dónde consignar. `recibiendo` son justo las promociones que ve el alumno.
  const sinDatosPago = recibiendo.filter((cohorte) => !cohorte.datos_pago.trim())

  return (
    <>
      <AdminHeader title="Escuela FORMA" />
      <div className="admin-content">
        {problema && <p className="form-error">No hay conexión con la base de datos. {problema}</p>}

        {!problema && sinDatosPago.length > 0 && (
          <p className="admin-alerta">
            <strong>
              {sinDatosPago.length === 1
                ? `${sinDatosPago[0].escuela_nombre} no tiene datos para consignar.`
                : `Hay ${sinDatosPago.length} escuelas sin datos para consignar.`}
            </strong>{' '}
            Quien se inscriba a{' '}
            {sinDatosPago.length === 1
              ? 'esa escuela'
              : sinDatosPago.map((cohorte) => cohorte.escuela_nombre).join(', ')}{' '}
            llegará a la pantalla de pago y no encontrará a dónde consignar. Complétalo en{' '}
            <strong>Promociones</strong>.
          </p>
        )}

        <EscuelaPestanas
          pendientes={bandeja.pendientes + pagos.length}
          registradas={personas.items.length}
          solicitudes={
            <>
              <PagosModulos items={pagos} />
              <BandejaInscripciones items={bandeja.items} />
            </>
          }
          personas={<ListaPersonas items={personas.items} modulos={elegibles} />}
          promociones={<GestorCohortes items={cohortes.items} />}
          codigos={<GestorCodigos codigos={codigos} cohortes={cohortes.items} />}
        />
      </div>
    </>
  )
}
