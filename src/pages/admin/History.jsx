import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase.js'
import { useAction } from '../../hooks/useAction.js'
import { errorMessage } from '../../lib/errors.js'
import Table from '../../components/ui/Table.jsx'
import Button from '../../components/ui/Button.jsx'
import Modal from '../../components/ui/Modal.jsx'
import Spinner from '../../components/ui/Spinner.jsx'

export default function History() {
  const [target, setTarget] = useState(null)
  const act = useAction()
  const log = useQuery({
    queryKey: ['audit'],
    queryFn: async () => {
      const { data, error } = await supabase.from('audit_log').select('*').order('id', { ascending: false }).limit(100)
      if (error) throw error
      return data
    },
  })
  const preview = useQuery({
    queryKey: ['preview', target], enabled: !!target, retry: false, gcTime: 0,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('preview_revert', { p_log_id: target })
      if (error) throw error
      return data
    },
  })
  if (log.isPending) return <Spinner />
  if (log.error) return <p role="alert">{errorMessage(log.error)}</p>
  const plan = preview.data
  const columns = [
    { key: 'created_at', label: 'When', render: (r) => new Date(r.created_at).toLocaleString() },
    { key: 'table_name', label: 'Table' },
    { key: 'action', label: 'Action' },
    { key: 'revert', label: '', render: (r) => <Button size="sm" variant="ghost" onClick={() => setTarget(r.id)}>Revert</Button> },
  ]
  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold">History</h1>
      <Table columns={columns} rows={log.data} />
      <Modal open={!!target} title="Revert preview" onClose={() => setTarget(null)} footer={
        <Button loading={act.isPending} disabled={!plan || plan.conflicts.length > 0}
          onClick={() => act.mutate({ fn: 'request_revert', args: { p_log_id: target } }, { onSettled: () => setTarget(null) })}>
          {plan?.needs_approval ? 'Request approval' : 'Revert'}
        </Button>}>
        {preview.isLoading && <Spinner />}
        {preview.error && <p role="alert">{errorMessage(preview.error)}</p>}
        {plan?.conflicts.map((c, n) => <p key={n} role="alert">{c.reason}</p>)}
        {plan && <pre className="max-h-64 overflow-auto text-xs">{JSON.stringify(plan.items, null, 2)}</pre>}
      </Modal>
    </section>
  )
}
