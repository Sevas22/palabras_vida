/** El número en formato de WhatsApp: solo dígitos, con 57 si es un celular colombiano. */
export function numeroWhatsapp(telefono: string | null) {
  if (!telefono) return null
  const digitos = telefono.replace(/\D/g, '')
  if (digitos.length === 10 && digitos.startsWith('3')) return `57${digitos}`
  // Con 0 delante es un número nacional de otro país: le falta el indicativo.
  return !digitos.startsWith('0') && digitos.length > 10 && digitos.length <= 15 ? digitos : null
}
