import { NavLink, Outlet, useParams, Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { UtensilsCrossed, Bell, Clock, Settings, ShoppingBag, Sun, Moon, Utensils } from 'lucide-react'
import { cn, getClientSessionId } from '@/lib/utils'
import { useThemeStore } from '@/stores/themeStore'
import { useCartStore } from '@/stores/cartStore'
import { fetchRestaurantBySlug, fetchClientOrders, subscribeToOrders } from '@/services/api'
import { PWAInstallBanner } from '@/components/pwa/PWAInstallBanner'
import type { Restaurant } from '@/types'

export function ClientLayout() {
  const { slug } = useParams<{ slug: string }>()
  const { theme, toggleTheme } = useThemeStore()
  const cartCount = useCartStore((s) => s.items.reduce((n, i) => n + i.quantity, 0))
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null)
  const [activeOrdersCount, setActiveOrdersCount] = useState(0)

  useEffect(() => {
    if (!slug) return
    const clientSessionId = getClientSessionId()

    fetchRestaurantBySlug(slug).then((resto) => {
      if (!resto) return
      setRestaurant(resto)

      // Compter les commandes actives pour le badge
      fetchClientOrders(resto.id, clientSessionId).then((orders) => {
        const active = orders.filter((o) => o.status === 'pending' || o.status === 'preparing' || o.status === 'ready')
        setActiveOrdersCount(active.length)
      })

      const channel = subscribeToOrders(resto.id, (order) => {
        if (order.client_session_id === clientSessionId) {
          fetchClientOrders(resto.id, clientSessionId).then((orders) => {
            const active = orders.filter((o) => o.status === 'pending' || o.status === 'preparing' || o.status === 'ready')
            setActiveOrdersCount(active.length)
          })
        }
      })

      return () => {
        channel.unsubscribe()
      }
    })
  }, [slug])

  const navItems = [
    { to: `/client/${slug}`, icon: UtensilsCrossed, label: 'Menu', end: true },
    {
      to: `/client/${slug}/notifications`,
      icon: Bell,
      label: 'Notifications',
      badge: activeOrdersCount > 0 ? activeOrdersCount : undefined,
    },
    { to: `/client/${slug}/orders`, icon: Clock, label: 'Historique' },
    { to: `/client/${slug}/settings`, icon: Settings, label: 'Paramètres' },
  ]

  return (
    <div className="flex min-h-screen flex-col bg-gray-50/50 text-gray-900 transition-colors dark:bg-[#0d0d0d] dark:text-gray-100">
      {/* PWA Install Banner */}
      <PWAInstallBanner />

      {/* Top Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-gray-200 bg-white/95 px-4 py-2.5 backdrop-blur-md dark:border-[#202020] dark:bg-[#121212]/95">
        <div className="flex items-center gap-2.5">
          {restaurant?.logo_url ? (
            <img
              src={restaurant.logo_url}
              alt="Logo"
              className="h-7 w-7 rounded-md object-cover border border-gray-200 dark:border-[#333]"
            />
          ) : (
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-brand-600 text-white">
              <Utensils className="h-4 w-4" />
            </div>
          )}
          <div>
            <h1 className="text-xs font-bold tracking-tight text-gray-900 dark:text-white truncate max-w-[170px]">
              {restaurant?.name || 'Restaurant'}
            </h1>
            <p className="text-[10px] text-gray-400">Commander en ligne</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Bouton Panier Header */}
          <Link
            to={`/client/${slug}/cart`}
            className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-100 dark:border-[#262626] dark:text-gray-300 dark:hover:bg-[#1c1c1c] transition-colors"
            title="Panier"
          >
            <ShoppingBag className="h-4 w-4" />
            {cartCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-brand-600 text-[9px] font-bold text-white shadow-sm">
                {cartCount}
              </span>
            )}
          </Link>

          {/* Theme Switcher */}
          <button
            onClick={toggleTheme}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-100 dark:border-[#262626] dark:text-gray-300 dark:hover:bg-[#1c1c1c]"
            aria-label="Changer le thème"
          >
            {theme === 'dark' ? (
              <Sun className="h-3.5 w-3.5 text-amber-400" />
            ) : (
              <Moon className="h-3.5 w-3.5 text-gray-600" />
            )}
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 pb-24">
        <Outlet />
      </main>

      {/* Mobile Bottom Navigation (4 Tabs) */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-gray-200 bg-white/95 safe-bottom backdrop-blur-md dark:border-[#202020] dark:bg-[#121212]/95">
        <div className="flex justify-around py-1.5 max-w-lg mx-auto">
          {navItems.map(({ to, icon: Icon, label, end, badge }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'relative flex flex-col items-center gap-0.5 px-3 py-1 text-[10px] font-medium transition-colors',
                  isActive ? 'text-brand-600 font-semibold' : 'text-gray-500 dark:text-gray-400'
                )
              }
            >
              <div className="relative">
                <Icon className="h-4 w-4" />
                {badge !== undefined && badge > 0 && (
                  <span className="absolute -right-2 -top-1.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-brand-600 text-[8px] font-bold text-white animate-pulse">
                    {badge}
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
