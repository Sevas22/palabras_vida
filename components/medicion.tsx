'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import Script from 'next/script'
import { Analytics } from '@vercel/analytics/next'
import { CLARITY_ID, GA_ID } from '@/lib/sitio'

/**
 * Dónde NO se mide nada: el panel, el aula, los pagos y los enlaces personales.
 * Ahí hay datos de las personas (Clarity graba la pantalla) y la dirección de
 * /forma/activar lleva una llave que no debe llegar a nadie más.
 */
const PRIVADAS = /^\/(admin|forma\/(activar|aula|clase|modulo|inscripcion|recuperar))(\/|$)/
const esPrivada = (ruta: string) => PRIVADAS.test(ruta)

type Ventana = Window & {
  clarity?: (accion: string) => void
  [clave: `ga-disable-${string}`]: boolean
}

export default function Medicion({ vercel }: { vercel: boolean }) {
  const privada = esPrivada(usePathname())

  // Quien ya venía midiéndose y entra a su aula deja de medirse ahí mismo.
  useEffect(() => {
    const ventana = window as unknown as Ventana
    if (GA_ID) ventana[`ga-disable-${GA_ID}`] = privada
    if (CLARITY_ID) ventana.clarity?.(privada ? 'stop' : 'start')
  }, [privada])

  return (
    <>
      {vercel && (
        <Analytics beforeSend={(e) => (esPrivada(new URL(e.url).pathname) ? null : e)} />
      )}
      {!privada && GA_ID && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" />
          <Script id="ga" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${GA_ID}');`}
          </Script>
        </>
      )}
      {!privada && CLARITY_ID && (
        <Script id="clarity" strategy="afterInteractive">
          {`(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y)})(window,document,"clarity","script","${CLARITY_ID}");`}
        </Script>
      )}
    </>
  )
}
