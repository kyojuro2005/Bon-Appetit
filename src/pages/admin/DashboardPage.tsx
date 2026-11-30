import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ShoppingBag, TrendingUp, Clock, UtensilsCrossed, Star, MessageSquare, CheckCircle2 } from 'lucide-react'
import { AdminPageHeader } from '@/components/layout/AdminLayout'
import { Card } from '@/components/ui/Card'
import { MenuItemCard } from '@/components/menu/MenuItemCard'
import { useAuthStore } from '@/stores/authStore'
import {
  fetchMenuItems,
  fetchOrders,
  fetchRestaurantRatingSummary,
  fetchRestaurantReviews,
  subscribeToOrders,
} from '@/services/api'
import { formatPrice, formatDateTime, isToday } from '@/lib/utils'
import type { MenuItem, Order, RestaurantReview } from '@/types'

export function DashboardPage() {
  const restaurant = useAuthStore((s) => s.restaurant)
  const [menuItems, setMenuItems] = useState<MenuItem[]>([])
  const [orders, setOrders] = useState<Order[]>([])
  const [reviews, setReviews] = useState<RestaurantReview[]>([])
  const [ratingSummary, setRatingSummary] = useState<{ average: number; count: number }>({ average: 5.0, count: 0 })

  useEffect(() => {
    if (!restaurant) return
    fetchMenuItems(restaurant.id).then(setMenuItems)
    fetchOrders(restaurant.id).then(setOrders)
    fetchRestaurantRatingSummary(restaurant.id).then(setRatingSummary)
    fetchRestaurantReviews(restaurant.id).then(setReviews)

    // Écoute temps réel pour actualiser Revenus du jour, En attente et Validées instantanément
    const channel = subscribeToOrders(restaurant.id, (updatedOrder) => {
      setOrders((prev) => {
        const exists = prev.find((o) => o.id === updatedOrder.id)
        if (exists) {
          return prev.map((o) => (o.id === updatedOrder.id ? { ...o, ...updatedOrder } : o))
        }
        return [updatedOrder, ...prev]
      })
    })

    return () => {
      channel.unsubscribe()
    }
  }, [restaurant])

  const todayOrders = orders.filter((o) => isToday(o.created_at))
  const pendingCount = todayOrders.filter(
    (o) => o.status === 'pending' || o.status === 'preparing'
  ).length
  const validatedCount = todayOrders.filter(
    (o) => o.status === 'ready' || o.status === 'served' || o.status === 'validated'
  ).length
  const todayRevenue = todayOrders
    .filter((o) => o.status === 'ready' || o.status === 'served' || o.status === 'validated')
    .reduce((sum, o) => sum + o.total_amount, 0)

  const stats = [
    { label: 'Commandes du jour', value: todayOrders.length, icon: ShoppingBag, color: 'text-gray-600 dark:text-gray-300' },
    { label: 'En attente', value: pendingCount, icon: Clock, color: 'text-amber-600 dark:text-amber-500' },
    { label: 'Validées', value: validatedCount, icon: TrendingUp, color: 'text-emerald-600 dark:text-emerald-500' },
    { label: 'Revenus du jour', value: formatPrice(todayRevenue), icon: TrendingUp, color: 'text-brand-600 dark:text-brand-500' },
    {
      label: 'Satisfaction client',
      value: `${ratingSummary.average > 0 ? ratingSummary.average.toFixed(1) : '5.0'} / 5`,
      subtitle: `${ratingSummary.count} avis client${ratingSummary.count > 1 ? 's' : ''}`,
      icon: Star,
      color: 'text-amber-500',
    },
  ]

  return (
    <div>
      <AdminPageHeader
        title="Dashboard"
        subtitle={`Aperçu de ${restaurant?.name || 'votre restaurant'}`}
      />

      <div className="p-4 lg:p-8 space-y-6">
        {/* Grille des statistiques principales */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {stats.map(({ label, value, subtitle, icon: Icon, color }) => (
            <Card key={label} className="relative overflow-hidden">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium text-gray-500 dark:text-gray-400">{label}</p>
                  <p className="mt-2 text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
                    {value}
                  </p>
                  {subtitle && (
                    <p className="text-[11px] text-gray-400 mt-0.5">{subtitle}</p>
                  )}
                </div>
                <Icon className={`h-5 w-5 ${color} stroke-[1.75]`} />
              </div>
            </Card>
          ))}
        </div>

        {/* Section Avis clients & réputation */}
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-gray-900 dark:text-white">
              <Star className="h-5 w-5 text-amber-500 fill-amber-400" />
              <span>Avis & Retours clients récents</span>
            </h2>
            <span className="text-xs font-medium text-gray-500">
              Note globale : <strong className="text-amber-500">{ratingSummary.average} / 5</strong> ({ratingSummary.count} avis)
            </span>
          </div>

          {reviews.length === 0 ? (
            <Card className="p-6 text-center border-dashed">
              <MessageSquare className="h-8 w-8 text-gray-300 dark:text-gray-600 mx-auto mb-2" />
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                Aucun avis client pour le moment
              </p>
              <p className="text-xs text-gray-400 mt-1 max-w-sm mx-auto">
                Dès que vos clients auront dégusté et noté leurs commandes servies via l'application, leurs avis s'afficheront ici.
              </p>
            </Card>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {reviews.slice(0, 6).map((rev) => (
                <Card key={rev.id} className="p-4 flex flex-col justify-between space-y-2">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-gray-900 dark:text-white">
                        {rev.customer_name || 'Client'}
                      </span>
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`h-3.5 w-3.5 ${
                              s <= rev.rating
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-gray-300 dark:text-gray-600'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    {rev.comment ? (
                      <p className="mt-2 text-xs text-gray-600 dark:text-gray-300 italic line-clamp-3">
                        « {rev.comment} »
                      </p>
                    ) : (
                      <p className="mt-2 text-[11px] text-gray-400 italic">
                        Aucun commentaire écrit.
                      </p>
                    )}
                  </div>
                  <div className="pt-2 border-t border-gray-100 dark:border-[#222] flex items-center justify-between text-[10px] text-gray-400">
                    <span className="text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
                      <CheckCircle2 className="h-3 w-3" />
                      <span>Commande vérifiée</span>
                    </span>
                    <span>{formatDateTime(rev.created_at)}</span>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </section>

        {/* Section Aperçu du menu */}
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <UtensilsCrossed className="h-5 w-5" />
              Aperçu du menu
            </h2>
            <Link to="/admin/menu" className="text-sm text-brand-600 hover:underline">
              Voir tout
            </Link>
          </div>
          <div className="grid gap-3 lg:grid-cols-2">
            {menuItems.slice(0, 4).map((item) => (
              <MenuItemCard key={item.id} item={item} />
            ))}
            {menuItems.length === 0 && (
              <Card>
                <p className="text-sm text-gray-500">Aucun plat au menu. Ajoutez-en depuis la section Menu.</p>
              </Card>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
