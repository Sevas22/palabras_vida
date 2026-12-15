import 'server-only'

/**
 * Envío de correos con Resend.
 *
 * Sin RESEND_API_KEY el sitio sigue funcionando: quien olvida su clave pasa
 * a la lista del panel y el enlace se le manda por WhatsApp.
 */
const REMITENTE = 'Escuela FORMA <escuelaforma@palabrasdevida.co>'

/**
 * La dirección sale de la configuración y nunca de la petición: con una
 * cabecera Host falsa se podría mandar un enlace que apunte a otro sitio.
 */
const SITIO = (process.env.SITIO_URL || 'https://www.palabrasdevida.co').replace(/\/+$/, '')

export const correoActivo = () => Boolean(process.env.RESEND_API_KEY)

const escapar = (v: string) =>
  v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

async function enviar(correo: { to: string; subject: string; html: string; text: string }) {
  const base = process.env.RESEND_BASE_URL || 'https://api.resend.com'
  const respuesta = await fetch(`${base}/emails`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from: REMITENTE, ...correo, to: [correo.to] }),
    signal: AbortSignal.timeout(10_000),
  })
  if (!respuesta.ok) {
    // Solo el código y el tipo: el mensaje puede traer el correo de la persona.
    const { name } = await respuesta.json().catch(() => ({ name: '' }))
    throw new Error(`Resend respondió ${respuesta.status} ${name ?? ''}`.trim())
  }
}

/** El enlace para crear la contraseña. Tablas y estilos en línea: así lo leen Gmail y Outlook. */
export async function enviarCorreoDeClave(a: { nombre: string; email: string; token: string }) {
  const url = `${SITIO}/forma/activar/${a.token}`
  const nombre = a.nombre.trim()
  const saludo = nombre ? `Hola, ${nombre}` : 'Hola'
  const fuente = "font-family:'Helvetica Neue',Helvetica,Arial,sans-serif"

  const html = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Crea tu contraseña nueva</title>
</head>
<body style="margin:0;padding:0;background:#f4f0e7">
<div style="display:none;max-height:0;overflow:hidden">El enlace sirve una sola vez y vence en una hora.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f0e7">
<tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff">
<tr><td style="background:#161616;padding:30px 32px">
<img src="${SITIO}/marca/forma-correo.png" width="180" alt="FORMA" style="display:block;border:0;height:auto;color:#f4f0e7;${fuente};font-size:28px;font-weight:900">
</td></tr>
<tr><td style="font-size:0;line-height:0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td width="25%" height="8" style="background:#25a7aa"></td>
<td width="25%" height="8" style="background:#e8622c"></td>
<td width="25%" height="8" style="background:#f0b43c"></td>
<td width="25%" height="8" style="background:#d0365f"></td>
</tr></table>
</td></tr>
<tr><td style="padding:34px 32px 36px;color:#161616;${fuente}">
<h1 style="margin:0 0 16px;font-size:30px;line-height:1.1;font-weight:900;letter-spacing:-.5px">${escapar(saludo)}</h1>
<p style="margin:0 0 26px;font-size:16px;line-height:1.6">Pediste una contraseña nueva para entrar a tu aula. Toca el botón para crearla.</p>
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:#161616">
<a href="${url}" style="display:inline-block;padding:16px 28px;color:#f4f0e7;font-size:16px;font-weight:700;text-decoration:none;${fuente}">Crear contraseña nueva</a>
</td></tr></table>
<p style="margin:26px 0 0;font-size:14px;line-height:1.6;color:#55524a">El enlace sirve una sola vez y vence en una hora. Si no fuiste tú, ignora este correo: tu contraseña sigue igual.</p>
<p style="margin:20px 0 0;font-size:13px;line-height:1.6;color:#55524a">Si el botón no abre, copia esta dirección en tu navegador:<br><a href="${url}" style="color:#1b6d6f;word-break:break-all">${url}</a></p>
</td></tr>
</table>
<p style="max-width:520px;margin:18px auto 0;font-size:12px;line-height:1.6;color:#6b675d;${fuente}">Escuela de Formación Mazurén, Palabras de Vida. Este correo es automático y nadie lee las respuestas.</p>
</td></tr>
</table>
</body>
</html>`

  const text = `${saludo}:

Pediste una contraseña nueva para entrar a tu aula. Créala aquí:

${url}

El enlace sirve una sola vez y vence en una hora. Si no fuiste tú, ignora este correo: tu contraseña sigue igual.

Escuela de Formación Mazurén, Palabras de Vida`

  await enviar({ to: a.email, subject: 'Crea tu contraseña nueva de FORMA', html, text })
}
