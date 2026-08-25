import { redirect } from 'next/navigation'
import { hasValidSession } from '@/lib/auth'
import LoginForm from '@/components/admin/login-form'

export const metadata = { title: 'Acceso · Palabras de Vida' }

export default async function LoginPage() {
  if (await hasValidSession()) redirect('/admin')
  return <LoginForm />
}
