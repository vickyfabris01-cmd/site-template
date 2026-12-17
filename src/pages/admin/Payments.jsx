import { useQueryClient } from '@tanstack/react-query'
import { useRows } from '../../hooks/useRows.js'
import { useGuardedMutation } from '../../hooks/useGuardedMutation.js'
import { usePermissions } from '../../hooks/usePermissions.js'
import { useToast } from '../../context/ToastProvider.jsx'
import { supabase } from '../../lib/supabase.js'
import Input from '../../components/ui/Input.jsx'
import Select from '../../components/ui/Select.jsx'
import Button from '../../components/ui/Button.jsx'
import Table from '../../components/ui/Table.jsx'

export default function Payments() {
  const payments = useRows('payments', 'created_at')
  const txns = useRows('mpesa_transactions', 'created_at')
  const write = useGuardedMutation()
  const { can } = usePermissions()
  const toast = useToast()
  const client = useQueryClient()

  async function call(path, body) {
    try {
      const { data } = await supabase.auth.getSession()
      const res = await fetch(`${import.meta.env.VITE_WORKER_URL}${path}`, {
        method: body ? 'POST' : 'GET', body: body && JSON.stringify(body),
        headers: { Authorization: `Bearer ${data.session.access_token}` } })
      if (!res.ok) throw new Error(await res.text())
      const out = await res.json()
      toast(out.message ?? out.ResponseDescription ?? 'Prompt sent to the phone')
      client.invalidateQueries()
    } catch (err) { toast(err.message, 'danger') }
  }
  const open = (payments.data ?? []).filter((p) => p.status !== 'paid')
  const unmatched = (txns.data ?? []).filter((t) => t.receipt && !t.payment_id)

  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold">Payments</h1>
      {can('payments.insert') && (
        <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); call('/pay/stkpush', Object.fromEntries(new FormData(e.currentTarget))) }}>
          <Input name="phone" label="Phone" type="tel" required />
          <Input name="amount" label="Amount (KES)" type="number" min="1" step="1" required />
          <Button type="submit">Request payment</Button>
        </form>
      )}
      {can('payments.delete') && <Button variant="secondary" size="sm" onClick={() => call('/pay/c2b/register', {})}>Register paybill/till URLs</Button>}
      <Button variant="ghost" size="sm" onClick={() => client.invalidateQueries()}>Refresh</Button>
      <Table rows={payments.data ?? []} columns={[{ key: 'reference', label: 'Reference' }, { key: 'amount', label: 'Amount' },
        { key: 'status', label: 'Status' },
        { key: 'check', label: '', render: (p) => p.status === 'pending' && <Button size="sm" variant="ghost" onClick={() => call(`/pay/status/${p.id}`)}>Check</Button> }]} />
      {unmatched.length > 0 && <h2 className="font-semibold">Unmatched M-Pesa payments</h2>}
      {unmatched.map((t) => (
        <Select key={t.id} label={`${t.receipt} · KES ${t.amount} · ${t.account_ref || 'no account'}`}
          disabled={!can('mpesa_transactions.update') || write.isPending} value=""
          options={[{ value: '', label: 'Match to…' }, ...open.filter((p) => Number(p.amount) === Number(t.amount)).map((p) => ({ value: p.id, label: p.reference }))]}
          onChange={(e) => write.mutate([{ table: 'mpesa_transactions', action: 'update', row_id: t.id, data: { payment_id: e.target.value } }])} />
      ))}
    </section>
  )
}
