import { redirect } from 'next/navigation'
import { esAdministrador } from '@/lib/guardia'
import LoginForm from '@/components/admin/login-form'
import { NO_INDEXAR } from '@/lib/seo'

export const metadata = { ...NO_INDEXAR, title: 'Acceso · Palabras de Vida' }

export default async function LoginPage() {
  if (await esAdministrador()) redirect('/admin')
  return <LoginForm />
}
