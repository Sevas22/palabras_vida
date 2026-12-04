import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { guardiaAdmin } from '@/lib/guardia'
import { borrarDelBucket, UUID } from '@/lib/admin-storage'
import { BUCKET_CURSO } from '@/lib/storage'
import { isAllowedMaterial } from '@/lib/media'
import type { ProveedorMaterial, TipoMaterial } from '@/lib/catalogo'

const TIPOS: TipoMaterial[] = ['video', 'audio', 'pdf', 'imagen', 'enlace']

type Payload = {
  claseId?: string
  tipo?: string
  titulo?: string
  descripcion?: string
  proveedor?: string
  ruta?: string
  urlExterna?: string
  mimeType?: string
  bytes?: number
  duracionSegundos?: number
}

/** Colgar un material de una clase: un archivo subido o un enlace de fuera. */
export async function POST(request: Request) {
  if (!(await guardiaAdmin()).permitido) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 })
  }

  let body: Payload
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Petición inválida.' }, { status: 400 })
  }

  const { claseId, titulo } = body

  if (!claseId || !UUID.test(claseId)) {
    return NextResponse.json({ error: 'Falta la clase.' }, { status: 400 })
  }
  if (!titulo?.trim()) {
    return NextResponse.json({ error: 'Ponle un nombre al material.' }, { status: 400 })
  }

  const tipo = body.tipo as TipoMaterial
  if (!TIPOS.includes(tipo)) {
    return NextResponse.json({ error: 'Ese tipo de material no existe.' }, { status: 400 })
  }

  const proveedor = (body.proveedor ?? 'supabase') as ProveedorMaterial

  if (proveedor === 'supabase') {
    if (!body.ruta) {
      return NextResponse.json({ error: 'Falta el archivo.' }, { status: 400 })
    }
    if (body.mimeType && !isAllowedMaterial(body.mimeType)) {
      return NextResponse.json({ error: 'Ese tipo de archivo no sirve.' }, { status: 415 })
    }
  } else if (proveedor === 'externo') {
    // Solo http(s). Sin esto entrarían javascript: y data:, que el navegador
    // ejecutaría en el aula al pulsar el enlace.
    try {
      const url = new URL(body.urlExterna ?? '')
      if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('protocolo')
    } catch {
      return NextResponse.json({ error: 'Ese enlace no es válido.' }, { status: 400 })
    }
  } else {
    return NextResponse.json({ error: 'Ese proveedor no existe.' }, { status: 400 })
  }

  try {
    const filas = await db()`
      insert into materiales (
        clase_id, tipo, titulo, descripcion, proveedor, ruta, url_externa,
        mime_type, bytes, duracion_segundos, orden
      )
      values (
        ${claseId}::uuid,
        ${tipo},
        ${titulo.trim()},
        ${body.descripcion?.trim() ?? ''},
        ${proveedor},
        ${proveedor === 'supabase' ? body.ruta : null},
        ${proveedor === 'externo' ? body.urlExterna : null},
        ${body.mimeType ?? null},
        ${body.bytes ?? null},
        ${body.duracionSegundos ?? null},
        coalesce((select max(orden) + 1 from materiales where clase_id = ${claseId}::uuid), 0)
      )
      returning id
    `

    return NextResponse.json({ ok: true, id: filas[0].id }, { status: 201 })
  } catch (error) {
    const mensaje = (error as Error).message

    if (/foreign key/i.test(mensaje)) {
      return NextResponse.json({ error: 'Esa clase ya no existe.' }, { status: 404 })
    }

    console.error('[admin/material] falló:', mensaje)

    if (proveedor === 'supabase' && body.ruta) {
      await borrarDelBucket([body.ruta], BUCKET_CURSO)
    }

    return NextResponse.json({ error: 'No se pudo guardar el material.' }, { status: 502 })
  }
}

/** Quitar un material, y su archivo si lo tenía. */
export async function DELETE(request: Request) {
  if (!(await guardiaAdmin()).permitido) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 })
  }

  let id: unknown
  try {
    id = (await request.json())?.id
  } catch {
    return NextResponse.json({ error: 'Petición inválida.' }, { status: 400 })
  }

  if (typeof id !== 'string' || !UUID.test(id)) {
    return NextResponse.json({ error: 'Identificador inválido.' }, { status: 400 })
  }

  try {
    const filas = await db()`
      delete from materiales where id = ${id}::uuid returning ruta, proveedor
    `

    if (filas.length === 0) {
      return NextResponse.json({ error: 'Ese material ya no existe.' }, { status: 404 })
    }

    // Primero la fila, después el archivo: si fuera al revés y fallara el
    // borrado de la fila, quedaría un material apuntando a la nada.
    if (filas[0].proveedor === 'supabase' && filas[0].ruta) {
      await borrarDelBucket([filas[0].ruta as string], BUCKET_CURSO)
    }

    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('[admin/material] no se pudo borrar:', (error as Error).message)
    return NextResponse.json({ error: 'No se pudo borrar el material.' }, { status: 502 })
  }
}
