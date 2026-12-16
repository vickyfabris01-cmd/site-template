import { useRows } from '../../hooks/useRows.js'
import { useAction } from '../../hooks/useAction.js'
import { useAuth } from '../../hooks/useAuth.js'
import Button from '../../components/ui/Button.jsx'
import Spinner from '../../components/ui/Spinner.jsx'

export default function Approvals() {
  const requests = useRows('change_requests', 'created_at')
  const act = useAction()
  const { user } = useAuth()
  if (requests.isPending) return <Spinner />
  if (requests.error) return <p role="alert">Could not load requests.</p>
  const pending = requests.data.filter((r) => r.status === 'pending')
  const vote = (r, yes) => act.mutate({ fn: 'cast_vote', args: { p_request_id: r.id, p_approve: yes } })

  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold">Approvals</h1>
      {!pending.length && <p className="text-muted">Nothing is waiting.</p>}
      {pending.map((r) => (
        <article key={r.id} className="space-y-2 rounded-brand border border-line p-3">
          <p className="text-sm text-muted">{r.kind} · needs {r.needed} · expires {new Date(r.expires_at).toLocaleString()}</p>
          {r.items.map((i, n) => (
            <div key={n}>
              <p className="font-semibold">{i.action} {i.table}</p>
              <pre className="overflow-x-auto text-xs">{JSON.stringify({ before: i.before, after: i.data }, null, 2)}</pre>
            </div>
          ))}
          <div className="flex gap-2">
            {r.eligible.includes(user.id) && <>
              <Button size="sm" disabled={act.isPending} onClick={() => vote(r, true)}>Approve</Button>
              <Button size="sm" variant="danger" disabled={act.isPending} onClick={() => vote(r, false)}>Reject</Button>
            </>}
            {r.requested_by === user.id && (
              <Button size="sm" variant="secondary" disabled={act.isPending}
                onClick={() => act.mutate({ fn: 'cancel_request', args: { p_request_id: r.id } })}>Cancel</Button>
            )}
          </div>
        </article>
      ))}
    </section>
  )
}
