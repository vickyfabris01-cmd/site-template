import site from '../../site.config.js'
import { modules } from './modules.config.js'

// permission: null means any signed-in user. part: the build part that delivers the page.
export const navItems = [
  { path: '', label: 'Dashboard', permission: null },
  ...modules.map((m) => ({ path: m.key, label: m.label, permission: m.permission, part: 7 })),
  { path: 'approvals', label: 'Approvals', permission: null, part: 8 },
  { path: 'history', label: 'History', permission: 'history.read', part: 8 },
  { path: 'policies', label: 'Policies', permission: 'policies.read', part: 8 },
  { path: 'roles', label: 'Roles', permission: 'roles.read', part: 7 },
  { path: 'users', label: 'Users', permission: 'profiles.read', part: 7 },
  { path: 'enquiries', label: 'Enquiries', permission: 'enquiries.read', part: 9 },
  { path: 'files', label: 'Files', permission: 'files.read', part: 9 },
  ...(site.features?.payments?.mpesa ? [{ path: 'payments', label: 'Payments', permission: 'payments.read', part: 11 }] : []),
  { path: 'notifications', label: 'Notifications', permission: null, part: 9 },
  { path: 'settings', label: 'Settings', permission: null, part: 9 },
]
