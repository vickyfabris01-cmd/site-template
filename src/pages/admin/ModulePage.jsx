import { useState } from 'react'
import { useRows } from '../../hooks/useRows.js'
import { useGuardedMutation } from '../../hooks/useGuardedMutation.js'
import { usePermissions } from '../../hooks/usePermissions.js'
import { errorMessage } from '../../lib/errors.js'
import Table from '../../components/ui/Table.jsx'
import Button from '../../components/ui/Button.jsx'
import Modal from '../../components/ui/Modal.jsx'
import ConfirmDialog from '../../components/ui/ConfirmDialog.jsx'
import Spinner from '../../components/ui/Spinner.jsx'
import RecordForm from '../../components/data/RecordForm.jsx'

export default function ModulePage({ module }) {
  const { table, label, fields, list } = module
  const rows = useRows(table, list[0])
  const write = useGuardedMutation()
  const { can } = usePermissions()
  const [editing, setEditing] = useState(null) // {} = new record
  const [removing, setRemoving] = useState(null)

  if (rows.isPending) return <Spinner />
  if (rows.error) return <p role="alert">{errorMessage(rows.error)}</p>

  const save = (data) => write.mutate(
    [{ table, action: editing.id ? 'update' : 'insert', row_id: editing.id, data }],
    { onSuccess: () => setEditing(null) })
  const columns = [
    ...list.map((key) => ({ key, label: key.replaceAll('_', ' ') })),
    { key: 'actions', label: '', render: (row) => (
      <div className="flex justify-end gap-2">
        {can(`${table}.update`) && <Button size="sm" variant="ghost" onClick={() => setEditing(row)}>Edit</Button>}
        {can(`${table}.delete`) && <Button size="sm" variant="ghost" onClick={() => setRemoving(row)}>Delete</Button>}
      </div>) },
  ]

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">{label}</h1>
        {can(`${table}.insert`) && <Button onClick={() => setEditing({})}>Add</Button>}
      </div>
      <Table columns={columns} rows={rows.data} />
      <Modal open={!!editing} title={editing?.id ? 'Edit record' : 'New record'} onClose={() => setEditing(null)}
        footer={<Button type="submit" form="record" loading={write.isPending}>Save</Button>}>
        {editing && <RecordForm key={editing.id ?? 'new'} id="record" fields={fields} record={editing} onSubmit={save} />}
      </Modal>
      <ConfirmDialog open={!!removing} danger title="Delete record?" message={removing?.[list[0]]} confirmLabel="Delete"
        loading={write.isPending} onCancel={() => setRemoving(null)}
        onConfirm={() => write.mutate([{ table, action: 'delete', row_id: removing.id }], { onSettled: () => setRemoving(null) })} />
    </section>
  )
}
