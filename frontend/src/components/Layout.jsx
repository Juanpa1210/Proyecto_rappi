import { Outlet } from 'react-router-dom'
import { useState } from 'react'
import Sidebar from './Sidebar'
import Header from './Header'
import { useAuth } from '../context/AuthContext'
import { AlertCircle } from 'lucide-react'

const COUNTRY_NAMES = {
  AR: 'Argentina', CO: 'Colombia', CL: 'Chile', PE: 'Perú',
  EC: 'Ecuador',   MX: 'México',   BR: 'Brasil', UY: 'Uruguay',
}

const COUNTRY_FLAGS = {
  AR: '🇦🇷', CO: '🇨🇴', CL: '🇨🇱', PE: '🇵🇪',
  EC: '🇪🇨', MX: '🇲🇽', BR: '🇧🇷', UY: '🇺🇾',
}

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const { isProvider, user } = useAuth()

  return (
    <div className="flex h-screen bg-gray-50 dark:bg-gray-900 overflow-hidden">
      <Sidebar open={sidebarOpen} setOpen={setSidebarOpen} />
      <div className="flex-1 flex flex-col min-w-0">
        <Header onToggleSidebar={() => setSidebarOpen(!sidebarOpen)} />

        {/* Provider context banner */}
        {isProvider && (
          <div className="bg-orange-50 dark:bg-orange-900/20 border-b border-orange-200 dark:border-orange-800 px-6 py-2 flex items-center gap-2 text-sm text-orange-700 dark:text-orange-300 shrink-0">
            <AlertCircle size={14} className="shrink-0" />
            <span>
              Vista filtrada por país asignado:&nbsp;
              <strong>
                {COUNTRY_FLAGS[user?.country]} {COUNTRY_NAMES[user?.country] || user?.country || 'Sin país'}
              </strong>
              {!user?.country && (
                <span className="text-red-600 ml-2">— No tenés un país asignado. Contactá al administrador.</span>
              )}
            </span>
          </div>
        )}

        <main className="flex-1 overflow-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
