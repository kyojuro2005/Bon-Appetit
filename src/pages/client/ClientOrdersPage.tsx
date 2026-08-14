import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import {
  Clock,
  ChefHat,
  Utensils,
  CheckCircle2,
  X,
  UtensilsCrossed,
  RefreshCw,
  ShoppingBag,
} from 'lucide-react'
import {
  fetchRestaurantBySlug,
  fetchClientOrders,
  subscribeToOrders,
  cancelClientOrder,
} from '@/services/api'
import { formatPrice, formatDateTime, formatTime, getClientSessionId } from '@/lib/utils'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { Button } from '@/components/ui/Button'
import { soundNotifier } from '@/lib/audio'
import type { Order, OrderStatus, Restaurant } from '@/types'

export function ClientOrdersPage() {
  const { slug } = useParams<{ slug: string }>()
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null)
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [cancellingId, setCancellingId] = useState<string | null>(null)

  const loadOrders = async (restoId: string, sessionId: string) => {
    const data = await fetchClientOrders(restoId, sessionId)
    setOrders(data)
  }

  useEffect(() => {
    if (!slug) return
    const sessionId = getClientSessionId()

    fetchRestaurantBySlug(slug).then((resto) => {
      if (!resto) {
        setLoading(false)
        return
      }
      setRestaurant(resto)

      loadOrders(resto.id, sessionId).finally(() => setLoading(false))

      // Écoute temps réel des commandes du client
      const channel = subscribeToOrders(resto.id, (updatedOrder) => {
        if (updatedOrder.client_session_id === sessionId) {
          soundNotifier.playNewOrderSound()
          setOrders((prev) => {
            const exists = prev.find((o) => o.id === updatedOrder.id)
            if (exists) {
              return prev.map((o) => (o.id === updatedOrder.id ? { ...o, ...updatedOrder } : o))
            }
            return [updatedOrder, ...prev]
          })
        }
      })

      return () => {
        channel.unsubscribe()
      }
    })
  }, [slug])

  // Annulation de la commande si encore "En attente"
  const handleCancelOrder = async (orderId: string) => {
    if (!restaurant) return
    if (!confirm('Voulez-vous vraiment annuler cette commande ?')) return

    setCancellingId(orderId)
    try {
      await cancelClientOrder(orderId, restaurant.id)
      const sessionId = getClientSessionId()
      await loadOrders(restaurant.id, sessionId)
      soundNotifier.playActionSuccessSound()
    } catch (err) {
      console.error('Erreur lors de l\'annulation:', err)
    } finally {
      setCancellingId(null)
    }
  }

  // Étapes de la timeline
  const getTimelineSteps = (status: OrderStatus) => {
    const steps: { label: string; key: OrderStatus; icon: typeof Clock }[] = [
      { label: 'Reçue', key: 'pending', icon: Clock },
      { label: 'En cuisine', key: 'preparing', icon: ChefHat },
      { label: 'Prête', key: 'ready', icon: Utensils },
      { label: 'Servie', key: 'served', icon: CheckCircle2 },
    ]

    const statusOrder: Record<OrderStatus, number> = {
      pending: 0,
      preparing: 1,
      ready: 2,
      served: 3,
      validated: 4,
      reported: -1,
    }

    const currentLevel = statusOrder[status] ?? 0

    return { steps, currentLevel }
  }

  if (loading) {
    return (
      <div className="p-4 max-w-lg mx-auto space-y-4">
        <div className="h-6 w-32 animate-pulse bg-gray-200 rounded dark:bg-[#202020]" />
        {[1, 2].map((i) => (
          <div key={i} className="h-32 animate-pulse rounded-xl bg-gray-100 dark:bg-[#181818]" />
        ))}
      </div>
    )
  }

  return (
    <div className="p-4 max-w-lg mx-auto space-y-4">
      {/* En-tête */}
      <div className="flex items-center justify-between border-b border-gray-100 dark:border-[#202020] pb-3">
        <div>
          <h1 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Clock className="h-4 w-4 text-brand-600" />
            <span>Historique de vos commandes</span>
          </h1>
          <p className="text-xs text-gray-500">
            Suivez l'état en direct de vos commandes passées
          </p>
        </div>

        {restaurant && (
          <button
            onClick={() => loadOrders(restaurant.id, getClientSessionId())}
            className="rounded-lg p-1.5 text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-[#1c1c1c]"
            title="Rafraîchir"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        )}
      </div>

      {orders.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-200 p-8 text-center dark:border-[#333]">
          <ShoppingBag className="mx-auto h-8 w-8 text-gray-400" />
          <h3 className="mt-2 text-sm font-semibold text-gray-900 dark:text-white">
            Aucune commande enregistrée
          </h3>
          <p className="mt-1 text-xs text-gray-500 max-w-xs mx-auto">
            Vos commandes passées sur cet appareil s'afficheront ici avec leur statut en direct.
          </p>
          <div className="mt-4">
            <Link
              to={`/client/${slug}`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700 transition-colors"
            >
              <UtensilsCrossed className="h-3.5 w-3.5" />
              <span>Commander maintenant</span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const { steps, currentLevel } = getTimelineSteps(order.status)
            const isCancelled = order.status === 'reported'

            return (
              <div
                key={order.id}
                className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm dark:border-[#262626] dark:bg-[#141414] space-y-3"
              >
                {/* Header commande */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-xs font-bold text-gray-900 dark:text-white">
                        #{order.id.slice(0, 6).toUpperCase()}
                      </span>
                      <StatusBadge status={order.status} />
                    </div>
                    <p className="text-[10px] text-gray-400 mt-0.5">
                      Passée le {formatDateTime(order.created_at)}
                    </p>
                  </div>

                  <span className="text-sm font-bold text-brand-600 dark:text-brand-400">
                    {formatPrice(order.total_amount)}
                  </span>
                </div>

                {/* Timeline d'avancement (si non annulée) */}
                {!isCancelled && (
                  <div className="py-2">
                    <div className="grid grid-cols-4 gap-1 text-center">
                      {steps.map((step, idx) => {
                        const isDone = currentLevel >= idx
                        const isCurrent = currentLevel === idx
                        const Icon = step.icon

                        return (
                          <div key={step.key} className="flex flex-col items-center">
                            <div
                              className={`flex h-7 w-7 items-center justify-center rounded-full transition-all ${
                                isDone
                                  ? isCurrent
                                    ? 'bg-brand-600 text-white ring-2 ring-brand-300'
                                    : 'bg-emerald-600 text-white'
                                  : 'bg-gray-100 text-gray-400 dark:bg-[#202020]'
                              }`}
                            >
                              <Icon className="h-3.5 w-3.5" />
                            </div>
                            <span
                              className={`mt-1 text-[9px] font-medium ${
                                isDone ? 'text-gray-900 dark:text-white font-bold' : 'text-gray-400'
                              }`}
                            >
                              {step.label}
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}

                {/* Détails : Table / Client */}
                <div className="rounded-lg bg-gray-50 dark:bg-[#1c1c1c] p-2.5 text-xs text-gray-600 dark:text-gray-300 space-y-1">
                  <div className="flex justify-between">
                    <span className="text-gray-400">Client / Table :</span>
                    <span className="font-semibold text-gray-900 dark:text-white">
                      {order.customer_name || 'Client sur place'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Heure prévue :</span>
                    <span className="font-medium">{formatTime(order.arrival_time)}</span>
                  </div>
                </div>

                {/* Articles commandés */}
                {order.order_items && order.order_items.length > 0 && (
                  <ul className="divide-y divide-gray-100 dark:divide-[#202020] border-t border-gray-100 pt-2 dark:border-[#202020] text-xs">
                    {order.order_items.map((item) => (
                      <li key={item.id} className="flex justify-between py-1 text-gray-700 dark:text-gray-300">
                        <span>
                          <strong className="text-brand-600 dark:text-brand-400">{item.quantity}x</strong>{' '}
                          {item.menu_item?.name || 'Plat'}
                        </span>
                        <span className="text-gray-400 font-medium">
                          {formatPrice(item.unit_price * item.quantity)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}

                {/* Note client */}
                {order.notes && (
                  <p className="text-[11px] italic text-gray-500 bg-amber-50/60 dark:bg-amber-950/20 p-2 rounded">
                    Note : {order.notes}
                  </p>
                )}

                {/* BOUTON ANNULER LA COMMANDE (Si encore En attente) */}
                {order.status === 'pending' && (
                  <div className="border-t border-gray-100 pt-2 dark:border-[#202020]">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleCancelOrder(order.id)}
                      loading={cancellingId === order.id}
                      className="w-full text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-semibold flex items-center justify-center gap-1.5"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Annuler cette commande</span>
                    </Button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
