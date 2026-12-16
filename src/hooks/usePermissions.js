import { useAuth } from './useAuth.js'
import { allows } from '../lib/permissions.js'

export function usePermissions() {
  const { permissions } = useAuth()
  return { can: (needed) => allows(permissions, needed) }
}
