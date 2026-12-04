/**
 * Reglas de contraseña, en un módulo aparte y SIN 'server-only'.
 *
 * lib/passwords.ts no se puede importar desde el navegador —lleva el cifrado
 * y va marcado como de servidor—, pero el formulario necesita saber el mínimo
 * para avisar antes de enviar. Aquí viven las reglas puras, que no guardan
 * ningún secreto, y el servidor las vuelve a aplicar: la validación del
 * cliente es cortesía, no defensa.
 */

export const MINIMO_CARACTERES = 8

/**
 * Exigimos longitud y nada más.
 *
 * Obligar a mayúscula, número y símbolo empuja a la gente a "Clave123!" y a
 * escribirla en un papel. La longitud es lo que de verdad cuesta romper, y
 * esto lo va a usar gente que no tiene gestor de contraseñas.
 */
export function problemaConPassword(password: string): string | null {
  if (password.length < MINIMO_CARACTERES) {
    return `La contraseña debe tener al menos ${MINIMO_CARACTERES} caracteres.`
  }
  if (password.length > 200) {
    return 'La contraseña es demasiado larga.'
  }
  return null
}
