import { useEffect, useState, useMemo } from 'react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts'
import { format, subDays, startOfDay } from 'date-fns'
import { fr } from 'date-fns/locale'
import { AdminPageHeader } from '@/components/layout/AdminLayout'
import { Card, CardTitle } from '@/components/ui/Card'
import { useAuthStore } from '@/stores/authStore'
import { fetchOrders, subscribeToOrders } from '@/services/api'
import { formatPrice } from '@/lib/utils'
import type { Order, OrderStatus } from '@/types'

const COLORS = ['#f97316', '#22c55e', '#3b82f6', '#ef4444']

const isRevenueStatus = (status: OrderStatus) =>
  status === 'ready' || status === 'served' || status === 'validated'

const isPendingStatus = (status: OrderStatus) =>
  status === 'pending' || status === 'preparing'

export function AnalyticsPage() {
  const restaurant = useAuthStore((s) => s.restaurant)
  const [orders, setOrders] = useState<Order[]>([])

  useEffect(() => {
    if (!restaurant) return
    fetchOrders(restaurant.id).then(setOrders)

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

  const dailyStats = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => {
      const date = startOfDay(subDays(new Date(), 6 - i))
      const dateStr = format(date, 'yyyy-MM-dd')
      const dayOrders = orders.filter(
        (o) => format(new Date(o.created_at), 'yyyy-MM-dd') === dateStr
      )
      return {
        date: format(date, 'EEE', { locale: fr }),
        total: dayOrders.length,
        validated: dayOrders.filter((o) => isRevenueStatus(o.status)).length,
        pending: dayOrders.filter((o) => isPendingStatus(o.status)).length,
        revenue: dayOrders
          .filter((o) => isRevenueStatus(o.status))
          .reduce((s, o) => s + o.total_amount, 0),
      }
    })
    return days
  }, [orders])

  const todayOrders = useMemo(() => {
    const today = format(new Date(), 'yyyy-MM-dd')
    return orders.filter((o) => format(new Date(o.created_at), 'yyyy-MM-dd') === today)
  }, [orders])

  const statusBreakdown = useMemo(() => {
    const counts = {
      pending: todayOrders.filter((o) => isPendingStatus(o.status)).length,
      ready: todayOrders.filter((o) => o.status === 'ready').length,
      validated: todayOrders.filter((o) => o.status === 'served' || o.status === 'validated').length,
      reported: todayOrders.filter((o) => o.status === 'reported').length,
    }
    return [
      { name: 'En attente', value: counts.pending },
      { name: 'Prêtes', value: counts.ready },
      { name: 'Validées', value: counts.validated },
      { name: 'Signalées', value: counts.reported },
    ].filter((d) => d.value > 0)
  }, [todayOrders])

  const yesterdayOrders = useMemo(() => {
    const yesterday = format(subDays(new Date(), 1), 'yyyy-MM-dd')
    return orders.filter((o) => format(new Date(o.created_at), 'yyyy-MM-dd') === yesterday)
  }, [orders])

  const comparison =
    yesterdayOrders.length > 0
      ? Math.round(((todayOrders.length - yesterdayOrders.length) / yesterdayOrders.length) * 100)
      : todayOrders.length > 0
        ? 100
        : 0

  return (
    <div>
      <AdminPageHeader
        title="Analyse"
        subtitle="Récapitulatif détaillé des commandes"
      />

      <div className="p-4 lg:p-8 space-y-6">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Card>
            <p className="text-xs text-gray-500">Commandes aujourd'hui</p>
            <p className="text-2xl font-bold">{todayOrders.length}</p>
            <p className={`text-xs ${comparison >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
              {comparison >= 0 ? '+' : ''}{comparison}% vs hier
            </p>
          </Card>
          <Card>
            <p className="text-xs text-gray-500">Validées</p>
            <p className="text-2xl font-bold">
              {todayOrders.filter((o) => isRevenueStatus(o.status)).length}
            </p>
          </Card>
          <Card>
            <p className="text-xs text-gray-500">En attente</p>
            <p className="text-2xl font-bold">
              {todayOrders.filter((o) => isPendingStatus(o.status)).length}
            </p>
          </Card>
          <Card>
            <p className="text-xs text-gray-500">Revenus du jour</p>
            <p className="text-2xl font-bold">
              {formatPrice(
                todayOrders
                  .filter((o) => isRevenueStatus(o.status))
                  .reduce((s, o) => s + o.total_amount, 0)
              )}
            </p>
          </Card>
        </div>

        <Card>
          <CardTitle>Évolution sur 7 jours</CardTitle>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailyStats}>
                <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip
                  formatter={(value: number, name: string) => [
                    name === 'revenue' ? formatPrice(value) : value,
                    name === 'total' ? 'Total' : name === 'validated' ? 'Validées' : 'Revenus',
                  ]}
                />
                <Bar dataKey="total" fill="#f97316" name="total" radius={[4, 4, 0, 0]} />
                <Bar dataKey="validated" fill="#22c55e" name="validated" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {statusBreakdown.length > 0 && (
          <Card>
            <CardTitle>Répartition du jour</CardTitle>
            <div className="mt-4 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusBreakdown}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={90}
                    dataKey="value"
                    label={({ name, value }) => `${name}: ${value}`}
                  >
                    {statusBreakdown.map((_, index) => (
                      <Cell key={index} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </Card>
        )}
      </div>
    </div>
  )
}
