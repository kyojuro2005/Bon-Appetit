import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ShoppingBag, TrendingUp, Clock, UtensilsCrossed } from 'lucide-react'
import { AdminPageHeader } from '@/components/layout/AdminLayout'
import { Card } from '@/components/ui/Card'
import { MenuItemCard } from '@/components/menu/MenuItemCard'
import { useAuthStore } from '@/stores/authStore'
import { fetchMenuItems, fetchOrders } from '@/services/api'
import { formatPrice, isToday } from '@/lib/utils'
import type { MenuItem, Order } from '@/types'

export function DashboardPage() {
  const restaurant = useAuthStore((s) => s.restaurant)
  const [menuItems, setMenuItems] = useState<MenuItem[]>([])
  const [orders, setOrders] = useState<Order[]>([])

  useEffect(() => {
    if (!restaurant) return
    fetchMenuItems(restaurant.id).then(setMenuItems)
    fetchOrders(restaurant.id).then(setOrders)
  }, [restaurant])

  const todayOrders = orders.filter((o) => isToday(o.created_at))
  const pendingCount = todayOrders.filter((o) => o.status === 'pending').length
  const validatedCount = todayOrders.filter((o) => o.status === 'validated').length
  const todayRevenue = todayOrders
    .filter((o) => o.status === 'validated')
    .reduce((sum, o) => sum + o.total_amount, 0)

  const stats = [
    { label: 'Commandes du jour', value: todayOrders.length, icon: ShoppingBag, color: 'text-blue-600' },
    { label: 'En attente', value: pendingCount, icon: Clock, color: 'text-amber-600' },
    { label: 'Validées', value: validatedCount, icon: TrendingUp, color: 'text-emerald-600' },
    { label: 'Revenus', value: formatPrice(todayRevenue), icon: TrendingUp, color: 'text-brand-600' },
  ]

  return (
    <div>
      <AdminPageHeader
        title="Dashboard"
        subtitle={`Aperçu de ${restaurant?.name || 'votre restaurant'}`}
      />

      <div className="p-4 lg:p-8 space-y-6">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {stats.map(({ label, value, icon: Icon, color }) => (
            <Card key={label}>
              <div className="flex items-center gap-3">
                <div className={`rounded-lg bg-gray-100 p-2 dark:bg-gray-800 ${color}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs text-gray-500">{label}</p>
                  <p className="text-lg font-bold">{value}</p>
                </div>
              </div>
            </Card>
          ))}
        </div>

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
