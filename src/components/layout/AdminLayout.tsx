import { NavLink, Outlet } from 'react-router-dom'
import { useEffect, useState } from 'react'
import {
  LayoutDashboard,
  ShoppingBag,
  BarChart3,
  UtensilsCrossed,
  History,
  Settings,
  Bell,
  User,
  Utensils,
  AlertOctagon,
  Truck,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/authStore'
import { config } from '@/config'
import { fetchNotifications } from '@/services/api'

export function AdminLayout() {
  const restaurant = useAuthStore((s) => s.restaurant)
  const [unreadCount, setUnreadCount] = useState(0)

  useEffect(() => {
    if (!restaurant) return
    fetchNotifications(restaurant.id).then((notifs) => {
      setUnreadCount(notifs.filter((n) => !n.is_read).length)
    })
  }, [restaurant])

  const navItems = [
    { to: '/admin', icon: LayoutDashboard, label: 'Dashboard', end: true },
    { to: '/admin/orders', icon: ShoppingBag, label: 'Commandes' },
    { to: '/admin/menu', icon: UtensilsCrossed, label: 'Menu' },
    { to: '/admin/history', icon: History, label: 'Historique' },
    { to: '/admin/analytics', icon: BarChart3, label: 'Analyse' },
    {
      to: '/admin/notifications',
      icon: Bell,
      label: 'Notifications',
      badge: unreadCount > 0 ? unreadCount : undefined,
    },
    { to: '/admin/delivery', icon: Truck, label: 'Livraison', soonBadge: true },
    { to: '/admin/settings', icon: Settings, label: 'Paramètres' },
    { to: '/admin/account', icon: User, label: 'Compte' },
  ]

  const mobileNavItems = [
    { to: '/admin', icon: LayoutDashboard, label: 'Dashboard', end: true },
    { to: '/admin/orders', icon: ShoppingBag, label: 'Commandes' },
    { to: '/admin/menu', icon: UtensilsCrossed, label: 'Menu' },
    {
      to: '/admin/notifications',
      icon: Bell,
      label: 'Notifications',
      badge: unreadCount > 0 ? unreadCount : undefined,
    },
    { to: '/admin/settings', icon: Settings, label: 'Paramètres' },
  ]

  return (
    <div className="flex min-h-screen flex-col lg:flex-row bg-white dark:bg-[#0d0d0d] text-gray-900 dark:text-gray-100">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-gray-200 lg:bg-white lg:dark:border-[#1e1e1e] lg:dark:bg-[#141414]">
        {/* Logo / Nom */}
        <div className="flex items-center gap-3 border-b border-gray-200 px-4 py-4 dark:border-[#1e1e1e]">
          {restaurant?.logo_url ? (
            <img
              src={restaurant.logo_url}
              alt="Logo"
              className="h-9 w-9 rounded-lg object-cover border border-gray-200 dark:border-[#333]"
            />
          ) : (
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white">
              <Utensils className="h-5 w-5" />
            </div>
          )}
          <div>
            <p className="text-sm font-bold tracking-tight">{config.app.name}</p>
            <p className="max-w-[160px] truncate text-xs text-gray-500 dark:text-gray-400">
              {restaurant?.name || 'Mon Restaurant'}
            </p>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-0.5 p-3">
          {navItems.map(({ to, icon: Icon, label, end, badge, soonBadge }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-brand-600 text-white'
                    : 'text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-[#1c1c1c]'
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="flex-1">{label}</span>
                  {badge !== undefined && (
                    <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${isActive ? 'bg-white/20 text-white' : 'bg-brand-600 text-white'}`}>
                      {badge}
                    </span>
                  )}
                  {soonBadge && (
                    <span className={`rounded px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider ${isActive ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-500 dark:bg-[#262626] dark:text-gray-400'}`}>
                      Bientôt
                    </span>
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>
      </aside>

      {/* Zone de contenu principale */}
      <div className="flex flex-1 flex-col pb-20 lg:pb-0">
        {/* Bandeau suspension */}
        {restaurant && !restaurant.is_active && (
          <div className="border-b border-red-300 bg-red-600 p-4 text-white dark:border-red-900">
            <div className="mx-auto flex max-w-5xl items-start gap-3">
              <AlertOctagon className="h-5 w-5 shrink-0 mt-0.5" />
              <div>
                <h3 className="font-bold text-sm">Votre compte restaurant a été suspendu par l'administration</h3>
                <p className="mt-0.5 text-xs text-red-100">
                  Motif : {restaurant.suspension_reason || 'Suspension administrative en cours de régularisation.'}
                </p>
              </div>
            </div>
          </div>
        )}

        <main className="flex-1">
          <Outlet />
        </main>
      </div>

      {/* Navigation Mobile */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-gray-200 bg-white safe-bottom lg:hidden dark:border-[#1e1e1e] dark:bg-[#141414]">
        <div className="flex justify-around px-2 py-2">
          {mobileNavItems.map(({ to, icon: Icon, label, end, badge }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'relative flex flex-col items-center gap-0.5 px-3 py-1 text-[10px] font-medium transition-colors',
                  isActive ? 'text-brand-600' : 'text-gray-500 dark:text-gray-400'
                )
              }
            >
              <div className="relative">
                <Icon className="h-5 w-5" />
                {badge !== undefined && (
                  <span className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-brand-600 text-[9px] font-bold text-white">
                    {badge > 9 ? '9+' : badge}
                  </span>
                )}
              </div>
              <span>{label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}

export function AdminPageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <header className="border-b border-gray-200 bg-white px-4 py-4 dark:border-[#1e1e1e] dark:bg-[#141414] lg:px-8">
      <h1 className="text-xl font-bold tracking-tight text-gray-900 dark:text-white">{title}</h1>
      {subtitle && <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">{subtitle}</p>}
    </header>
  )
}
