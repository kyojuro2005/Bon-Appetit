import { useEffect, useState, useCallback, useRef } from 'react'
import { AdminPageHeader } from '@/components/layout/AdminLayout'
import { OrderCard } from '@/components/orders/OrderCard'
import { useAuthStore } from '@/stores/authStore'
import { fetchOrders, updateOrderStatus, subscribeToOrders, updateOrderPayment } from '@/services/api'
import { soundNotifier } from '@/lib/audio'
import type { Order, OrderStatus, PaymentMethod, PaymentStatus } from '@/types'
import { ORDER_STATUS_LABELS } from '@/types'
import { ShoppingBag, Volume2, VolumeX, RefreshCw } from 'lucide-react'

export function OrdersPage() {
  const restaurant = useAuthStore((s) => s.restaurant)
  const [orders, setOrders] = useState<Order[]>([])
  const [filter, setFilter] = useState<OrderStatus | 'all'>('all')
  const [soundEnabled, setSoundEnabled] = useState(false)
  const [newOrderAlert, setNewOrderAlert] = useState(false)
  const [loading, setLoading] = useState(false)
  const previousCountRef = useRef<number>(0)

  const loadOrders = useCallback(async () => {
    if (!restaurant) return
    setLoading(true)
    const data = await fetchOrders(restaurant.id)
    setOrders(data)
    setLoading(false)
  }, [restaurant])

  useEffect(() => {
    loadOrders()
    if (!restaurant) return

    const channel = subscribeToOrders(restaurant.id, (updatedOrder) => {
      setOrders((prev) => {
        const exists = prev.find((o) => o.id === updatedOrder.id)
        if (!exists) {
          // Nouvelle commande entrante
          if (soundEnabled) {
            soundNotifier.playNewOrderSound()
          }
          setNewOrderAlert(true)
          setTimeout(() => setNewOrderAlert(false), 4000)
          return [updatedOrder, ...prev]
        }
        return prev.map((o) => (o.id === updatedOrder.id ? { ...o, ...updatedOrder } : o))
      })
    })

    return () => {
      channel.unsubscribe()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurant, loadOrders])

  // Suivi du compteur de commandes pour détecter nouvelles entrées
  useEffect(() => {
    const pendingCount = orders.filter((o) => o.status === 'pending').length
    if (pendingCount > previousCountRef.current && previousCountRef.current !== 0) {
      if (soundEnabled) soundNotifier.playNewOrderSound()
      setNewOrderAlert(true)
      setTimeout(() => setNewOrderAlert(false), 4000)
    }
    previousCountRef.current = pendingCount
  }, [orders, soundEnabled])

  const handleStatusChange = async (orderId: string, status: OrderStatus) => {
    if (!restaurant) return
    // Mise à jour optimiste
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status } : o))
    )
    await updateOrderStatus(orderId, status, restaurant.id)
  }

  const handlePaymentChange = async (orderId: string, paymentStatus: PaymentStatus, paymentMethod?: PaymentMethod) => {
    if (!restaurant) return
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, payment_status: paymentStatus, payment_method: paymentMethod || o.payment_method } : o))
    )
    await updateOrderPayment(orderId, restaurant.id, paymentStatus, paymentMethod)
  }

  const filtered = filter === 'all' ? orders : orders.filter((o) => o.status === filter)

  const pendingCount = orders.filter((o) => o.status === 'pending').length
  const preparingCount = orders.filter((o) => o.status === 'preparing').length
  const readyCount = orders.filter((o) => o.status === 'ready').length

  const filters: { key: OrderStatus | 'all'; label: string; count?: number }[] = [
    { key: 'all', label: 'Toutes', count: orders.length },
    { key: 'pending', label: 'En attente', count: pendingCount },
    { key: 'preparing', label: 'En préparation', count: preparingCount },
    { key: 'ready', label: 'Prêtes', count: readyCount },
    { key: 'served', label: 'Servies' },
    { key: 'validated', label: 'Clôturées' },
    { key: 'reported', label: 'Signalées' },
  ]

  return (
    <div>
      <AdminPageHeader
        title="Commandes"
        subtitle="Gestion et suivi en temps réel des commandes clients"
      />

      {/* Alerte nouvelle commande */}
      {newOrderAlert && (
        <div className="mx-4 mt-3 animate-pulse rounded-xl border border-brand-300 bg-brand-50 px-4 py-3 text-sm font-semibold text-brand-700 dark:border-brand-700 dark:bg-brand-950/30 dark:text-brand-300 flex items-center gap-2">
          <ShoppingBag className="h-4 w-4" />
          Nouvelle commande reçue !
        </div>
      )}

      <div className="p-4 lg:p-8 space-y-5">
        {/* Barre de contrôles */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex gap-2 overflow-x-auto pb-1">
            {filters.map(({ key, label, count }) => (
              <button
                key={key}
                onClick={() => setFilter(key)}
                className={`shrink-0 inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  filter === key
                    ? 'bg-brand-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-[#1c1c1c] dark:text-gray-300 dark:hover:bg-[#262626]'
                }`}
              >
                {label}
                {count !== undefined && count > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      filter === key
                        ? 'bg-white/20 text-white'
                        : key === 'pending'
                        ? 'bg-amber-500 text-white'
                        : 'bg-gray-300 text-gray-700 dark:bg-[#333] dark:text-gray-200'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            ))}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              onClick={() => setSoundEnabled((s) => !s)}
              className="rounded-lg border border-gray-200 p-2 text-gray-600 hover:bg-gray-100 dark:border-[#333] dark:text-gray-300 dark:hover:bg-[#1c1c1c]"
              title={soundEnabled ? 'Désactiver son' : 'Activer son'}
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
            <button
              onClick={loadOrders}
              disabled={loading}
              className="rounded-lg border border-gray-200 p-2 text-gray-600 hover:bg-gray-100 dark:border-[#333] dark:text-gray-300 dark:hover:bg-[#1c1c1c] disabled:opacity-50"
              title="Rafraîchir"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Liste des commandes */}
        <div className="space-y-3">
          {filtered.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              isAdmin
              onStatusChange={handleStatusChange}
              onPaymentChange={handlePaymentChange}
            />
          ))}
          {filtered.length === 0 && (
            <div className="rounded-xl border border-dashed border-gray-200 p-10 text-center dark:border-[#333]">
              <ShoppingBag className="mx-auto h-8 w-8 text-gray-400" />
              <p className="mt-2 text-sm font-medium text-gray-900 dark:text-white">
                {filter === 'all'
                  ? 'Aucune commande pour le moment'
                  : `Aucune commande avec le statut "${ORDER_STATUS_LABELS[filter as OrderStatus] || filter}"`}
              </p>
              <p className="mt-1 text-xs text-gray-500">
                Les nouvelles commandes apparaissent ici en temps réel avec une alerte sonore.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
