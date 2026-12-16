import { Outlet } from 'react-router-dom'
import Topbar from './Topbar.jsx'
import Footer from './Footer.jsx'
import { useAuth } from '../../hooks/useAuth.js'

export default function PublicLayout() {
  const { user } = useAuth()
  const links = [
    { to: '/contact', label: 'Contact' },
    user ? { to: '/admin', label: 'Admin' } : { to: '/login', label: 'Sign in' },
  ]
  return (
    <div className="flex min-h-screen flex-col">
      <Topbar links={links} />
      <main className="flex-1 px-4 py-10"><Outlet /></main>
      <Footer />
    </div>
  )
}
