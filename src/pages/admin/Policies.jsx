import ModulePage from './ModulePage.jsx'
import { useRows } from '../../hooks/useRows.js'
import { modules } from '../../config/modules.config.js'

const choice = (name, values, required = true) => ({ name, required, options: values.map((v) => ({ value: v, label: v })) })

export default function Policies() {
  const roles = useRows('roles', 'name')
  const tables = useRows('protected_tables', 'table_name')
  const names = tables.data?.map((t) => t.table_name) ?? modules.map((m) => m.table)
  return <ModulePage module={{
    table: 'policies', label: 'Policies', list: ['table_name', 'action', 'mode', 'threshold'],
    fields: [
      choice('table_name', names),
      choice('action', ['*', 'insert', 'update', 'delete']),
      choice('mode', ['direct', 'approval']),
      { name: 'approver_role_id', options: [{ value: '', label: 'Owners' },
        ...(roles.data ?? []).map((r) => ({ value: r.id, label: r.name }))] },
      choice('rule', ['count', 'percent', 'all']),
      { name: 'threshold', type: 'number', required: true, initial: 1 },
      choice('allow_self_approval', ['false', 'true']),
      { name: 'expires_hours', type: 'number', required: true, initial: 72 },
      choice('revert_mode', ['selective', 'latest_only', 'cascade']),
      choice('on_conflict', ['block', 'cascade']),
      { name: 'revert_grace_hours', type: 'number' },
    ],
  }} />
}
