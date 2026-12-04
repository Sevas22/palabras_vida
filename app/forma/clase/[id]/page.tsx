import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ChevronLeft, Clock3, Download, FileText, Image as Iconoimagen, Lock, Link2 } from 'lucide-react'
import { puedeVerClase, urlDeMaterial } from '@/lib/acceso'
import { getMaterialesDeClase } from '@/lib/queries'
import { cuandoSeAbre, ETIQUETA_MATERIAL, urlIncrustable, type Material } from '@/lib/catalogo'
import { usuarioActual } from '@/lib/sesion'

type Props = { params: Promise<{ id: string }> }

export const metadata = { title: 'Clase · FORMA' }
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
        titulo: 'Esta clase es de un módulo que no has pagado',
        texto: 'Paga el módulo desde tu aula y se te abre, con sus seis clases.',
      },
      'todavia-no': {
        titulo: 'Esta clase todavía no se abre',
        texto: `${cuandoSeAbre(veredicto.disponibleEl)}. Las clases salen de a una por semana desde que pagas el módulo.`,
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

  const materiales = await getMaterialesDeClase(clase.id)

  // Las URLs se firman aquí, una por material, y solo después de que
  // puedeVerClase haya dicho que sí. Firmarlas antes sería dejar enlaces
  // válidos al alcance de quien no ha pagado.
  const conUrl = await Promise.all(
    materiales.map(async (material) => ({ ...material, url: await urlDeMaterial(material) })),
  )

  return (
    <main className="forma-clase-pagina">
      <div className="forma-wrap forma-clase-cuerpo">
        <Link className="forma-volver" href="/forma/aula">
          <ChevronLeft size={15} /> Volver a mi aula
        </Link>

        <p className="forma-eyebrow">Clase {clase.numero}</p>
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
      </div>
    </main>
  )
}
