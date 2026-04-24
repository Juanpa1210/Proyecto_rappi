import { Menu, LogOut, User, ShieldCheck, Globe, KeyRound, Sun, Moon } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { useNavigate } from 'react-router-dom'
import clsx from 'clsx'

const COUNTRY_FLAGS = {
  AR: '🇦🇷', CO: '🇨🇴', CL: '🇨🇱', PE: '🇵🇪',
  EC: '🇪🇨', MX: '🇲🇽', BR: '🇧🇷', UY: '🇺🇾',
}

export default function Header({ onToggleSidebar }) {
  const { user, logout, isAdmin, isProvider, isITPersonal } = useAuth()
  const { isDark, toggleTheme } = useTheme()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-6 py-3 flex items-center justify-between shrink-0">
      <button
        onClick={onToggleSidebar}
        className="p-1.5 rounded-md text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
      >
        <Menu size={20} />
      </button>

      <div className="flex items-center gap-3">
        {/* Provider country pill */}
        {isProvider && user?.country && (
          <div className="hidden sm:flex items-center gap-1.5 bg-orange-50 border border-orange-200 text-orange-700 px-3 py-1.5 rounded-full text-xs font-semibold">
            <Globe size={12} />
            <span>{COUNTRY_FLAGS[user.country]} {user.country}</span>
          </div>
        )}

        {/* Admin badge */}
        {isAdmin && (
          <div className="hidden sm:flex items-center gap-1.5 bg-purple-50 border border-purple-200 text-purple-700 px-3 py-1.5 rounded-full text-xs font-semibold">
            <ShieldCheck size={12} />
            <span>Admin</span>
          </div>
        )}

        {/* Personal IT badge */}
        {isITPersonal && (
          <div className="hidden sm:flex items-center gap-1.5 bg-indigo-50 border border-indigo-200 text-indigo-700 px-3 py-1.5 rounded-full text-xs font-semibold">
            <KeyRound size={12} />
            <span>Personal IT</span>
          </div>
        )}

        {/* User info */}
        <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
          <div className={clsx(
            'w-8 h-8 rounded-full flex items-center justify-center',
            isAdmin ? 'bg-purple-100 dark:bg-purple-900/40' : isITPersonal ? 'bg-indigo-100 dark:bg-indigo-900/40' : 'bg-orange-100 dark:bg-orange-900/40'
          )}>
            <User size={16} className={isAdmin ? 'text-purple-600' : isITPersonal ? 'text-indigo-600' : 'text-orange-600'} />
          </div>
          <div className="hidden sm:block">
            <p className="font-medium text-gray-800 dark:text-gray-100 leading-none">{user?.full_name || user?.username}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400 capitalize">
              {isProvider ? 'Proveedor' : isITPersonal ? 'Personal IT' : user?.role}
            </p>
          </div>
        </div>

        {/* Dark mode toggle */}
        <button
          onClick={toggleTheme}
          className="p-1.5 rounded-md text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
          title={isDark ? 'Modo claro' : 'Modo oscuro'}
        >
          {isDark ? <Sun size={18} /> : <Moon size={18} />}
        </button>

        <button
          onClick={handleLogout}
          className="flex items-center gap-1.5 text-sm text-gray-500 dark:text-gray-400 hover:text-red-600 dark:hover:text-red-400 transition-colors px-3 py-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20"
        >
          <LogOut size={16} />
          <span className="hidden sm:inline">Salir</span>
        </button>
      </div>
    </header>
  )
}
