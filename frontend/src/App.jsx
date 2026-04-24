import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ThemeProvider } from './context/ThemeContext'
import Layout from './components/Layout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Tickets from './pages/Tickets'
import Inventory from './pages/Inventory'
import Users from './pages/Users'
import Settings from './pages/Settings'
import History from './pages/History'
import MyProfile from './pages/MyProfile'
import Approval from './pages/Approval'
import { ApprovalCountProvider } from './context/ApprovalCountContext'

function ProtectedRoute({ children, adminOnly = false, itPersonalOnly = false, staffOnly = false }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="flex items-center justify-center h-screen">Cargando...</div>
  if (!user) return <Navigate to="/login" replace />
  if (adminOnly    && user.role !== 'admin')       return <Navigate to="/dashboard" replace />
  if (itPersonalOnly && user.role !== 'it_personal') return <Navigate to="/dashboard" replace />
  if (staffOnly && !['admin', 'it_personal'].includes(user.role)) return <Navigate to="/dashboard" replace />
  return children
}

function AppRoutes() {
  const { user, loading } = useAuth()
  if (loading) return <div className="flex items-center justify-center h-screen text-gray-500">Cargando...</div>

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/dashboard" /> : <Login />} />
      <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
        <Route index element={<Navigate to="/dashboard" />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="tickets" element={<Tickets />} />
        <Route path="history" element={<History />} />
        <Route path="inventory" element={<Inventory />} />
        <Route path="users" element={<ProtectedRoute adminOnly><Users /></ProtectedRoute>} />
        <Route path="settings" element={<ProtectedRoute adminOnly><Settings /></ProtectedRoute>} />
        <Route path="profile"   element={<ProtectedRoute itPersonalOnly><MyProfile /></ProtectedRoute>} />
        <Route path="approval" element={<ProtectedRoute staffOnly><Approval /></ProtectedRoute>} />
      </Route>
      <Route path="*" element={<Navigate to="/dashboard" />} />
    </Routes>
  )
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <ApprovalCountProvider>
            <AppRoutes />
          </ApprovalCountProvider>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  )
}
