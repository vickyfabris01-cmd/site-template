import { useRows } from '../../hooks/useRows.js'
import { useGuardedMutation } from '../../hooks/useGuardedMutation.js'
import { usePermissions } from '../../hooks/usePermissions.js'
import CheckGrid from '../../components/data/CheckGrid.jsx'
import Button from '../../components/ui/Button.jsx'
import Spinner from '../../components/ui/Spinner.jsx'

export default function Users() {
  const users = useRows('profiles', 'email')
  const roles = useRows('roles', 'name')
  const links = useRows('user_roles', 'user_id')
  const write = useGuardedMutation()
  const { can } = usePermissions()
  const queries = [users, roles, links]
  if (queries.some((q) => q.isPending)) return <Spinner />
  if (queries.some((q) => q.error)) return <p role="alert">Could not load users.</p>

  const find = (user, roleId) => links.data.find((l) => l.user_id === user.id && l.role_id === roleId)
  const toggle = (user, roleId) => {
    const link = find(user, roleId)
    write.mutate([link
      ? { table: 'user_roles', action: 'delete', row_id: link.id }
      : { table: 'user_roles', action: 'insert', data: { user_id: user.id, role_id: roleId } }])
  }
  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold">Users</h1>
      {users.data.map((user) => (
        <div key={user.id} className="space-y-2">
          <CheckGrid title={`${user.full_name || user.email}${user.is_active ? '' : ' (inactive)'}`}
            options={roles.data.map((r) => ({ value: r.id, label: r.name }))}
            disabled={write.isPending || !(can('user_roles.insert') && can('user_roles.delete'))}
            isOn={(id) => !!find(user, id)} onToggle={(id) => toggle(user, id)} />
          {can('profiles.update') && (
            <Button size="sm" variant="secondary" disabled={write.isPending}
              onClick={() => write.mutate([{ table: 'profiles', action: 'update', row_id: user.id, data: { is_active: !user.is_active } }])}>
              {user.is_active ? 'Deactivate' : 'Activate'}
            </Button>
          )}
        </div>
      ))}
    </section>
  )
}
