import { Link, NavLink } from 'react-router-dom'
import ThemeToggle from './ThemeToggle.jsx'
import Button from '../ui/Button.jsx'
import { useAuth } from '../../hooks/useAuth.js'
import site from '../../../site.config.js'

export default function Topbar({ onMenu, links = [] }) {
  const { user, signOut } = useAuth()
  return (
    <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-4 py-3">
      {onMenu && <Button variant="secondary" size="sm" className="md:hidden" onClick={onMenu}>Menu</Button>}
      <Link to="/" className="mr-auto text-lg font-bold text-link">{site.name}</Link>
      <nav className="flex gap-4 text-sm font-medium">
        {links.map((l) => <NavLink key={l.to} to={l.to} className={({ isActive }) => (isActive ? 'text-link' : 'text-muted')}>{l.label}</NavLink>)}
      </nav>
      <ThemeToggle />
      {user && onMenu && <Button variant="ghost" size="sm" onClick={signOut}>Sign out</Button>}
    </header>
  )
}
