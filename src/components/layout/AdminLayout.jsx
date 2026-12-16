import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import Topbar from './Topbar.jsx'
import Sidebar from './Sidebar.jsx'

export default function AdminLayout() {
  const [open, setOpen] = useState(false)
  return (
    <div className="flex min-h-screen flex-col">
      <Topbar onMenu={() => setOpen((v) => !v)} />
      <div className="flex flex-1 flex-col md:flex-row">
        <Sidebar open={open} onNavigate={() => setOpen(false)} />
        <main className="min-w-0 flex-1 p-4 md:p-6"><Outlet /></main>
      </div>
    </div>
  )
}
