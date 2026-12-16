import { usePermissions } from '../../hooks/usePermissions.js'

export default function Can({ permission, fallback = null, children }) {
  return usePermissions().can(permission) ? children : fallback
}
