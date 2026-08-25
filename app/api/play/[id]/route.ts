import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Suma una reproducción. Público a propósito: lo llama el reproductor. */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  if (!UUID.test(id)) {
    return NextResponse.json({ error: 'Identificador inválido.' }, { status: 400 })
  }

  try {
    // Solo cuenta lo publicado: así un borrador en pruebas no infla la cifra.
    await db()`
      update content
      set play_count = play_count + 1
      where id = ${id}::uuid and status = 'published'
    `
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('[play] no se pudo contar la reproducción:', (error as Error).message)
    return NextResponse.json({ ok: false }, { status: 502 })
  }
}
