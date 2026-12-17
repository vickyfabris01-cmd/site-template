import { Route, Routes } from 'react-router-dom'
import PublicLayout from './components/layout/PublicLayout.jsx'
import AdminLayout from './components/layout/AdminLayout.jsx'
import ProtectedRoute from './components/auth/ProtectedRoute.jsx'
import Home from './pages/public/Home.jsx'
import Contact from './pages/public/Contact.jsx'
import NotFound from './pages/public/NotFound.jsx'
import Login from './pages/auth/Login.jsx'
import AuthCallback from './pages/auth/AuthCallback.jsx'
import Dashboard from './pages/admin/Dashboard.jsx'
import ComingSoon from './pages/admin/ComingSoon.jsx'
import ModulePage from './pages/admin/ModulePage.jsx'
import Roles from './pages/admin/Roles.jsx'
import Approvals from './pages/admin/Approvals.jsx'
import History from './pages/admin/History.jsx'
import Policies from './pages/admin/Policies.jsx'
import Files from './pages/admin/Files.jsx'
import { Notifications, Settings } from './pages/admin/Inbox.jsx'
import Payments from './pages/admin/Payments.jsx'
import Users from './pages/admin/Users.jsx'
import { modules } from './config/modules.config.js'
import { navItems } from './config/nav.config.js'

const pages = {
  payments: <Payments />,
  notifications: <Notifications />,
  settings: <Settings />,
  files: <Files />,
  enquiries: <ModulePage module={{ table: 'enquiries', label: 'Enquiries', list: ['name', 'contact', 'message', 'status'], fields: [
    { name: 'name', required: true }, { name: 'contact', required: true }, { name: 'message', type: 'textarea', required: true },
    { name: 'status', options: ['new', 'read', 'closed'].map((v) => ({ value: v, label: v })) }] }} />,
  approvals: <Approvals />,
  history: <History />,
  policies: <Policies />,
  roles: <Roles />,
  users: <Users />,
  ...Object.fromEntries(modules.map((m) => [m.key, <ModulePage key={m.key} module={m} />])),
}

export default function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<Home />} />
        <Route path="contact" element={<Contact />} />
        <Route path="login" element={<Login />} />
        <Route path="auth/callback" element={<AuthCallback />} />
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route path="admin" element={<ProtectedRoute><AdminLayout /></ProtectedRoute>}>
        <Route index element={<Dashboard />} />
        {navItems.filter((i) => i.path).map((item) => (
          <Route key={item.path} path={item.path} element={
            <ProtectedRoute permission={item.permission}>{pages[item.path] ?? <ComingSoon title={item.label} part={item.part} />}</ProtectedRoute>
          } />
        ))}
      </Route>
    </Routes>
  )
}
