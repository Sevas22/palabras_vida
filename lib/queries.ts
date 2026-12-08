import 'server-only'
import { db } from '@/lib/db'
import { toContentItem, type ContentItem, type ContentKind } from '@/lib/content'
import { toEventItem, type EventItem } from '@/lib/events'
import { toResourceItem, type ResourceItem } from '@/lib/resources'
import { toSeccion, type Seccion } from '@/lib/secciones'
import { toEscuela, type Escuela } from '@/lib/escuelas'
import {
  toClase,
  toMaterial,
  toModulo,
  type Clase,
  type Material,
  type Modulo,
} from '@/lib/catalogo'
import {
  toCodigoAcceso,
  toCohorte,
  toInscripcion,
  toPago,
  type CodigoAcceso,
  type Cohorte,
  type EstadoInscripcion,
  type Inscripcion,
} from '@/lib/inscripciones'

export type AdminStats = {
  total: number
  thisMonth: number
  totalPlays: number
  publishedAudio: number
  lastPublishedAt: string | null
}

/**
 * Traduce el fallo de Postgres a algo accionable, y distingue entorno: en
 * Vercel no existe .env.local, así que mandar a revisarlo es un callejón.
 */
function describeDbError(message: string): string {
  const enVercel = Boolean(process.env.VERCEL)
  const donde = enVercel
    ? 'Vercel → Settings → Environment Variables. Ojo: Vercel solo aplica los cambios en un despliegue NUEVO, así que después hay que redesplegar (Deployments → ⋯ → Redeploy).'
    : 'el archivo .env.local.'

  if (/password authentication failed/i.test(message)) {
    return `La contraseña de DATABASE_URL no coincide con la de Neon. Revisa la cadena completa en ${donde}`
  }
  if (/does not exist|relation .* does not exist/i.test(message)) {
    return `Faltan las tablas. Ejecuta: pnpm db:migrate apuntando a esta base de datos.`
  }
  if (/fetch failed|ENOTFOUND|getaddrinfo/i.test(message)) {
    return `No se pudo contactar a Neon. Revisa el host de DATABASE_URL en ${donde}`
  }
  if (/Falta DATABASE_URL/i.test(message)) {
    return `DATABASE_URL no está configurada. Añádela en ${donde}`
  }

  return `${message}. Revisa la configuración en ${donde}`
}

export type AdminDashboard = {
  items: ContentItem[]
  stats: AdminStats
  /** Mensaje a mostrar si Neon todavía no responde. */
  connectionError: string | null
}

/**
 * Contenido publicado para el sitio público. Si la base de datos no está
 * disponible devuelve una lista vacía en lugar de tumbar la página — así el
 * sitio sigue en pie durante un corte.
 */
export async function getPublishedContent(kind?: ContentKind, limit = 12): Promise<ContentItem[]> {
  try {
    const filter = kind ?? null
    const rows = await db()`
      select *
      from content
      where status = 'published'
        and (${filter}::text is null or kind = ${filter}::text)
      order by published_at desc nulls last
      limit ${limit}
    `
    return rows.map(toContentItem)
  } catch (error) {
    console.error('[queries] no se pudo leer el contenido publicado:', (error as Error).message)
    return []
  }
}

/** El panel ve todo, incluidos los borradores. */
export async function getAdminDashboard(): Promise<AdminDashboard> {
  const empty: AdminStats = {
    total: 0,
    thisMonth: 0,
    totalPlays: 0,
    publishedAudio: 0,
    lastPublishedAt: null,
  }

  try {
    const sql = db()

    // Las estadísticas las calcula Postgres: traer todas las filas solo para
    // sumarlas en JS deja de funcionar cuando haya cientos de episodios.
    const [rows, stats] = await Promise.all([
      sql`select * from content order by created_at desc`,
      sql`
        select
          count(*)                                                          as total,
          count(*) filter (where created_at >= date_trunc('month', now()))  as this_month,
          coalesce(sum(play_count), 0)                                      as total_plays,
          count(*) filter (where kind = 'audio' and status = 'published')   as published_audio,
          max(published_at)                                                 as last_published_at
        from content
      `,
    ])

    const row = stats[0]

    return {
      items: rows.map(toContentItem),
      stats: {
        total: Number(row.total),
        thisMonth: Number(row.this_month),
        totalPlays: Number(row.total_plays),
        publishedAudio: Number(row.published_audio),
        // max(published_at) llega como Date desde el driver, no como string.
        lastPublishedAt: (row.last_published_at as Date | null)?.toISOString() ?? null,
      },
      connectionError: null,
    }
  } catch (error) {
    return { items: [], stats: empty, connectionError: describeDbError((error as Error).message) }
  }
}

// ═══════════════════════════════════════════════════════════════════════
// Eventos
// ═══════════════════════════════════════════════════════════════════════

/**
 * Eventos publicados, ordenados por cuándo vuelven a ocurrir.
 *
 * El orden se calcula en JavaScript y no en SQL a propósito: la próxima
 * fecha de un evento semanal depende de qué día es hoy en Bogotá, y
 * expresar eso en SQL sería mucho más difícil de leer que ordenar un
 * puñado de filas en memoria. Una comunidad tiene decenas de eventos,
 * no millones.
 */
export async function getPublishedEvents(limit = 12): Promise<EventItem[]> {
  try {
    const rows = await db()`
      select * from events
      where status = 'published'
      order by created_at desc
    `
    const ayer = Date.now() - 36 * 60 * 60 * 1000

    return rows
      .map(toEventItem)
      // Un evento de fecha única que ya pasó deja de anunciarse; los
      // recurrentes siempre tienen una próxima vez.
      .filter((evento) => evento.next && evento.next.sortKey >= ayer)
      .sort((a, b) => a.next!.sortKey - b.next!.sortKey)
      .slice(0, limit)
  } catch (error) {
    console.error('[queries] no se pudieron leer los eventos:', (error as Error).message)
    return []
  }
}

export async function getAdminEvents(): Promise<{ items: EventItem[]; error: string | null }> {
  try {
    const rows = await db()`select * from events order by created_at desc`
    return { items: rows.map(toEventItem), error: null }
  } catch (error) {
    return { items: [], error: describeDbError((error as Error).message) }
  }
}

// ═══════════════════════════════════════════════════════════════════════
// Recursos
// ═══════════════════════════════════════════════════════════════════════

export async function getPublishedResources(limit = 24): Promise<ResourceItem[]> {
  try {
    const rows = await db()`
      select * from resources
      where status = 'published'
      order by featured desc, published_at desc nulls last
      limit ${limit}
    `
    return rows.map(toResourceItem)
  } catch (error) {
    console.error('[queries] no se pudieron leer los recursos:', (error as Error).message)
    return []
  }
}

/** Un recurso de texto por su slug, para su página de lectura. */
export async function getResourceBySlug(slug: string): Promise<ResourceItem | null> {
  try {
    const rows = await db()`
      select * from resources where slug = ${slug} and status = 'published' limit 1
    `
    return rows.length > 0 ? toResourceItem(rows[0]) : null
  } catch (error) {
    console.error('[queries] no se pudo leer el recurso:', (error as Error).message)
    return null
  }
}

export async function getAdminResources(): Promise<{ items: ResourceItem[]; error: string | null }> {
  try {
    const rows = await db()`select * from resources order by created_at desc`
    return { items: rows.map(toResourceItem), error: null }
  } catch (error) {
    return { items: [], error: describeDbError((error as Error).message) }
  }
}

// ═══════════════════════════════════════════════════════════════════════
// Secciones del sitio gratuito
// ═══════════════════════════════════════════════════════════════════════

/**
 * Las subpáginas activas con cuántas piezas publicadas tiene cada una.
 *
 * El conteo lo hace Postgres en el mismo viaje: traer las secciones y luego
 * preguntar una por una serían cinco consultas para pintar un bloque.
 */
export async function getSecciones(): Promise<Seccion[]> {
  try {
    const rows = await db()`
      select s.*, count(c.id) filter (where c.status = 'published') as publicados
      from secciones s
      left join content c on c.seccion_id = s.id
      where s.activa
      group by s.id
      order by s.orden, s.nombre
    `
    return rows.map(toSeccion)
  } catch (error) {
    console.error('[queries] no se pudieron leer las secciones:', (error as Error).message)
    return []
  }
}

export async function getSeccionPorSlug(slug: string): Promise<Seccion | null> {
  try {
    const rows = await db()`
      select * from secciones where slug = ${slug} and activa limit 1
    `
    return rows.length > 0 ? toSeccion(rows[0]) : null
  } catch (error) {
    console.error('[queries] no se pudo leer la sección:', (error as Error).message)
    return null
  }
}

/** Contenido publicado de una subpágina, lo más reciente primero. */
export async function getContenidoDeSeccion(seccionId: string, limit = 24): Promise<ContentItem[]> {
  try {
    const rows = await db()`
      select * from content
      where seccion_id = ${seccionId}::uuid and status = 'published'
      order by published_at desc nulls last
      limit ${limit}
    `
    return rows.map(toContentItem)
  } catch (error) {
    console.error('[queries] no se pudo leer el contenido de la sección:', (error as Error).message)
    return []
  }
}

/** El panel ve también las apagadas, para poder volver a encenderlas. */
export async function getAdminSecciones(): Promise<{ items: Seccion[]; error: string | null }> {
  try {
    const rows = await db()`
      select s.*, count(c.id) filter (where c.status = 'published') as publicados
      from secciones s
      left join content c on c.seccion_id = s.id
      group by s.id
      order by s.orden, s.nombre
    `
    return { items: rows.map(toSeccion), error: null }
  } catch (error) {
    return { items: [], error: describeDbError((error as Error).message) }
  }
}

// ═══════════════════════════════════════════════════════════════════════
// Escuelas de FORMA
// ═══════════════════════════════════════════════════════════════════════

export async function getEscuelas(): Promise<Escuela[]> {
  try {
    const rows = await db()`select * from escuelas where activa order by orden, nombre`
    return rows.map(toEscuela)
  } catch (error) {
    console.error('[queries] no se pudieron leer las escuelas:', (error as Error).message)
    return []
  }
}

export async function getEscuelaPorSlug(slug: string): Promise<Escuela | null> {
  try {
    const rows = await db()`select * from escuelas where slug = ${slug} and activa limit 1`
    return rows.length > 0 ? toEscuela(rows[0]) : null
  } catch (error) {
    console.error('[queries] no se pudo leer la escuela:', (error as Error).message)
    return null
  }
}

// ═══════════════════════════════════════════════════════════════════════
// Matrícula de FORMA
// ═══════════════════════════════════════════════════════════════════════

/**
 * Una promoción por escuela: a estas se apunta la gente.
 *
 * Las cuatro escuelas se pueden elegir siempre. Antes hacía falta pasar su
 * promoción a 'inscripciones' para que apareciera, y quien no lo supiera veía
 * una escuela vacía sin entender por qué: el alumno quedaba fuera por un
 * descuido del administrador, no por una decisión. Ahora el estado solo
 * decide **cuál** de las promociones de la escuela recibe a los nuevos.
 *
 * El orden del `case` es esa preferencia: la que está recibiendo gente, si no
 * la que ya arrancó, si no el borrador; y entre varias iguales, la más nueva.
 * Una promoción cerrada solo sale si la escuela no tiene ninguna otra.
 *
 * El conteo de inscritos va en una subconsulta para poder descartar las que
 * ya llenaron el cupo sin traerse todas las filas de inscripciones.
 */
export async function getCohortesParaInscribirse(): Promise<Cohorte[]> {
  try {
    const rows = await db()`
      select elegidas.* from (
        select distinct on (e.id)
          c.*,
          e.nombre as escuela_nombre,
          e.slug   as escuela_slug,
          e.color  as escuela_color,
          e.orden  as escuela_orden,
          (select count(*) from inscripciones i
            where i.cohorte_id = c.id and i.estado = 'aprobada') as inscritos
        from cohortes c
        join escuelas e on e.id = c.escuela_id
        where e.activa
        order by
          e.id,
          case c.estado
            when 'inscripciones' then 0
            when 'en_curso'      then 1
            when 'borrador'      then 2
            else 3
          end,
          c.created_at desc
      ) elegidas
      order by elegidas.escuela_orden, elegidas.fecha_inicio nulls last
    `
    return rows.map(toCohorte)
  } catch (error) {
    console.error('[queries] no se pudieron leer las cohortes:', (error as Error).message)
    return []
  }
}

export async function getCohortePorId(id: string): Promise<Cohorte | null> {
  try {
    const rows = await db()`
      select
        c.*,
        e.nombre as escuela_nombre,
        e.slug   as escuela_slug,
        e.color  as escuela_color,
        (select count(*) from inscripciones i
          where i.cohorte_id = c.id and i.estado = 'aprobada') as inscritos
      from cohortes c
      join escuelas e on e.id = c.escuela_id
      where c.id = ${id}::uuid
      limit 1
    `
    return rows.length > 0 ? toCohorte(rows[0]) : null
  } catch (error) {
    console.error('[queries] no se pudo leer la cohorte:', (error as Error).message)
    return null
  }
}

/** Las inscripciones de una persona, con sus pagos. Es lo que ve en su aula. */
export async function getInscripcionesDeUsuario(usuarioId: string): Promise<Inscripcion[]> {
  try {
    const sql = db()

    const [filas, pagos] = await Promise.all([
      sql`
        select
          i.*,
          c.nombre as cohorte_nombre,
          e.nombre as escuela_nombre,
          e.slug   as escuela_slug,
          e.color  as escuela_color
        from inscripciones i
        join cohortes c on c.id = i.cohorte_id
        join escuelas e on e.id = c.escuela_id
        where i.usuario_id = ${usuarioId}::uuid
        order by i.created_at desc
      `,
      sql`
        select p.*
        from pagos p
        join inscripciones i on i.id = p.inscripcion_id
        where i.usuario_id = ${usuarioId}::uuid
        order by p.created_at desc
      `,
    ])

    // Se cosen en memoria en vez de con un join: un join duplicaría la fila
    // de la inscripción por cada pago y habría que deshacerlo igual.
    const porInscripcion = new Map<string, ReturnType<typeof toPago>[]>()
    for (const fila of pagos) {
      const pago = toPago(fila)
      porInscripcion.set(pago.inscripcion_id, [
        ...(porInscripcion.get(pago.inscripcion_id) ?? []),
        pago,
      ])
    }

    return filas.map((fila) => {
      const inscripcion = toInscripcion(fila)
      return { ...inscripcion, pagos: porInscripcion.get(inscripcion.id) ?? [] }
    })
  } catch (error) {
    console.error('[queries] no se pudieron leer las inscripciones:', (error as Error).message)
    return []
  }
}

export type BandejaInscripciones = {
  items: Inscripcion[]
  pendientes: number
  error: string | null
}

/**
 * La bandeja del administrador.
 *
 * Trae los datos de contacto de quien se inscribe porque son justo los que
 * hacen falta para resolver un caso dudoso: llamar y preguntar por el pago.
 *
 * Los comprobantes NO se firman aquí. Cada uno se pide al abrirlo, por
 * /api/admin/comprobante/[id]: firmar veinte enlaces para que el admin mire
 * dos serían dieciocho viajes a Supabase para nada, y dejaría enlaces
 * válidos dentro del HTML de la página.
 */
export async function getBandejaInscripciones(
  estado?: EstadoInscripcion,
): Promise<BandejaInscripciones> {
  try {
    const sql = db()
    const filtro = estado ?? null

    const [filas, pagos, cuenta] = await Promise.all([
      sql`
        select
          i.*,
          c.nombre as cohorte_nombre,
          e.nombre as escuela_nombre,
          e.slug   as escuela_slug,
          e.color  as escuela_color,
          trim(u.nombre || ' ' || u.apellido) as usuario_nombre,
          u.email     as usuario_email,
          u.telefono  as usuario_telefono,
          u.documento as usuario_documento
        from inscripciones i
        join cohortes c on c.id = i.cohorte_id
        join escuelas e on e.id = c.escuela_id
        join usuarios u on u.id = i.usuario_id
        where (${filtro}::text is null or i.estado = ${filtro}::text)
        order by
          case when i.estado = 'pendiente' then 0 else 1 end,
          i.created_at desc
        limit 200
      `,
      sql`
        select p.* from pagos p order by p.created_at desc limit 500
      `,
      sql`select count(*) as n from inscripciones where estado = 'pendiente'`,
    ])

    const porInscripcion = new Map<string, ReturnType<typeof toPago>[]>()
    for (const fila of pagos) {
      const pago = toPago(fila)
      porInscripcion.set(pago.inscripcion_id, [
        ...(porInscripcion.get(pago.inscripcion_id) ?? []),
        pago,
      ])
    }

    return {
      items: filas.map((fila) => {
        const inscripcion = toInscripcion(fila)
        return { ...inscripcion, pagos: porInscripcion.get(inscripcion.id) ?? [] }
      }),
      pendientes: Number(cuenta[0].n),
      error: null,
    }
  } catch (error) {
    return { items: [], pendientes: 0, error: describeDbError((error as Error).message) }
  }
}

/** Todas las cohortes para el panel, incluidas las de borrador. */
export async function getAdminCohortes(): Promise<{ items: Cohorte[]; error: string | null }> {
  try {
    const rows = await db()`
      select
        c.*,
        e.nombre as escuela_nombre,
        e.slug   as escuela_slug,
        e.color  as escuela_color,
        (select count(*) from inscripciones i
          where i.cohorte_id = c.id and i.estado = 'aprobada') as inscritos
      from cohortes c
      join escuelas e on e.id = c.escuela_id
      order by e.orden, c.created_at desc
    `
    return { items: rows.map(toCohorte), error: null }
  } catch (error) {
    return { items: [], error: describeDbError((error as Error).message) }
  }
}

/** Los códigos de acceso, para que el admin vea cuáles siguen vivos. */
export async function getCodigosAcceso(): Promise<CodigoAcceso[]> {
  try {
    const rows = await db()`
      select
        k.*,
        c.nombre as cohorte_nombre,
        e.nombre as escuela_nombre,
        e.color  as escuela_color
      from codigos_acceso k
      join cohortes c on c.id = k.cohorte_id
      join escuelas e on e.id = c.escuela_id
      order by k.created_at desc
      limit 100
    `
    return rows.map(toCodigoAcceso)
  } catch (error) {
    console.error('[queries] no se pudieron leer los códigos:', (error as Error).message)
    return []
  }
}

/** La ruta del comprobante de un pago, para poder firmarla. */
export async function getRutaComprobante(pagoId: string): Promise<string | null> {
  try {
    const rows = await db()`select comprobante_path from pagos where id = ${pagoId}::uuid limit 1`
    return rows.length > 0 ? (rows[0].comprobante_path as string) : null
  } catch (error) {
    console.error('[queries] no se pudo leer el comprobante:', (error as Error).message)
    return null
  }
}


// ═══════════════════════════════════════════════════════════════════════
//   EL CATÁLOGO DE FORMA — módulos, clases y materiales
// ═══════════════════════════════════════════════════════════════════════

/**
 * El aula: los módulos publicados de las escuelas donde está aprobada, con
 * sus clases y con qué tiene abierto.
 *
 * Son cuatro consultas en paralelo que se cosen en memoria. Un solo join
 * traería la fila del módulo repetida por cada clase y por cada acceso, y
 * habría que deshacerlo igual.
 */
export async function getModulosParaUsuario(usuarioId: string): Promise<Modulo[]> {
  try {
    const sql = db()

    const [modulos, clases, accesos, pendientes] = await Promise.all([
      sql`
        select
          m.*,
          e.nombre as escuela_nombre,
          e.slug   as escuela_slug,
          e.color  as escuela_color
        from modulos m
        join escuelas e on e.id = m.escuela_id
        where m.publicado and exists (
          select 1 from inscripciones i
          join cohortes co on co.id = i.cohorte_id
          where i.usuario_id = ${usuarioId}::uuid
            and i.estado = 'aprobada'
            and co.escuela_id = m.escuela_id
        )
        order by e.orden, m.numero
      `,
      sql`
        select
          c.*,
          (select count(*) from materiales ma where ma.clase_id = c.id) as materiales_n
        from clases c
        join modulos m on m.id = c.modulo_id
        where c.publicada and m.publicado and exists (
          select 1 from inscripciones i
          join cohortes co on co.id = i.cohorte_id
          where i.usuario_id = ${usuarioId}::uuid
            and i.estado = 'aprobada'
            and co.escuela_id = m.escuela_id
        )
        order by m.numero, c.numero
      `,
      sql`
        select modulo_id, clase_id, created_at
        from accesos
        where usuario_id = ${usuarioId}::uuid
      `,
      sql`
        select p.modulo_id
        from pagos p
        join inscripciones i on i.id = p.inscripcion_id
        where i.usuario_id = ${usuarioId}::uuid
          and p.estado = 'pendiente'
          and p.modulo_id is not null
      `,
    ])

    const porModulo = new Map<string, Clase[]>()
    for (const fila of clases) {
      const clase = toClase(fila)
      porModulo.set(clase.modulo_id, [...(porModulo.get(clase.modulo_id) ?? []), clase])
    }

    const desdeCuando = new Map<string, string>()
    for (const fila of accesos) {
      if (!fila.modulo_id) continue
      const cuando = fila.created_at instanceof Date
        ? fila.created_at.toISOString()
        : String(fila.created_at)
      desdeCuando.set(fila.modulo_id as string, cuando)
    }

    const esperando = new Set(pendientes.map((fila) => fila.modulo_id as string))

    return modulos.map((fila) => {
      const modulo = toModulo(fila)
      return {
        ...modulo,
        clases: porModulo.get(modulo.id) ?? [],
        tieneAcceso: desdeCuando.has(modulo.id),
        accesoDesde: desdeCuando.get(modulo.id) ?? null,
        pagoPendiente: esperando.has(modulo.id),
      }
    })
  } catch (error) {
    console.error('[queries] no se pudo leer el aula:', (error as Error).message)
    return []
  }
}

/** Un módulo con los datos de su escuela. Para la pantalla de compra. */
export async function getModuloPorId(id: string): Promise<Modulo | null> {
  try {
    const rows = await db()`
      select
        m.*,
        e.nombre as escuela_nombre,
        e.slug   as escuela_slug,
        e.color  as escuela_color
      from modulos m
      join escuelas e on e.id = m.escuela_id
      where m.id = ${id}::uuid
      limit 1
    `
    return rows.length > 0 ? toModulo(rows[0]) : null
  } catch (error) {
    console.error('[queries] no se pudo leer el módulo:', (error as Error).message)
    return null
  }
}

/** Los materiales de una clase. Las URLs se firman aparte, con lib/acceso. */
export async function getMaterialesDeClase(claseId: string): Promise<Material[]> {
  try {
    const rows = await db()`
      select * from materiales where clase_id = ${claseId}::uuid order by orden, created_at
    `
    return rows.map(toMaterial)
  } catch (error) {
    console.error('[queries] no se pudieron leer los materiales:', (error as Error).message)
    return []
  }
}

export type CatalogoAdmin = {
  modulos: Modulo[]
  error: string | null
}

/**
 * Todo el catálogo para el panel, publicado o no.
 *
 * Son 40 módulos y 240 clases: caben de sobra en dos consultas, y tenerlo
 * todo de una vez deja al administrador moverse por el árbol sin recargar.
 */
export async function getCatalogoAdmin(): Promise<CatalogoAdmin> {
  try {
    const sql = db()

    const [modulos, clases] = await Promise.all([
      sql`
        select
          m.*,
          e.nombre as escuela_nombre,
          e.slug   as escuela_slug,
          e.color  as escuela_color,
          (select count(*) from accesos a where a.modulo_id = m.id) as alumnos_n
        from modulos m
        join escuelas e on e.id = m.escuela_id
        order by e.orden, m.numero
      `,
      sql`
        select
          c.*,
          (select count(*) from materiales ma where ma.clase_id = c.id) as materiales_n
        from clases c
        order by c.numero
      `,
    ])

    const porModulo = new Map<string, Clase[]>()
    for (const fila of clases) {
      const clase = toClase(fila)
      porModulo.set(clase.modulo_id, [...(porModulo.get(clase.modulo_id) ?? []), clase])
    }

    return {
      modulos: modulos.map((fila) => ({
        ...toModulo(fila),
        clases: porModulo.get(fila.id as string) ?? [],
      })),
      error: null,
    }
  } catch (error) {
    return { modulos: [], error: describeDbError((error as Error).message) }
  }
}

/** Una clase con su módulo y su escuela, para la pantalla del panel. */
export async function getClaseAdmin(claseId: string) {
  try {
    const rows = await db()`
      select
        c.*,
        m.id      as modulo_id,
        m.numero  as modulo_numero,
        m.nombre  as modulo_nombre,
        e.nombre  as escuela_nombre,
        e.color   as escuela_color
      from clases c
      join modulos m on m.id = c.modulo_id
      join escuelas e on e.id = m.escuela_id
      where c.id = ${claseId}::uuid
      limit 1
    `

    if (rows.length === 0) return null

    return {
      clase: toClase(rows[0]),
      moduloNumero: Number(rows[0].modulo_numero),
      moduloNombre: rows[0].modulo_nombre as string,
      escuelaNombre: rows[0].escuela_nombre as string,
      escuelaColor: rows[0].escuela_color as string,
    }
  } catch (error) {
    console.error('[queries] no se pudo leer la clase:', (error as Error).message)
    return null
  }
}


export type PagoDeModulo = {
  id: string
  usuario_id: string
  usuario_nombre: string
  usuario_email: string
  usuario_telefono: string | null
  modulo_id: string
  modulo_numero: number
  modulo_nombre: string
  modulo_precio: number
  escuela_nombre: string
  escuela_color: string
  monto_cop: number | null
  metodo: string | null
  referencia: string | null
  estado: string
  created_at: string
}

/**
 * Los pagos de módulos sueltos que esperan revisión.
 *
 * Van aparte de la bandeja de inscripciones porque son otra pregunta: allí
 * se decide si alguien entra a la escuela, aquí si se le abre el módulo 7 a
 * quien lleva seis meses dentro. Solo salen los de gente ya aprobada; el
 * pago del módulo 1 viaja con su inscripción y se resuelve allá.
 */
export async function getPagosDeModulos(): Promise<PagoDeModulo[]> {
  try {
    const rows = await db()`
      select
        p.id, p.monto_cop, p.metodo, p.referencia, p.estado, p.created_at,
        i.usuario_id,
        trim(u.nombre || ' ' || u.apellido) as usuario_nombre,
        u.email    as usuario_email,
        u.telefono as usuario_telefono,
        m.id     as modulo_id,
        m.numero as modulo_numero,
        m.nombre as modulo_nombre,
        m.precio_cop as modulo_precio,
        e.nombre as escuela_nombre,
        e.color  as escuela_color
      from pagos p
      join inscripciones i on i.id = p.inscripcion_id
      join usuarios u on u.id = i.usuario_id
      join modulos m on m.id = p.modulo_id
      join escuelas e on e.id = m.escuela_id
      where p.modulo_id is not null
        and p.estado = 'pendiente'
        and i.estado = 'aprobada'
      order by p.created_at desc
      limit 200
    `

    return rows.map((fila) => ({
      ...(fila as unknown as PagoDeModulo),
      modulo_numero: Number(fila.modulo_numero),
      modulo_precio: Number(fila.modulo_precio),
      monto_cop: fila.monto_cop == null ? null : Number(fila.monto_cop),
      created_at:
        fila.created_at instanceof Date ? fila.created_at.toISOString() : String(fila.created_at),
    }))
  } catch (error) {
    console.error('[queries] no se pudieron leer los pagos:', (error as Error).message)
    return []
  }
}

/* ─────────────────────────── PERSONAS DE FORMA ─────────────────────────── */

export type EscuelaDePersona = {
  nombre: string
  color: string
  estado: EstadoInscripcion
}

export type Persona = {
  id: string
  nombre: string
  email: string
  telefono: string | null
  documento: string | null
  rol: string
  activo: boolean
  creada_en: string
  ultimo_acceso: string | null
  escuelas: EscuelaDePersona[]
  modulos: ModuloDePersona[]
}

/** Un módulo que la persona ya tiene abierto, y por qué vía lo consiguió. */
export type ModuloDePersona = {
  modulo_id: string
  numero: number
  nombre: string
  escuela_nombre: string
  escuela_color: string
  /** 'regalo' es el único que el panel puede retirar; el resto depende del pago. */
  via: string
}

/** Para el selector de "abrir un módulo a mano": el catálogo entero, plano. */
export type ModuloElegible = {
  id: string
  numero: number
  nombre: string
  publicado: boolean
  escuela_id: string
  escuela_nombre: string
}

function aIso(valor: unknown): string | null {
  if (valor == null) return null
  return valor instanceof Date ? valor.toISOString() : String(valor)
}

/**
 * Todas las personas registradas, con lo justo para saber en qué punto está
 * cada una: si solo creó la cuenta, si ya pidió entrar a una escuela, o si ya
 * tiene módulos abiertos.
 *
 * Son tres consultas en paralelo cruzadas en memoria. Un solo SQL con dos
 * subconsultas agregadas daría lo mismo, pero así cada una se lee sola y el
 * número de personas cabe de sobra en una página.
 *
 * Nunca se selecciona password_hash: no hace falta para pintar la lista y lo
 * que no sale de la base no se puede filtrar por accidente en el HTML.
 */
export async function getPersonas(): Promise<{ items: Persona[]; error?: string }> {
  try {
    const sql = db()

    const [personas, inscripciones, accesos] = await Promise.all([
      sql`
        select id, nombre, apellido, email, telefono, documento,
               rol, activo, created_at, ultimo_acceso
        from usuarios
        order by created_at desc
        limit 500
      `,
      sql`
        select i.usuario_id, i.estado,
               e.nombre as escuela_nombre,
               e.color  as escuela_color
        from inscripciones i
        join cohortes c on c.id = i.cohorte_id
        join escuelas e on e.id = c.escuela_id
        order by i.created_at
      `,
      sql`
        select a.usuario_id, a.via,
               m.id     as modulo_id,
               m.numero as modulo_numero,
               m.nombre as modulo_nombre,
               e.nombre as escuela_nombre,
               e.color  as escuela_color
        from accesos a
        join modulos m on m.id = a.modulo_id
        join escuelas e on e.id = m.escuela_id
        where a.modulo_id is not null
        order by e.orden, m.numero
      `,
    ])

    const porPersona = new Map<string, EscuelaDePersona[]>()
    for (const fila of inscripciones) {
      const id = fila.usuario_id as string
      porPersona.set(id, [
        ...(porPersona.get(id) ?? []),
        {
          nombre: fila.escuela_nombre as string,
          color: fila.escuela_color as string,
          estado: fila.estado as EstadoInscripcion,
        },
      ])
    }

    const modulosPor = new Map<string, ModuloDePersona[]>()
    for (const fila of accesos) {
      const id = fila.usuario_id as string
      modulosPor.set(id, [
        ...(modulosPor.get(id) ?? []),
        {
          modulo_id: fila.modulo_id as string,
          numero: Number(fila.modulo_numero),
          nombre: fila.modulo_nombre as string,
          escuela_nombre: fila.escuela_nombre as string,
          escuela_color: fila.escuela_color as string,
          via: fila.via as string,
        },
      ])
    }

    return {
      items: personas.map((fila) => {
        const id = fila.id as string

        return {
          id,
          nombre: `${fila.nombre as string} ${(fila.apellido as string) ?? ''}`.trim(),
          email: fila.email as string,
          telefono: (fila.telefono as string | null) ?? null,
          documento: (fila.documento as string | null) ?? null,
          rol: fila.rol as string,
          activo: Boolean(fila.activo),
          creada_en: aIso(fila.created_at)!,
          ultimo_acceso: aIso(fila.ultimo_acceso),
          escuelas: porPersona.get(id) ?? [],
          modulos: modulosPor.get(id) ?? [],
        }
      }),
    }
  } catch (error) {
    console.error('[queries] no se pudieron leer las personas:', (error as Error).message)
    return { items: [], error: (error as Error).message }
  }
}

/**
 * El catálogo entero en una lista plana, para el selector de "abrir un módulo
 * a mano". Son 40 filas de tres columnas: no hay nada que paginar.
 */
export async function getModulosElegibles(): Promise<ModuloElegible[]> {
  try {
    const filas = await db()`
      select m.id, m.numero, m.nombre, m.publicado,
             e.id     as escuela_id,
             e.nombre as escuela_nombre
      from modulos m
      join escuelas e on e.id = m.escuela_id
      where e.activa
      order by e.orden, m.numero
    `

    return filas.map((fila) => ({
      id: fila.id as string,
      numero: Number(fila.numero),
      nombre: fila.nombre as string,
      publicado: Boolean(fila.publicado),
      escuela_id: fila.escuela_id as string,
      escuela_nombre: fila.escuela_nombre as string,
    }))
  } catch (error) {
    console.error('[queries] no se pudo leer el catálogo:', (error as Error).message)
    return []
  }
}
