import { useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './contexts/AuthContext'
import ProtectedRoute  from './components/ProtectedRoute'
import Sidebar         from './components/Sidebar'
import Navbar          from './components/Navbar'
import Login         from './pages/Login'
import ResetPassword from './pages/ResetPassword'
import Dashboard     from './pages/Dashboard'
import OrderForm     from './pages/OrderForm'
import AdminConsole  from './pages/AdminConsole'
import MpesaPage     from './pages/MpesaPage'

function RootRedirect() {
  const hash   = typeof window !== 'undefined' ? window.location.hash   : ''
  const search = typeof window !== 'undefined' ? window.location.search : ''
  if (hash.includes('type=recovery') || hash.includes('type=signup') || hash.includes('type=invite')) {
    return <Navigate to={`/reset-password${hash}`} replace />
  }
  if (search.includes('code=')) {
    return <Navigate to={`/reset-password${search}`} replace />
  }
  return <Navigate to="/dashboard" replace />
}

// Shared layout: collapsible sidebar + navbar
function AppLayout({ children }) {
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem('sidebar-collapsed') === 'true' } catch { return false }
  })

  function toggleCollapsed() {
    setCollapsed(c => {
      const next = !c
      try { localStorage.setItem('sidebar-collapsed', String(next)) } catch {}
      return next
    })
  }

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar collapsed={collapsed} onToggle={toggleCollapsed} />
      <div className="flex-1 flex flex-col min-w-0">
        <Navbar />
        <main className="flex-1">
          {children}
        </main>
      </div>
    </div>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login"          element={<Login />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/dashboard" element={
            <ProtectedRoute><AppLayout><Dashboard /></AppLayout></ProtectedRoute>
          } />
          <Route path="/orders/:id" element={
            <ProtectedRoute><AppLayout><OrderForm /></AppLayout></ProtectedRoute>
          } />
          <Route path="/admin" element={
            <ProtectedRoute adminOnly><AppLayout><AdminConsole /></AppLayout></ProtectedRoute>
          } />
          <Route path="/mpesa" element={
            <ProtectedRoute><AppLayout><MpesaPage /></AppLayout></ProtectedRoute>
          } />
          <Route path="/"  element={<RootRedirect />} />
          <Route path="*"  element={<RootRedirect />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
