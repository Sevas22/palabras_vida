import 'server-only'

/**
 * Freno por IP contra fuerza bruta.
 *
 * Vive en memoria, así que en serverless cuenta por instancia: alguien con
 * paciencia y suerte de enrutado consigue más intentos de los que dice el
 * número. Aun así frena lo que importa —un script probando contraseñas de
 * corrido contra la misma instancia— sin montar Redis para una escuela de
 * barrio. Si algún día hace falta de verdad, se cambia el cuerpo de esta
 * función y nadie más se entera.
 */
type Registro = { intentos: number; reiniciaEn: number }

const registros = new Map<string, Map<string, Registro>>()

export function ipDe(request: Request) {
  return request.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'local'
}

/**
 * Suma un intento y dice si ya se pasó.
 *
 * `ambito` separa contadores: agotar los intentos de inicio de sesión no
 * debe bloquear también el registro.
 */
export function demasiadosIntentos(
  ambito: string,
  ip: string,
  maximo = 8,
  ventanaMs = 10 * 60 * 1000,
) {
  let delAmbito = registros.get(ambito)
  if (!delAmbito) {
    delAmbito = new Map()
    registros.set(ambito, delAmbito)
  }

  const ahora = Date.now()
  const registro = delAmbito.get(ip)

  if (!registro || registro.reiniciaEn < ahora) {
    delAmbito.set(ip, { intentos: 1, reiniciaEn: ahora + ventanaMs })
    return false
  }

  registro.intentos++
  return registro.intentos > maximo
}

/** Se llama al acertar: quien entró bien no arrastra los fallos anteriores. */
export function limpiarIntentos(ambito: string, ip: string) {
  registros.get(ambito)?.delete(ip)
}
