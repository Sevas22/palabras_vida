import 'server-only'
import type { ModuloParaAbrir } from '@/lib/catalogo'
import { db } from '@/lib/db'
import { toContentItem, type ContentItem, type ContentKind } from '@/lib/content'
import { toEventItem, type EventItem } from '@/lib/events'
import { toResourceItem, type ResourceItem } from '@/lib/resources'
import { toSeccion, type Seccion } from '@/lib/secciones'
import { toEscuela, type Escuela } from '@/lib/escuelas'
import { estadoDeModulo, type EstadoPagoModulo } from '@/lib/progreso'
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
  type EstadoPago,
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
          (select ca.codigo from codigos_acceso ca where ca.id = i.codigo_id) as cupon,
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
          (select ca.codigo from codigos_acceso ca where ca.id = i.codigo_id) as cupon,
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
        limit 1000
      `,
      sql`
        select p.* from pagos p order by p.created_at desc limit 3000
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

    // Las escuelas donde la persona está aprobada. Todo lo demás cuelga de aquí.
    const [modulos, clases, totales, accesos, hechas, pagos] = await Promise.all([
      sql`
        select
          m.*,
          e.nombre as escuela_nombre,
          e.slug   as escuela_slug,
          e.color  as escuela_color
        from modulos m
        join escuelas e on e.id = m.escuela_id
        where exists (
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
      // Todas las clases cuentan para terminar, publicadas o no: un módulo a
      // medio cargar no puede darse por terminado.
      sql`
        select modulo_id, count(*) as n from clases group by modulo_id
      `,
      sql`
        select a.modulo_id, a.clase_id, a.created_at, c.modulo_id as modulo_de_clase
        from accesos a
        left join clases c on c.id = a.clase_id
        where a.usuario_id = ${usuarioId}::uuid
      `,
      sql`
        select clase_id from progreso_clases where usuario_id = ${usuarioId}::uuid
      `,
      sql`
        select distinct on (p.modulo_id)
          p.id, p.modulo_id, p.estado, p.nota, p.created_at
        from pagos p
        join inscripciones i on i.id = p.inscripcion_id
        where i.usuario_id = ${usuarioId}::uuid
          and p.tipo = 'modulo'
          and p.modulo_id is not null
        order by p.modulo_id, p.created_at desc
      `,
    ])

    const vistas = new Set(hechas.map((fila) => fila.clase_id as string))

    const sueltasDe = new Map<string, string[]>()
    for (const fila of accesos) {
      if (!fila.clase_id) continue
      const modulo = fila.modulo_de_clase as string
      sueltasDe.set(modulo, [...(sueltasDe.get(modulo) ?? []), fila.clase_id as string])
    }
    const sueltas = new Set([...sueltasDe.values()].flat())

    const porModulo = new Map<string, Clase[]>()
    for (const fila of clases) {
      const clase = {
        ...toClase(fila),
        completada: vistas.has(fila.id as string),
        suelta: sueltas.has(fila.id as string),
      }
      porModulo.set(clase.modulo_id, [...(porModulo.get(clase.modulo_id) ?? []), clase])
    }

    const totalDe = new Map(totales.map((fila) => [fila.modulo_id as string, Number(fila.n)]))

    const desdeCuando = new Map<string, string>()
    for (const fila of accesos) {
      if (!fila.modulo_id) continue
      desdeCuando.set(fila.modulo_id as string, aIso(fila.created_at)!)
    }

    // Las completadas se cuentan sobre todas las clases del módulo, no solo
    // las que ve: marcar una clase que luego se despublicó sigue contando.
    const completadasDe = new Map<string, number>()
    if (vistas.size > 0) {
      const filas = await sql`
        select modulo_id, count(*) as n
        from clases
        where id = any(${[...vistas]}::uuid[])
        group by modulo_id
      `
      for (const fila of filas) completadasDe.set(fila.modulo_id as string, Number(fila.n))
    }

    const pagoDe = new Map(
      pagos.map((fila) => [
        fila.modulo_id as string,
        {
          id: fila.id as string,
          estado: fila.estado as EstadoPagoModulo,
          nota: (fila.nota as string | null) ?? null,
          creado: aIso(fila.created_at)!,
        },
      ]),
    )

    return modulos.map((fila) => {
      const modulo = toModulo(fila)
      const tieneAcceso = desdeCuando.has(modulo.id)
      const totalClases = totalDe.get(modulo.id) ?? 0
      const completadas = completadasDe.get(modulo.id) ?? 0
      const ultimoPago = pagoDe.get(modulo.id) ?? null
      const clasesSueltas = sueltasDe.get(modulo.id) ?? []

      return {
        ...modulo,
        clases: modulo.publicado ? (porModulo.get(modulo.id) ?? []) : [],
        tieneAcceso,
        accesoDesde: desdeCuando.get(modulo.id) ?? null,
        pagoPendiente: ultimoPago?.estado === 'pendiente',
        totalClases,
        completadas,
        clasesSueltas,
        ultimoPago,
        estado: estadoDeModulo({
          tieneAcceso,
          totalClases,
          completadas,
          clasesSueltas: clasesSueltas.length,
          ultimoPago,
        }),
      }
    })
  } catch (error) {
    console.error('[queries] no se pudo leer el aula:', (error as Error).message)
    return []
  }
}

/** Todos los módulos con sus clases, para que el encargado elija qué abrir. */
export async function getModulosParaAbrir(): Promise<ModuloParaAbrir[]> {
  try {
    const filas = await db()`
      select m.id, m.numero, e.slug,
        coalesce(
          json_agg(json_build_object(
            'id', c.id, 'numero', c.numero, 'titulo', c.titulo, 'precio_cop', c.precio_cop
          ) order by c.numero) filter (where c.id is not null),
          '[]'
        ) as clases
      from modulos m
      join escuelas e on e.id = m.escuela_id
      left join clases c on c.modulo_id = m.id
      group by m.id, m.numero, e.slug, e.orden
      order by e.orden, m.numero
    `
    return filas.map((f) => ({
      id: f.id as string,
      numero: Number(f.numero),
      escuela_slug: f.slug as string,
      clases: f.clases as ModuloParaAbrir['clases'],
    }))
  } catch (error) {
    console.error('[queries] no se pudieron leer los módulos para abrir:', (error as Error).message)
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
          (select count(distinct a.usuario_id) from accesos a
            left join clases ca on ca.id = a.clase_id
            where a.modulo_id = m.id or ca.modulo_id = m.id) as alumnos_n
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

    const hermanas = await db()`
      select c.id, c.numero, c.titulo,
             (select count(*) from materiales ma where ma.clase_id = c.id) as materiales_n
      from clases c
      where c.modulo_id = ${rows[0].modulo_id as string}::uuid
      order by c.numero
    `

    return {
      clase: toClase(rows[0]),
      hermanas: hermanas.map((h) => ({
        id: h.id as string,
        numero: Number(h.numero),
        titulo: h.titulo as string,
        materiales: Number(h.materiales_n),
      })),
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

function aIso(valor: unknown): string | null {
  if (valor == null) return null
  return valor instanceof Date ? valor.toISOString() : String(valor)
}

// ═══════════════════════════════════════════════════════════════════════
//   ESTUDIANTES — la vista del super admin sobre cada alumno
// ═══════════════════════════════════════════════════════════════════════

export type ResumenEstudiante = {
  id: string
  nombre: string
  email: string
  telefono: string | null
  activo: boolean
  creada_en: string
  ultimo_acceso: string | null
  escuelas: { nombre: string; color: string; estado: EstadoInscripcion }[]
  /** El módulo más alto que tiene abierto, por escuela. */
  moduloActual: { escuela: string; numero: number } | null
  clasesHechas: number
  /** Cosas que esperan al administrador: matrícula o pagos de módulo en revisión. */
  porRevisar: number
}

/**
 * La lista de alumnos del panel.
 *
 * Solo estudiantes: el administrador no necesita verse a sí mismo en la
 * lista de a quién atender.
 */
export async function getEstudiantes(): Promise<{ items: ResumenEstudiante[]; error?: string }> {
  try {
    const sql = db()

    const [personas, inscripciones, modulos, progreso, pendientes] = await Promise.all([
      sql`
        select id, nombre, apellido, email, telefono, activo, created_at, ultimo_acceso
        from usuarios
        where rol = 'estudiante'
        order by created_at desc
        limit 1000
      `,
      sql`
        select i.usuario_id, i.estado, e.nombre, e.color
        from inscripciones i
        join cohortes c on c.id = i.cohorte_id
        join escuelas e on e.id = c.escuela_id
        order by e.orden
      `,
      sql`
        select distinct on (a.usuario_id)
          a.usuario_id, m.numero, e.nombre as escuela
        from accesos a
        left join clases c on c.id = a.clase_id
        join modulos m on m.id = coalesce(a.modulo_id, c.modulo_id)
        join escuelas e on e.id = m.escuela_id
        order by a.usuario_id, m.numero desc
      `,
      sql`select usuario_id, count(*) as n from progreso_clases group by usuario_id`,
      sql`
        select i.usuario_id, count(*) as n
        from pagos p
        join inscripciones i on i.id = p.inscripcion_id
        where p.estado = 'pendiente'
        group by i.usuario_id
      `,
    ])

    const escuelasDe = new Map<string, ResumenEstudiante['escuelas']>()
    for (const fila of inscripciones) {
      const id = fila.usuario_id as string
      escuelasDe.set(id, [
        ...(escuelasDe.get(id) ?? []),
        { nombre: fila.nombre as string, color: fila.color as string, estado: fila.estado as EstadoInscripcion },
      ])
    }

    const actual = new Map(
      modulos.map((fila) => [
        fila.usuario_id as string,
        { escuela: fila.escuela as string, numero: Number(fila.numero) },
      ]),
    )
    const hechas = new Map(progreso.map((fila) => [fila.usuario_id as string, Number(fila.n)]))
    const revisar = new Map(pendientes.map((fila) => [fila.usuario_id as string, Number(fila.n)]))

    return {
      items: personas.map((fila) => {
        const id = fila.id as string
        return {
          id,
          nombre: `${fila.nombre as string} ${(fila.apellido as string) ?? ''}`.trim(),
          email: fila.email as string,
          telefono: (fila.telefono as string | null) ?? null,
          activo: Boolean(fila.activo),
          creada_en: aIso(fila.created_at)!,
          ultimo_acceso: aIso(fila.ultimo_acceso),
          escuelas: escuelasDe.get(id) ?? [],
          moduloActual: actual.get(id) ?? null,
          clasesHechas: hechas.get(id) ?? 0,
          porRevisar: revisar.get(id) ?? 0,
        }
      }),
    }
  } catch (error) {
    console.error('[queries] no se pudieron leer los estudiantes:', (error as Error).message)
    return { items: [], error: (error as Error).message }
  }
}

export type PagoDeFicha = {
  id: string
  tipo: 'matricula' | 'modulo'
  estado: EstadoPago
  concepto: string
  monto_cop: number | null
  metodo: string | null
  referencia: string | null
  nota: string | null
  tieneComprobante: boolean
  modulo_id: string | null
  creado: string
  revisado_en: string | null
}

export type InscripcionDeFicha = Inscripcion & {
  escuela_id: string
  cohorte_precio: number | null
  matricula: PagoDeFicha | null
}

/** Lo que respondió en el formulario de Google (migración 0013). */
export type FormularioPrevio = {
  escuelas: string[]
  pais: string
  congregacion: string | null
  autorizacion: string | null
  pago: string
}

export type FichaEstudiante = {
  usuario: {
    id: string
    nombre: string
    apellido: string
    email: string
    telefono: string | null
    documento: string | null
    rol: string
    activo: boolean
    creada_en: string
    ultimo_acceso: string | null
    formulario: FormularioPrevio | null
  }
  inscripciones: InscripcionDeFicha[]
  modulos: Modulo[]
  pagos: PagoDeFicha[]
}

function toPagoDeFicha(fila: Record<string, unknown>): PagoDeFicha {
  return {
    id: fila.id as string,
    tipo: fila.tipo as 'matricula' | 'modulo',
    estado: fila.estado as EstadoPago,
    concepto: (fila.concepto as string) ?? '',
    monto_cop: fila.monto_cop == null ? null : Number(fila.monto_cop),
    metodo: (fila.metodo as string | null) ?? null,
    referencia: (fila.referencia as string | null) ?? null,
    nota: (fila.nota as string | null) ?? null,
    tieneComprobante: Boolean(fila.comprobante_path),
    modulo_id: (fila.modulo_id as string | null) ?? null,
    creado: aIso(fila.created_at)!,
    revisado_en: aIso(fila.revisado_en),
  }
}

/** Todo lo que el administrador necesita para decidir sobre una persona. */
export async function getFichaEstudiante(usuarioId: string): Promise<FichaEstudiante | null> {
  try {
    const sql = db()

    const [usuarios, inscripciones, pagos] = await Promise.all([
      sql`
        select id, nombre, apellido, email, telefono, documento, rol, activo,
               created_at, ultimo_acceso, formulario
        from usuarios where id = ${usuarioId}::uuid
      `,
      sql`
        select
          i.*,
          c.nombre     as cohorte_nombre,
          c.precio_cop as cohorte_precio,
          e.id     as escuela_id,
          e.nombre as escuela_nombre,
          e.slug   as escuela_slug,
          e.color  as escuela_color
        from inscripciones i
        join cohortes c on c.id = i.cohorte_id
        join escuelas e on e.id = c.escuela_id
        where i.usuario_id = ${usuarioId}::uuid
        order by e.orden
      `,
      sql`
        select p.*
        from pagos p
        join inscripciones i on i.id = p.inscripcion_id
        where i.usuario_id = ${usuarioId}::uuid
        order by p.created_at desc
      `,
    ])

    if (usuarios.length === 0) return null
    const u = usuarios[0]

    const todos = pagos.map(toPagoDeFicha)
    const matriculaDe = new Map<string, PagoDeFicha>()
    for (const fila of pagos) {
      if (fila.tipo !== 'matricula') continue
      const id = fila.inscripcion_id as string
      if (!matriculaDe.has(id)) matriculaDe.set(id, toPagoDeFicha(fila))
    }

    return {
      usuario: {
        id: u.id as string,
        nombre: u.nombre as string,
        apellido: (u.apellido as string) ?? '',
        email: u.email as string,
        telefono: (u.telefono as string | null) ?? null,
        documento: (u.documento as string | null) ?? null,
        rol: u.rol as string,
        activo: Boolean(u.activo),
        creada_en: aIso(u.created_at)!,
        ultimo_acceso: aIso(u.ultimo_acceso),
        formulario: (u.formulario as FormularioPrevio | null) ?? null,
      },
      inscripciones: inscripciones.map((fila) => ({
        ...toInscripcion(fila),
        escuela_id: fila.escuela_id as string,
        cohorte_precio: fila.cohorte_precio == null ? null : Number(fila.cohorte_precio),
        matricula: matriculaDe.get(fila.id as string) ?? null,
      })),
      modulos: await getModulosParaUsuario(usuarioId),
      pagos: todos,
    }
  } catch (error) {
    console.error('[queries] no se pudo leer la ficha:', (error as Error).message)
    return null
  }
}

/** Dónde consignar para la escuela de un módulo: lo ve el alumno al pagarlo. */
export async function getDatosPagoDeModulo(moduloId: string): Promise<string> {
  try {
    const filas = await db()`
      select co.datos_pago
      from modulos m
      join cohortes co on co.escuela_id = m.escuela_id
      where m.id = ${moduloId}::uuid and co.datos_pago <> ''
      order by case when co.estado in ('inscripciones', 'en_curso') then 0 else 1 end,
               co.created_at desc
      limit 1
    `
    return (filas[0]?.datos_pago as string) ?? ''
  } catch {
    return ''
  }
}
