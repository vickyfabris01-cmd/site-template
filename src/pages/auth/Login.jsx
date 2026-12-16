import { Navigate } from 'react-router-dom'
import LoginButton from '../../components/auth/LoginButton.jsx'
import { useAuth } from '../../hooks/useAuth.js'
import { supabase } from '../../lib/supabase.js'

export default function Login() {
  const { user } = useAuth()
  if (user) return <Navigate to="/admin" replace />
  return (
    <section className="mx-auto max-w-sm py-10 text-center">
      <h1 className="mb-6 text-2xl font-bold">Sign in</h1>
      <LoginButton />
      {!supabase && <p className="mt-4 text-sm text-muted">Supabase keys are not set yet. See the README.</p>}
    </section>
  )
}
