import { NavLink } from 'react-router-dom'
import { LayoutDashboard, Ticket, Package, Users, Settings, Clock, Globe, UserCircle, ClipboardCheck } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useApprovalCount } from '../context/ApprovalCountContext'
import clsx from 'clsx'

const navItems = [
  { to: '/dashboard', label: 'Dashboard',     icon: LayoutDashboard },
  { to: '/tickets',   label: 'Tickets',       icon: Ticket },
  { to: '/history',   label: 'Historial',     icon: Clock },
  { to: '/approval',  label: 'Aprobación',    icon: ClipboardCheck, staffOnly: true, showBadge: true },
  { to: '/inventory', label: 'Inventario',    icon: Package },
  { to: '/users',     label: 'Usuarios',      icon: Users,       adminOnly: true },
  { to: '/settings',  label: 'Configuración', icon: Settings,    adminOnly: true },
  { to: '/profile',   label: 'Mi Perfil',     icon: UserCircle,  itPersonalOnly: true },
]

const COUNTRY_FLAGS = {
  AR: '🇦🇷', CO: '🇨🇴', CL: '🇨🇱', PE: '🇵🇪',
  EC: '🇪🇨', MX: '🇲🇽', BR: '🇧🇷', UY: '🇺🇾',
}

const COUNTRY_NAMES = {
  AR: 'Argentina', CO: 'Colombia', CL: 'Chile', PE: 'Perú',
  EC: 'Ecuador',   MX: 'México',   BR: 'Brasil', UY: 'Uruguay',
}

export default function Sidebar({ open, setOpen }) {
  const { isAdmin, isProvider, isITPersonal, user } = useAuth()
  const approvalCount = useApprovalCount()

  return (
    <>
      {/* Overlay mobile */}
      {open && (
        <div
          className="fixed inset-0 bg-black/30 z-20 lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      <aside
        className={clsx(
          'fixed lg:static inset-y-0 left-0 z-30 bg-gray-900 text-white flex flex-col transition-all duration-300',
          open ? 'w-60' : 'w-16'
        )}
      >
        {/* Logo */}
        <div className="flex items-center justify-between px-4 py-5 border-b border-gray-700">
          {open ? (
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-orange-500 flex items-center justify-center shrink-0 p-1">
                <img src="/rappi-logo.png" alt="Rappi" className="w-full h-full object-contain" />
              </div>
              <span className="font-bold text-white text-sm">Rappi IT App</span>
            </div>
          ) : (
            <div className="w-8 h-8 rounded-lg bg-orange-500 flex items-center justify-center mx-auto p-1">
              <img src="/rappi-logo.png" alt="Rappi" className="w-full h-full object-contain" />
            </div>
          )}
        </div>

        {/* Nav */}
        <nav className="flex-1 py-4 space-y-1 px-2">
          {navItems.map(({ to, label, icon: Icon, adminOnly, itPersonalOnly, staffOnly, showBadge }) => {
            if (adminOnly    && !isAdmin)      return null
            if (itPersonalOnly && !isITPersonal) return null
            if (staffOnly    && !isAdmin && !isITPersonal) return null
            const badge = showBadge && approvalCount > 0 ? approvalCount : 0
            return (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  clsx(
                    'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-orange-500 text-white'
                      : 'text-gray-400 hover:bg-gray-800 hover:text-white'
                  )
                }
              >
                <Icon size={20} className="shrink-0" />
                {open && (
                  <>
                    <span className="flex-1">{label}</span>
                    {badge > 0 && (
                      <span className="ml-auto bg-red-500 text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center leading-none">
                        {badge > 9 ? '9+' : badge}
                      </span>
                    )}
                  </>
                )}
                {!open && badge > 0 && (
                  <span className="absolute left-8 top-1 bg-red-500 text-white text-[9px] font-bold rounded-full w-4 h-4 flex items-center justify-center">
                    {badge > 9 ? '9+' : badge}
                  </span>
                )}
              </NavLink>
            )
          })}
        </nav>

        {/* Provider country badge */}
        {isProvider && user?.country && (
          <div className={clsx(
            'mx-2 mb-3 rounded-xl bg-orange-500/10 border border-orange-500/20 overflow-hidden',
            open ? 'px-3 py-2.5' : 'py-2.5 flex justify-center'
          )}>
            {open ? (
              <div className="flex items-center gap-2.5">
                <Globe size={16} className="text-orange-400 shrink-0" />
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold text-orange-400 uppercase tracking-wider">Vista filtrada</p>
                  <p className="text-sm font-medium text-white truncate">
                    {COUNTRY_FLAGS[user.country]} {COUNTRY_NAMES[user.country] || user.country}
                  </p>
                </div>
              </div>
            ) : (
              <span className="text-base leading-none" title={COUNTRY_NAMES[user.country] || user.country}>
                {COUNTRY_FLAGS[user.country] || '🌍'}
              </span>
            )}
          </div>
        )}

        {/* Footer */}
        {open && (
          <div className="px-4 py-3 border-t border-gray-700 text-xs text-gray-500 text-center">
            Rappi IT App v1.0
          </div>
        )}
      </aside>
    </>
  )
}
