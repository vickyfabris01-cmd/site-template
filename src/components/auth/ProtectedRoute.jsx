import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth.js'
import { usePermissions } from '../../hooks/usePermissions.js'
import Spinner from '../ui/Spinner.jsx'
import EmptyState from '../ui/EmptyState.jsx'
import Button from '../ui/Button.jsx'
import { errorMessage } from '../../lib/errors.js'

export default function ProtectedRoute({ permission = null, children }) {
  const { user, profile, loading, error, retry, signOut } = useAuth()
  const { can } = usePermissions()
  const location = useLocation()

  if (loading) return <Spinner label="Loading your account" />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (error) return <EmptyState title="Could not load your account" body={errorMessage(error)} action={<Button onClick={() => retry()}>Try again</Button>} />
  if (profile && !profile.is_active) return <EmptyState title="Account disabled" body="Ask an owner to reactivate it." action={<Button onClick={signOut}>Sign out</Button>} />
  if (!can(permission)) return <EmptyState title="No access" body="Your role does not include this page." />
  return children
}
