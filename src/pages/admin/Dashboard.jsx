import { useAuth } from '../../hooks/useAuth.js'

export default function Dashboard() {
  const { profile, user } = useAuth()
  return (
    <>
      <h1 className="text-2xl font-bold">Dashboard</h1>
      <p className="mt-2 text-muted">Signed in as {profile?.full_name || user?.email}</p>
    </>
  )
}
