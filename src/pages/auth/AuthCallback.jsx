import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth.js'
import Spinner from '../../components/ui/Spinner.jsx'
import EmptyState from '../../components/ui/EmptyState.jsx'

export default function AuthCallback() {
  const { user, loading } = useAuth()
  const [params] = useSearchParams()
  const failure = params.get('error_description')
  if (user) return <Navigate to="/admin" replace />
  if (loading && !failure) return <Spinner label="Signing you in" />
  return <EmptyState title="Sign-in did not finish" body={failure ?? undefined} action={<Link className="text-link underline" to="/login">Try again</Link>} />
}
