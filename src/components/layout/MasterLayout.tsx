import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  Shield,
  LayoutDashboard,
  Store,
  CreditCard,
  Wallet,
  Settings,
  LogOut,
  Sun,
  Moon,
  Menu,
  X,
} from 'lucide-react'
import { useAuthStore } from '@/stores/authStore'
import { useThemeStore } from '@/stores/themeStore'
import { signOut } from '@/services/api'
import { config } from '@/config'
import { cn } from '@/lib/utils'

interface NavItem {
  to: string
  label: string
  icon: typeof LayoutDashboard
  end?: boolean
}

const mainNavItems: NavItem[] = [
  { to: '/master', label: "Vue d'ensemble", icon: LayoutDashboard, end: true },
  { to: '/master/restaurants', label: 'Restaurants', icon: Store },
  { to: '/master/subscriptions', label: 'Abonnements', icon: CreditCard },
  { to: '/master/finances', label: 'Finances & Payouts', icon: Wallet },
]

export function MasterLayout() {
  const navigate = useNavigate()
  const { logout, user } = useAuthStore()
  const { theme, toggleTheme } = useThemeStore()
  const [mobileOpen, setMobileOpen] = useState(false)

  const handleLogout = async () => {
    try {
      await signOut()
    } finally {
      logout()
      navigate('/login')
    }
  }

  const renderSidebarContent = (onNavigate?: () => void) => (
    <div className="flex h-full flex-col justify-between px-4 py-5">
      <div className="space-y-6">
        {/* Brand Header */}
        <div className="flex items-center justify-between px-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
              <Shield className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-sm font-bold tracking-tight text-stone-900 dark:text-stone-100">
                  {config.app.name}
                </span>
                <span className="rounded bg-brand-600 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white">
                  Master
                </span>
              </div>
              <p className="truncate text-[11px] text-stone-500 dark:text-stone-400">
                Super Administration
              </p>
            </div>
          </div>
          {onNavigate && (
            <button
              onClick={onNavigate}
              aria-label="Fermer le menu"
              className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-[#24201D] lg:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <div className="space-y-1">
          <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-stone-400 dark:text-stone-500">
            Pilotage SaaS
          </p>
          <nav className="space-y-1">
            {mainNavItems.map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold transition-all',
                      isActive
                        ? 'bg-brand-600 text-white shadow-sm'
                        : 'text-stone-600 hover:bg-[#F3ECE4] hover:text-stone-900 dark:text-stone-300 dark:hover:bg-[#24201D] dark:hover:text-white'
                    )
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              )
            })}
          </nav>
        </div>

        {/* Status Card */}
        <div className="rounded-2xl border border-[#EADBCE] bg-[#FAF6F1] p-3.5 dark:border-[#2C2622] dark:bg-[#12100E]">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span className="text-[11px] font-semibold text-stone-800 dark:text-stone-200">
              SasPay & RLS Actifs
            </span>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-stone-500 dark:text-stone-400">
            Décaissements automatiques cumulés dès 2 500 FCFA par restaurant.
          </p>
        </div>
      </div>

      {/* Bottom Controls */}
      <div className="space-y-1.5 border-t border-[#EADBCE] pt-4 dark:border-[#2C2622]">
        <NavLink
          to="/master/settings"
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              'flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold transition-all',
              isActive
                ? 'bg-brand-600 text-white shadow-sm'
                : 'text-stone-600 hover:bg-[#F3ECE4] hover:text-stone-900 dark:text-stone-300 dark:hover:bg-[#24201D] dark:hover:text-white'
            )
          }
        >
          <Settings className="h-4 w-4 shrink-0" />
          <span>Paramètres</span>
        </NavLink>

        <button
          onClick={toggleTheme}
          className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-xs font-semibold text-stone-600 transition-colors hover:bg-[#F3ECE4] hover:text-stone-900 dark:text-stone-300 dark:hover:bg-[#24201D] dark:hover:text-white"
        >
          <span className="flex items-center gap-3">
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-stone-500" />
            )}
            <span>{theme === 'dark' ? 'Mode clair' : 'Mode sombre'}</span>
          </span>
        </button>

        <button
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold text-stone-600 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-stone-300 dark:hover:bg-red-950/30 dark:hover:text-red-400"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Déconnexion</span>
        </button>

        <div className="mt-2 flex items-center gap-2.5 rounded-xl bg-[#FAF6F1] px-3 py-2 dark:bg-[#12100E]">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-600 text-[11px] font-bold text-white">
            SA
          </div>
          <div className="min-w-0">
            <p className="truncate text-[11px] font-semibold text-stone-800 dark:text-stone-200">
              Super Admin
            </p>
            <p className="truncate text-[10px] text-stone-500 dark:text-stone-400">
              {user?.email || config.master.email}
            </p>
          </div>
        </div>
      </div>
    </div>
  )

  return (
    <div className="flex h-screen overflow-hidden bg-[#FAF6F1] text-stone-900 transition-colors dark:bg-[#12100E] dark:text-stone-100">
      {/* Desktop Fixed Sidebar (independent scroll) */}
      <aside className="hidden w-64 shrink-0 overflow-y-auto border-r border-[#EADBCE] bg-white dark:border-[#2C2622] dark:bg-[#1A1715] lg:block">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-68 max-w-[82vw] overflow-y-auto border-r border-[#EADBCE] bg-white dark:border-[#2C2622] dark:bg-[#1A1715]">
            {renderSidebarContent(() => setMobileOpen(false))}
          </aside>
        </div>
      )}

      {/* Right Main Area (independent scroll) */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Mobile Header */}
        <header className="flex shrink-0 items-center justify-between border-b border-[#EADBCE] bg-white px-4 py-3 dark:border-[#2C2622] dark:bg-[#1A1715] lg:hidden">
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setMobileOpen(true)}
              aria-label="Ouvrir le menu"
              className="rounded-lg border border-[#EADBCE] p-1.5 text-stone-700 dark:border-[#2C2622] dark:text-stone-200"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-bold text-stone-900 dark:text-white">
                {config.app.name}
              </span>
              <span className="rounded bg-brand-600 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                Master
              </span>
            </div>
          </div>
          <button
            onClick={toggleTheme}
            aria-label="Changer de thème"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#EADBCE] text-stone-700 dark:border-[#2C2622] dark:text-stone-300"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
        </header>

        {/* Scrollable Page Content */}
        <main className="flex-1 overflow-y-auto px-4 py-5 sm:px-6 lg:px-8 lg:py-6">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
