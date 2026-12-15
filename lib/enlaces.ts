import 'server-only'
import { db } from '@/lib/db'
import { cifrarPassword } from '@/lib/passwords'
import { hashDelToken, tokenNuevo, type Rol } from '@/lib/sesion'

/**
 * Enlaces de un solo uso para crear o recuperar la contraseña.
 *
 * Abrir el enlace NO lo gasta: WhatsApp lo visita para armar la vista previa
 * y lo quemaría antes de que la persona lo toque. Solo se gasta al guardar.
 */
export type MotivoEnlace = 'activacion' | 'recuperacion'

const DIAS: Record<MotivoEnlace, number> = { activacion: 15, recuperacion: 2 }

export type EnlaceCreado = {
  token: string
  motivo: MotivoEnlace
  dias: number
  nombre: string
  email: string
  telefono: string | null
}

/**
 * Crea el enlace y anula los anteriores de esa persona.
 *
 * Solo para estudiantes activos: con la clave compartida del panel no se
 * puede fabricar la entrada a la cuenta de un administrador.
 */
export async function crearEnlace(usuarioId: string, creadoPor: string | null): Promise<EnlaceCreado | null> {
  const sql = db()
  const filas = await sql`
    select nombre, email, telefono, clave_pendiente
    from usuarios
    where id = ${usuarioId}::uuid and rol = 'estudiante' and activo
  `
  if (filas.length === 0) return null

  const persona = filas[0]
  const motivo: MotivoEnlace = persona.clave_pendiente ? 'activacion' : 'recuperacion'
  const token = tokenNuevo()
  const expira = new Date(Date.now() + DIAS[motivo] * 86_400_000).toISOString()

  await sql`
    with anulados as (
      update enlaces_acceso set expira_en = now()
      where usuario_id = ${usuarioId}::uuid and usado_en is null and expira_en > now()
    )
    insert into enlaces_acceso (usuario_id, token_hash, motivo, expira_en, creado_por)
    values (${usuarioId}::uuid, ${await hashDelToken(token)}, ${motivo}, ${expira}, ${creadoPor}::uuid)
  `

  return {
    token,
    motivo,
    dias: DIAS[motivo],
    nombre: persona.nombre as string,
    email: persona.email as string,
    telefono: (persona.telefono as string | null) ?? null,
  }
}

/**
 * El enlace que la persona pide por correo: dura una hora.
 *
 * Lo puede pedir cualquiera que sepa el correo, así que NO anula el que la
 * escuela ya le mandó por WhatsApp, y hay un tope por cuenta: uno por minuto
 * y cinco al día. Devuelve null si la cuenta no existe o llegó al tope.
 */
export async function crearEnlacePorCorreo(email: string) {
  const token = tokenNuevo()
  const filas = await db()`
    with persona as (
      select id, nombre, email, clave_pendiente
      from usuarios u
      where email = ${email} and rol = 'estudiante' and activo
        and not exists (
          select 1 from enlaces_acceso e
          where e.usuario_id = u.id and e.canal = 'correo' and e.created_at > now() - interval '1 minute'
        )
        and (
          select count(*) from enlaces_acceso e
          where e.usuario_id = u.id and e.canal = 'correo' and e.created_at > now() - interval '1 day'
        ) < 5
    ),
    creado as (
      insert into enlaces_acceso (usuario_id, token_hash, motivo, expira_en, canal)
      select id, ${await hashDelToken(token)},
        case when clave_pendiente then 'activacion' else 'recuperacion' end,
        now() + interval '1 hour', 'correo'
      from persona
    )
    select nombre, email from persona
  `
  if (filas.length === 0) return null
  return { token, nombre: filas[0].nombre as string, email: filas[0].email as string }
}

/** A quién pertenece un enlace vigente, o null. No lo gasta. */
export async function leerEnlace(token: string) {
  const filas = await db()`
    select u.nombre, u.email, e.motivo, u.acepta_datos_en is null as pide_consentimiento
    from enlaces_acceso e
    join usuarios u on u.id = e.usuario_id
    where e.token_hash = ${await hashDelToken(token)}
      and e.usado_en is null and e.expira_en > now() and u.activo
  `
  if (filas.length === 0) return null
  return {
    nombre: filas[0].nombre as string,
    email: filas[0].email as string,
    motivo: filas[0].motivo as MotivoEnlace,
    pideConsentimiento: Boolean(filas[0].pide_consentimiento),
  }
}

/**
 * Gasta el enlace y guarda la clave en una sola sentencia: si dos peticiones
 * llegan a la vez, solo una encuentra el enlace sin usar. También cierra las
 * sesiones abiertas, por si alguien más estaba dentro.
 */
export async function usarEnlace(token: string, password: string) {
  const filas = await db()`
    with gastado as (
      update enlaces_acceso e set usado_en = now()
      from usuarios u
      where e.token_hash = ${await hashDelToken(token)}
        and e.usado_en is null and e.expira_en > now()
        and u.id = e.usuario_id and u.activo
      returning e.usuario_id
    ),
    -- Los demás enlaces de esa persona dejan de servir con este.
    sin_otros as (
      update enlaces_acceso set expira_en = now()
      where usuario_id in (select usuario_id from gastado)
        and token_hash <> ${await hashDelToken(token)}
        and usado_en is null and expira_en > now()
    ),
    sin_sesiones as (
      delete from sesiones where usuario_id in (select usuario_id from gastado)
    ),
    sin_solicitud as (
      delete from solicitudes_clave where usuario_id in (select usuario_id from gastado)
    )
    update usuarios
    set password_hash = ${await cifrarPassword(password)},
        clave_pendiente = false,
        acepta_datos_en = coalesce(acepta_datos_en, now()),
        updated_at = now()
    where id in (select usuario_id from gastado)
    returning id, rol
  `
  return filas.length > 0 ? { id: filas[0].id as string, rol: filas[0].rol as Rol } : null
}

/** Anota que alguien olvidó su clave. No dice si el correo existe. */
export async function pedirClave(email: string) {
  await db()`
    insert into solicitudes_clave (usuario_id)
    select id from usuarios where email = ${email} and rol = 'estudiante' and activo
    on conflict (usuario_id) do update set created_at = now()
  `
}

export type AccesoPendiente = {
  id: string
  nombre: string
  email: string
  telefono: string | null
  motivo: MotivoEnlace
  /** Último enlace que sigue respondiendo a esta necesidad, si ya se generó. */
  enviadoEn: string | null
}

/** Quién espera un enlace: cuentas sin estrenar y quien olvidó su clave. */
export async function getAccesosPendientes(): Promise<{ items: AccesoPendiente[]; error?: string }> {
  try {
    const filas = await db()`
      select u.id, u.nombre, u.apellido, u.email, u.telefono, u.clave_pendiente,
        (
          select max(e.created_at) from enlaces_acceso e
          where e.usuario_id = u.id and e.canal = 'whatsapp'
            and e.usado_en is null and e.expira_en > now()
            and (s.created_at is null or e.created_at >= s.created_at)
        ) as enviado_en
      from usuarios u
      left join solicitudes_clave s
        on s.usuario_id = u.id and s.created_at > now() - interval '7 days'
      where u.rol = 'estudiante' and u.activo
        and (u.clave_pendiente or s.usuario_id is not null)
      order by s.created_at desc nulls last, u.nombre, u.apellido
      limit 2000
    `
    return {
      items: filas.map((f) => ({
        id: f.id as string,
        nombre: `${f.nombre as string} ${(f.apellido as string) ?? ''}`.trim(),
        email: f.email as string,
        telefono: (f.telefono as string | null) ?? null,
        motivo: f.clave_pendiente ? 'activacion' : 'recuperacion',
        enviadoEn: f.enviado_en ? new Date(f.enviado_en as string).toISOString() : null,
      })),
    }
  } catch (error) {
    console.error('[enlaces] no se pudieron leer los pendientes:', (error as Error).message)
    return { items: [], error: (error as Error).message }
  }
}
