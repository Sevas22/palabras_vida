import 'server-only'
import { db } from '@/lib/db'
import { urlFirmada, UUID } from '@/lib/admin-storage'
import { BUCKET_CURSO } from '@/lib/storage'
import { aperturaDeClase, toClase, type Clase, type Material } from '@/lib/catalogo'

/**
 * La puerta del contenido pagado.
 *
 * Todo lo que sirva un video, un PDF o un audio de una clase pasa por aquí
 * antes de enseñar nada. La pantalla del aula dibuja candados con las mismas
 * reglas, pero eso es cortesía: quien de verdad protege el curso es esta
 * función, porque la pantalla se puede saltar escribiendo la URL a mano.
 */

/**
 * Dos horas de enlace.
 *
 * Una clase de 45 minutos se ve de una sentada, con pausas. Menos obligaría
 * a recargar a mitad; mucho más deja un enlace útil rodando por ahí.
 */
const MINUTOS_CLASE = 120

/**
 * La URL de un material, según dónde viva.
 *
 * Esta función es la costura por donde el proyecto se saldrá de Supabase el
 * día que todo se mude al VPS: la base guarda rutas relativas, no URLs, así
 * que mudarse será añadir un caso aquí. Ninguna fila cambia.
 */
export async function urlDeMaterial(material: Material): Promise<string | null> {
  if (material.proveedor === 'externo') return material.url_externa

  if (!material.ruta) return null
  return urlFirmada(material.ruta, MINUTOS_CLASE * 60, BUCKET_CURSO)
}

export type MotivoVeredicto =
  | 'ok'
  | 'no-existe'
  | 'sin-publicar'
  | 'sin-acceso'
  | 'todavia-no'

export type Veredicto = {
  permitido: boolean
  motivo: MotivoVeredicto
  clase: Clase | null
  /** Cuándo se abrirá, cuando el motivo es 'todavia-no'. */
  disponibleEl: string | null
}

const NEGADO = (motivo: MotivoVeredicto, clase: Clase | null = null): Veredicto => ({
  permitido: false,
  motivo,
  clase,
  disponibleEl: null,
})

/**
 * ¿Puede esta persona ver esta clase?
 *
 * Hay dos formas de tener una clase abierta y no se portan igual:
 *
 *   - Comprar el módulo ($ 50.000) abre sus seis clases, pero de a una por
 *     semana desde el día de la compra.
 *   - Comprar la clase suelta ($ 10.000) la abre ya. Quien paga por una
 *     clase concreta la quiere hoy, no dentro de tres semanas.
 */
export async function puedeVerClase(usuarioId: string, claseId: string): Promise<Veredicto> {
  try {
    const filas = await db()`
      select
        c.*,
        m.publicado as modulo_publicado,
        am.created_at as acceso_modulo,
        ac.created_at as acceso_clase
      from clases c
      join modulos m on m.id = c.modulo_id
      left join accesos am
        on am.usuario_id = ${usuarioId}::uuid and am.modulo_id = m.id
      left join accesos ac
        on ac.usuario_id = ${usuarioId}::uuid and ac.clase_id = c.id
      where c.id = ${claseId}::uuid
      limit 1
    `

    if (filas.length === 0) return NEGADO('no-existe')

    const fila = filas[0]
    const clase = toClase(fila)

    if (!clase.publicada || !fila.modulo_publicado) return NEGADO('sin-publicar', clase)

    // La clase comprada suelta no espera a ninguna semana.
    if (fila.acceso_clase) {
      return { permitido: true, motivo: 'ok', clase, disponibleEl: null }
    }

    if (!fila.acceso_modulo) return NEGADO('sin-acceso', clase)

    const desde = new Date(fila.acceso_modulo as string).toISOString()
    const apertura = aperturaDeClase(clase, desde)

    if (apertura && apertura.getTime() > Date.now()) {
      return {
        permitido: false,
        motivo: 'todavia-no',
        clase,
        disponibleEl: apertura.toISOString(),
      }
    }

    return { permitido: true, motivo: 'ok', clase, disponibleEl: null }
  } catch (error) {
    // Ante la duda, no. Un fallo de base no puede acabar abriendo contenido.
    console.error('[acceso] no se pudo comprobar la clase:', (error as Error).message)
    return NEGADO('no-existe')
  }
}

/**
 * Abre un módulo a una persona.
 *
 * `on conflict do nothing` porque reaprobar un pago, o aprobar dos pagos del
 * mismo módulo, no debe reiniciarle las seis semanas a alguien que ya iba
 * por la cuarta.
 */
export async function otorgarModulo(
  usuarioId: string,
  moduloId: string,
  opciones: { via?: string; pagoId?: string | null; otorgadoPor?: string | null; nota?: string | null } = {},
) {
  const { via = 'pago', pagoId = null, otorgadoPor = null, nota = null } = opciones

  await db()`
    insert into accesos (usuario_id, modulo_id, via, pago_id, otorgado_por, nota)
    values (
      ${usuarioId}::uuid,
      ${moduloId}::uuid,
      ${via},
      ${pagoId}::uuid,
      ${otorgadoPor}::uuid,
      ${nota}
    )
    on conflict (usuario_id, modulo_id) where modulo_id is not null do nothing
  `
}

/**
 * Abre el módulo que sigue a `moduloId`, en la misma escuela.
 *
 * Es lo que pasa al aprobar el pago de un módulo terminado. Devuelve el
 * número del módulo abierto, o null si ese era el último de la escuela.
 */
export async function abrirSiguienteModulo(
  usuarioId: string,
  moduloId: string,
  opciones: { pagoId?: string | null; otorgadoPor?: string | null; via?: string } = {},
): Promise<number | null> {
  const filas = await db()`
    select sig.id, sig.numero
    from modulos actual
    join modulos sig
      on sig.escuela_id = actual.escuela_id and sig.numero > actual.numero
    where actual.id = ${moduloId}::uuid
    order by sig.numero
    limit 1
  `

  if (filas.length === 0) return null

  await otorgarModulo(usuarioId, filas[0].id as string, {
    via: opciones.via ?? 'pago',
    pagoId: opciones.pagoId ?? null,
    otorgadoPor: opciones.otorgadoPor ?? null,
  })

  return Number(filas[0].numero)
}

/** El módulo 1 de una escuela: el que abre la matrícula. */
export async function primerModuloDe(escuelaId: string): Promise<string | null> {
  try {
    const filas = await db()`
      select id from modulos
      where escuela_id = ${escuelaId}::uuid
      order by numero
      limit 1
    `
    return filas.length > 0 ? (filas[0].id as string) : null
  } catch (error) {
    console.error('[acceso] no se pudo leer el primer módulo:', (error as Error).message)
    return null
  }
}

export type ClaseParaAbrir = {
  id: string
  numero: number
  precio_cop: number
  modulo_numero: number
  escuela_id: string
  visible: boolean
}

/**
 * Las clases que pidió abrir el encargado, o null si la lista no sirve: vacía,
 * con algo que no existe, o mezclando escuelas.
 */
export async function clasesDeUnaEscuela(ids: unknown): Promise<ClaseParaAbrir[] | null> {
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > 60) return null
  if (!ids.every((id) => typeof id === 'string' && UUID.test(id))) return null
  const unicos = [...new Set((ids as string[]).map((id) => id.toLowerCase()))]

  const filas = await db()`
    select c.id, c.numero, c.precio_cop, (c.publicada and m.publicado) as visible,
      m.numero as modulo_numero, m.escuela_id
    from clases c
    join modulos m on m.id = c.modulo_id
    where c.id = any(${unicos}::uuid[])
    order by m.numero, c.numero
  `
  if (filas.length !== unicos.length) return null
  if (new Set(filas.map((f) => f.escuela_id)).size !== 1) return null

  return filas.map((f) => ({
    id: f.id as string,
    numero: Number(f.numero),
    precio_cop: Number(f.precio_cop ?? 0),
    modulo_numero: Number(f.modulo_numero),
    escuela_id: f.escuela_id as string,
    visible: Boolean(f.visible),
  }))
}

/** "Clases 1, 2 del módulo 3", para el historial de pagos. */
export function nombreDeClases(clases: ClaseParaAbrir[]) {
  const porModulo = new Map<number, number[]>()
  for (const c of clases) porModulo.set(c.modulo_numero, [...(porModulo.get(c.modulo_numero) ?? []), c.numero])
  return [...porModulo]
    .map(([modulo, n]) => `${n.length === 1 ? 'Clase' : 'Clases'} ${n.join(', ')} del módulo ${modulo}`)
    .join('; ')
}
