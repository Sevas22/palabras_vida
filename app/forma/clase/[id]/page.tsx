import { NO_INDEXAR } from '@/lib/seo'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ChevronLeft, ChevronRight, Clock3, Download, FileText, Image as Iconoimagen, Lock, Link2 } from 'lucide-react'
import { puedeVerClase, urlDeMaterial } from '@/lib/acceso'
import { getMaterialesDeClase, getModulosParaUsuario } from '@/lib/queries'
import { cuandoSeAbre, ETIQUETA_MATERIAL, marcarClases, urlIncrustable, type Material } from '@/lib/catalogo'
import MarcarVista from '@/components/forma/marcar-vista'
import Marca from '@/components/marca'
import { usuarioActual } from '@/lib/sesion'

type Props = { params: Promise<{ id: string }> }

export const metadata = { ...NO_INDEXAR, title: 'Clase · FORMA' }
export const dynamic = 'force-dynamic'

const ICONO_MATERIAL = {
  video: FileText,
  audio: FileText,
  pdf: FileText,
  imagen: Iconoimagen,
  enlace: Link2,
}

function Reproductor({ material }: { material: Material & { url: string | null } }) {
  if (!material.url) {
    return <p className="forma-vacio">Este material no se pudo cargar. Avísale al administrador.</p>
  }

  if (material.tipo === 'video') {
    const incrustable = material.proveedor === 'externo' ? urlIncrustable(material.url) : null

    if (incrustable) {
      return (
        <div className="forma-marco">
          <iframe
            src={incrustable}
            title={material.titulo}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture"
            allowFullScreen
          />
        </div>
      )
    }

    if (material.proveedor === 'externo') {
      return (
        <a className="forma-boton forma-boton-claro" href={material.url} target="_blank" rel="noreferrer">
          Ver el video <Link2 size={15} />
        </a>
      )
    }

    return <video className="forma-video" controls preload="metadata" src={material.url} />
  }

  if (material.tipo === 'audio') {
    return <audio className="forma-audio" controls preload="metadata" src={material.url} />
  }

  if (material.tipo === 'imagen') {
    return <img className="forma-material-imagen" src={material.url} alt={material.titulo} />
  }

  return (
    <a className="forma-boton forma-boton-borde" href={material.url} target="_blank" rel="noreferrer">
      {material.tipo === 'pdf' ? (
        <>
          Abrir el PDF <Download size={15} />
        </>
      ) : (
        <>
          Abrir el enlace <Link2 size={15} />
        </>
      )}
    </a>
  )
}

export default async function ClasePage({ params }: Props) {
  const usuario = await usuarioActual()
  if (!usuario) redirect('/forma/entrar')

  const { id } = await params
  const veredicto = await puedeVerClase(usuario.id, id)

  if (veredicto.motivo === 'no-existe') notFound()

  const clase = veredicto.clase!

  if (!veredicto.permitido) {
    const cerrado = {
      'sin-publicar': {
        titulo: 'Esta clase todavía no está lista',
        texto: 'El administrador aún la está preparando. Vuelve en unos días.',
      },
      'sin-acceso': {
        titulo: 'Esta clase es de un módulo que todavía no se te abre',
        texto: 'Cada módulo se abre cuando se confirma el pago del anterior. Revisa tu aula para ver en qué vas.',
      },
      'todavia-no': {
        titulo: 'Esta clase todavía no se abre',
        texto: `${cuandoSeAbre(veredicto.disponibleEl)}. Las clases salen de a una por semana desde que te abren el módulo.`,
      },
      ok: { titulo: '', texto: '' },
      'no-existe': { titulo: '', texto: '' },
    }[veredicto.motivo]

    return (
      <main className="forma-clase-pagina">
        <div className="forma-wrap forma-clase-cuerpo">
          <Link className="forma-volver" href="/forma/aula">
            <ChevronLeft size={15} /> Volver a mi aula
          </Link>

          <div className="forma-aviso es-cerrado">
            {veredicto.motivo === 'todavia-no' ? <Clock3 size={18} /> : <Lock size={18} />}
            <div>
              <strong>{cerrado.titulo}</strong>
              <p>{cerrado.texto}</p>
            </div>
          </div>
        </div>
      </main>
    )
  }

  const [materiales, modulos] = await Promise.all([
    getMaterialesDeClase(clase.id),
    getModulosParaUsuario(usuario.id),
  ])

  // El módulo de esta clase, con el avance de la persona: da las migas, los
  // puntos de arriba y a qué clase llevan las flechas.
  const modulo = modulos.find((m) => m.id === clase.modulo_id)
  const hermanas = modulo ? (marcarClases(modulo).clases ?? []) : []
  const posicion = hermanas.findIndex((c) => c.id === clase.id)
  const anterior = posicion > 0 ? hermanas[posicion - 1] : null
  const siguiente = posicion >= 0 && posicion < hermanas.length - 1 ? hermanas[posicion + 1] : null
  const estaVista = Boolean(hermanas[posicion]?.completada)
  const faltan = (modulo?.totalClases ?? 0) - (modulo?.completadas ?? 0)
  const esUltima = !estaVista && faltan === 1

  // Las URLs se firman aquí, una por material, y solo después de que
  // puedeVerClase haya dicho que sí. Firmarlas antes sería dejar enlaces
  // válidos al alcance de quien no ha pagado.
  const conUrl = await Promise.all(
    materiales.map(async (material) => ({ ...material, url: await urlDeMaterial(material) })),
  )

  return (
    <main className="forma-clase-pagina" style={{ '--escuela': modulo?.escuela_color } as React.CSSProperties}>
      <Marca forma="trazo-c" className="clase-marca-trazo" />
      <Marca forma="salpicadura-b" className="clase-marca-gotas" />
      <div className="forma-wrap forma-clase-cuerpo">
        <Link className="forma-volver" href="/forma/aula">
          <ChevronLeft size={15} /> Volver a mi aula
        </Link>

        {modulo && (
          <>
            <p className="clase-migas">
              <b>{modulo.escuela_nombre}</b> · Módulo {modulo.numero} · Clase {clase.numero} de{' '}
              {modulo.totalClases}
            </p>
            <div className="clase-puntos" aria-hidden>
              {hermanas.map((c) =>
                c.estado === 'abierta' ? (
                  <Link
                    key={c.id}
                    href={`/forma/clase/${c.id}`}
                    className={c.id === clase.id ? 'es-esta' : c.completada ? 'es-vista' : ''}
                  />
                ) : (
                  <span key={c.id} />
                ),
              )}
            </div>
          </>
        )}
        <h1>{clase.titulo}</h1>
        {clase.descripcion && <p className="forma-clase-intro">{clase.descripcion}</p>}

        {conUrl.length === 0 ? (
          <p className="forma-vacio">
            Esta clase todavía no tiene material cargado. El administrador lo sube en estos días.
          </p>
        ) : (
          <div className="forma-materiales">
            {conUrl.map((material) => {
              const Icono = ICONO_MATERIAL[material.tipo]
              return (
                <article key={material.id} className="forma-material">
                  <header>
                    <Icono size={15} />
                    <h2>{material.titulo}</h2>
                    <span>{ETIQUETA_MATERIAL[material.tipo]}</span>
                  </header>
                  {material.descripcion && (
                    <p className="forma-material-desc">{material.descripcion}</p>
                  )}
                  <Reproductor material={material} />
                </article>
              )
            })}
          </div>
        )}

        <div className="clase-cierre">
          <MarcarVista claseId={clase.id} completada={estaVista} esUltima={esUltima} />
          <div className="clase-nav">
            {anterior && (
              <Link className="forma-boton forma-boton-borde" href={`/forma/clase/${anterior.id}`}>
                <ChevronLeft size={15} /> Anterior
              </Link>
            )}
            {siguiente && siguiente.estado === 'abierta' && (
              <Link className="forma-boton forma-boton-claro" href={`/forma/clase/${siguiente.id}`}>
                Siguiente <ChevronRight size={15} />
              </Link>
            )}
          </div>
        </div>
      </div>
    </main>
  )
}
