import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Shield, Store, Settings, LogOut, Sun, Moon } from 'lucide-react'
import { useAuthStore } from '@/stores/authStore'
import { useThemeStore } from '@/stores/themeStore'
import { signOut } from '@/services/api'
import { config } from '@/config'

export function MasterLayout() {
  const location = useLocation()
  const navigate = useNavigate()
  const { logout, user } = useAuthStore()
  const { theme, toggleTheme } = useThemeStore()

  const handleLogout = async () => {
    try {
      await signOut()
    } finally {
      logout()
      navigate('/login')
    }
  }

  const navItems = [
    { path: '/master', label: 'Restaurants', icon: Store },
    { path: '/master/settings', label: 'Paramètres', icon: Settings },
  ]

  return (
    <div className="min-h-screen bg-[#FAF6F1] text-stone-900 transition-colors dark:bg-[#12100E] dark:text-stone-100">
      {/* Top Navigation Bar - Sleek & Compact */}
      <header className="sticky top-0 z-40 border-b border-[#EADBCE] bg-[#FAF6F1]/90 backdrop-blur-md dark:border-[#2C2622] dark:bg-[#1A1715]/90">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-600 text-white font-bold">
              <Shield className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-bold tracking-tight text-sm text-gray-900 dark:text-white">{config.app.name}</span>
                <span className="rounded bg-brand-600 px-1.5 py-0.2 text-[9px] font-bold uppercase tracking-wider text-white">
                  Super Admin
                </span>
              </div>
              <p className="text-[10px] text-gray-400">
                Espace Master • {user?.email}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Nav links */}
            <nav className="flex items-center gap-1">
              {navItems.map((item) => {
                const Icon = item.icon
                const isActive =
                  item.path === '/master'
                    ? location.pathname === '/master'
                    : location.pathname.startsWith(item.path)

                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      isActive
                        ? 'bg-brand-600 text-white'
                        : 'text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-[#1c1c1c]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{item.label}</span>
                  </Link>
                )
              })}
            </nav>

            <div className="h-4 w-px bg-gray-200 dark:bg-[#262626]" />

            {/* Theme toggle */}
            <button
              onClick={toggleTheme}
              aria-label="Changer de thème"
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-100 dark:border-[#262626] dark:text-gray-300 dark:hover:bg-[#1c1c1c]"
            >
              {theme === 'dark' ? (
                <Sun className="h-3.5 w-3.5 text-amber-400" />
              ) : (
                <Moon className="h-3.5 w-3.5 text-gray-600" />
              )}
            </button>

            {/* Logout button */}
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-red-50 hover:text-brand-600 dark:border-[#262626] dark:text-gray-300 dark:hover:bg-red-950/30 dark:hover:text-brand-400"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Déconnexion</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-4 py-5 sm:px-6">
        <Outlet />
      </main>
    </div>
  )
}
