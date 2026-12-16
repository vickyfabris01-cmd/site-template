import { NavLink } from 'react-router-dom'
import { navItems } from '../../config/nav.config.js'
import { usePermissions } from '../../hooks/usePermissions.js'
import { cx } from '../../lib/format.js'

export default function Sidebar({ open, onNavigate }) {
  const { can } = usePermissions()
  return (
    <nav aria-label="Admin" className={cx('border-line bg-surface-alt p-3 md:block md:w-56 md:border-r', open ? 'block border-b' : 'hidden')}>
      <ul className="space-y-1">
        {navItems.filter((i) => can(i.permission)).map((i) => (
          <li key={i.path}>
            <NavLink to={i.path ? `/admin/${i.path}` : '/admin'} end={!i.path} onClick={onNavigate}
              className={({ isActive }) => cx('block rounded-brand px-3 py-2 text-sm font-medium', isActive ? 'bg-primary text-white' : 'hover:bg-surface')}>
              {i.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
