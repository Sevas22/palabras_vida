import Link from 'next/link'
import {
  getAdminCohortes,
  getCatalogoAdmin,
  getCodigosAcceso,
  getCohortesParaInscribirse,
} from '@/lib/queries'
import AdminHeader from '@/components/admin/admin-header'
import BandaForma from '@/components/admin/banda-forma'
import EscuelaPestanas from '@/components/admin/escuela-pestanas'
import GestorCatalogo from '@/components/admin/gestor-catalogo'
import GestorCohortes from '@/components/admin/gestor-cohortes'
import GestorCodigos from '@/components/admin/gestor-codigos'

export const metadata = { title: 'Escuela · Palabras de Vida' }
export const dynamic = 'force-dynamic'

type Props = { searchParams: Promise<{ tab?: string }> }

/**
 * La configuración de la escuela: qué se enseña, cuánto cuesta y cómo se entra.
 *
 *   - Cursos       módulos, clases y materiales
 *   - Promociones  precio de la matrícula, cupos, fechas y dónde consignar
 *   - Códigos      entrada sin comprobante: becas, efectivo, invitados
 *
 * Lo que tiene que ver con personas —aprobar matrículas y pagos, ver el
 * avance de cada uno— vive en Estudiantes.
 */
export default async function EscuelaPage({ searchParams }: Props) {
  const { tab } = await searchParams

  const [catalogo, cohortes, codigos, recibiendo] = await Promise.all([
    getCatalogoAdmin(),
    getAdminCohortes(),
    getCodigosAcceso(),
    getCohortesParaInscribirse(),
  ])

  const problema = catalogo.error ?? cohortes.error

  // Lo único que puede dejar a alguien a medias es llegar a la pantalla de
  // pago y no encontrar a dónde consignar.
  const sinDatosPago = recibiendo.filter((cohorte) => !cohorte.datos_pago.trim())

  return (
    <>
      <AdminHeader title="Escuela" />
      <div className="admin-content">
        <BandaForma
          titulo="Escuela"
          texto="Lo que se enseña, cuánto cuesta y cómo se entra: cursos, promociones y cupones."
        />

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
            <Link href="/admin/escuela?tab=promociones">
              <strong>Promociones</strong>
            </Link>
            .
          </p>
        )}

        <EscuelaPestanas
          inicial={tab}
          pestanas={[
            {
              clave: 'cursos',
              titulo: 'Cursos',
              panel: <GestorCatalogo key="cursos" modulos={catalogo.modulos} />,
            },
            {
              clave: 'promociones',
              titulo: 'Promociones',
              aviso: sinDatosPago.length,
              panel: <GestorCohortes key="promociones" items={cohortes.items} />,
            },
            {
              clave: 'codigos',
              titulo: 'Códigos',
              panel: <GestorCodigos key="codigos" codigos={codigos} cohortes={cohortes.items} />,
            },
          ]}
        />
      </div>
    </>
  )
}
