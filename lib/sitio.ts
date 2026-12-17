/** Dirección oficial del sitio. En local la cambia SITIO_URL. */
export const SITIO = (process.env.SITIO_URL || 'https://www.palabrasdevida.co').replace(/\/+$/, '')

/**
 * Los códigos de medición. No son secretos: cualquiera los ve en el código de
 * la página. Mientras estén vacíos, la herramienta no se carga.
 */
/** Google Analytics 4 → Administrar → Flujos de datos. Empieza por "G-". */
export const GA_ID = ''
/** Microsoft Clarity → Settings → Overview → Project ID. */
export const CLARITY_ID = ''
/** Search Console → Etiqueta HTML → solo lo que va dentro de content="…". */
export const GOOGLE_VERIFICACION = ''
