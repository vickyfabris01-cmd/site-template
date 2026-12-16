import { useRows } from '../../hooks/useRows.js'
import { useGuardedMutation } from '../../hooks/useGuardedMutation.js'
import { usePermissions } from '../../hooks/usePermissions.js'
import CheckGrid from '../../components/data/CheckGrid.jsx'
import RecordForm from '../../components/data/RecordForm.jsx'
import Button from '../../components/ui/Button.jsx'
import Spinner from '../../components/ui/Spinner.jsx'

const fields = [{ name: 'key', required: true }, { name: 'name', required: true }]

export default function Roles() {
  const roles = useRows('roles', 'name')
  const permissions = useRows('permissions', 'key')
  const links = useRows('role_permissions', 'role_id')
  const write = useGuardedMutation()
  const { can } = usePermissions()
  const queries = [roles, permissions, links]
  if (queries.some((q) => q.isPending)) return <Spinner />
  if (queries.some((q) => q.error)) return <p role="alert">Could not load roles.</p>

  const find = (role, key) => links.data.find((l) => l.role_id === role.id && l.permission_key === key)
  const toggle = (role, key) => {
    const link = find(role, key)
    write.mutate([link
      ? { table: 'role_permissions', action: 'delete', row_id: link.id }
      : { table: 'role_permissions', action: 'insert', data: { role_id: role.id, permission_key: key } }])
  }
  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold">Roles</h1>
      {roles.data.map((role) => (
        <CheckGrid key={role.id} title={role.is_owner ? `${role.name} (all permissions)` : role.name}
          options={permissions.data.map((p) => ({ value: p.key, label: p.key }))}
          disabled={role.is_owner || write.isPending || !(can('role_permissions.insert') && can('role_permissions.delete'))}
          isOn={(key) => role.is_owner || !!find(role, key)} onToggle={(key) => toggle(role, key)} />
      ))}
      {can('roles.insert') && (
        <div className="max-w-sm space-y-3">
          <h2 className="font-semibold">New role</h2>
          <RecordForm id="role" fields={fields} onSubmit={(data) => write.mutate([{ table: 'roles', action: 'insert', data }])} />
          <Button type="submit" form="role" loading={write.isPending}>Add role</Button>
        </div>
      )}
    </section>
  )
}
