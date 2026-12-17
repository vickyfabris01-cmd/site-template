import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import LoginButton from '../../components/auth/LoginButton.jsx'
import Button from '../../components/ui/Button.jsx'
import Input from '../../components/ui/Input.jsx'
import { useAuth } from '../../hooks/useAuth.js'
import { supabase } from '../../lib/supabase.js'
import { errorMessage } from '../../lib/errors.js'

export default function Login() {
  const { user, signInWithPassword, signUp } = useAuth()
  const [mode, setMode] = useState('login')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')

  if (user) return <Navigate to="/admin" replace />

  async function submit(e) {
    e.preventDefault()
    const values = Object.fromEntries(new FormData(e.currentTarget))
    setNote('')
    setBusy(true)
    try {
      if (mode === 'signup') {
        if (values.password !== values.confirmPassword) {
          setNote('Passwords do not match.')
          return
        }
        const data = await signUp(values.email, values.password)
        if (!data.session) setNote('Check your email for a link to confirm your account.')
      } else {
        await signInWithPassword(values.email, values.password)
      }
    } catch (error) {
      setNote(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="mx-auto max-w-sm space-y-5 py-10 text-center">
      <h1 className="text-2xl font-bold">{mode === 'signup' ? 'Create account' : 'Sign in'}</h1>
      <form onSubmit={submit} className="space-y-4 text-left">
        <Input name="email" label="Email" type="email" autoComplete="email" required />
        <Input name="password" label="Password" type="password"
          autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} required />
        {mode === 'signup' && (
          <Input name="confirmPassword" label="Confirm password" type="password"
            autoComplete="new-password" required />
        )}
        <Button type="submit" loading={busy} className="w-full">
          {mode === 'signup' ? 'Create account' : 'Sign in with email'}
        </Button>
      </form>
      <p role="status" aria-live="polite" className="text-sm text-muted">{note}</p>
      <p className="text-sm">
        {mode === 'signup' ? 'Already have an account?' : 'New here?'}{' '}
        <button type="button" disabled={busy} className="text-link underline"
          onClick={() => { setMode(mode === 'signup' ? 'login' : 'signup'); setNote('') }}>
          {mode === 'signup' ? 'Sign in' : 'Create an account'}
        </button>
      </p>
      <div className="border-t border-line pt-5">
        <LoginButton />
      </div>
      {!supabase && <p className="mt-4 text-sm text-muted">Supabase keys are not set yet. See the README.</p>}
    </section>
  )
}
