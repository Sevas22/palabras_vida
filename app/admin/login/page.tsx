import { redirect } from 'next/navigation'
import { esAdministrador } from '@/lib/guardia'
import LoginForm from '@/components/admin/login-form'

export const metadata = { title: 'Acceso · Palabras de Vida' }

export default async function LoginPage() {
  if (await esAdministrador()) redirect('/admin')
  return <LoginForm />
}
