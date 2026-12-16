import { useRows } from '../../hooks/useRows.js'
import { useAction } from '../../hooks/useAction.js'
import { useAuth } from '../../hooks/useAuth.js'
import Button from '../../components/ui/Button.jsx'
import Spinner from '../../components/ui/Spinner.jsx'
import { Link } from 'react-router-dom'

export function Notifications() {
  const rows = useRows('notifications', 'created_at')
  const act = useAction()
  if (rows.isPending) return <Spinner />
  const list = (rows.data ?? []).filter((n) => n.in_app)
  return (
    <section className="space-y-3">
      <h1 className="text-2xl font-semibold">Notifications</h1>
      <Button size="sm" variant="secondary" onClick={() => act.mutate({ fn: 'mark_notifications_read' })}>Mark all read</Button>
      {list.map((n) => (
        <p key={n.id} className={n.read_at ? 'text-muted' : 'font-semibold'}>
          <Link to={n.link || '/admin'}>{n.title}</Link> · {new Date(n.created_at).toLocaleString()}
        </p>
      ))}
    </section>
  )
}

export function Settings() {
  const rows = useRows('notification_prefs', 'user_id')
  const act = useAction()
  const { user } = useAuth()
  if (rows.isPending) return <Spinner />
  const p = rows.data?.find((r) => r.user_id === user.id) ?? { in_app: true, email: true }
  const set = (k) => act.mutate({ fn: 'set_notification_prefs', args: { p_in_app: p.in_app, p_email: p.email, [`p_${k}`]: !p[k] } })
  return (
    <section className="space-y-3">
      <h1 className="text-2xl font-semibold">Settings</h1>
      {[['in_app', 'In-app notifications'], ['email', 'Email notifications']].map(([k, label]) => (
        <label key={k} className="flex gap-2"><input type="checkbox" checked={p[k]} disabled={act.isPending} onChange={() => set(k)} />{label}</label>
      ))}
    </section>
  )
}
