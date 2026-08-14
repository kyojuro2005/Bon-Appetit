import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { Bell, ChefHat, Utensils, CheckCircle2, Clock, ArrowRight, UtensilsCrossed } from 'lucide-react'
import { fetchRestaurantBySlug, fetchClientOrders, subscribeToOrders } from '@/services/api'
import { getClientSessionId, formatTime } from '@/lib/utils'
import { soundNotifier } from '@/lib/audio'
import type { Order, OrderStatus } from '@/types'

export function ClientNotificationsPage() {
  const { slug } = useParams<{ slug: string }>()
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!slug) return
    const clientSessionId = getClientSessionId()

    fetchRestaurantBySlug(slug).then((resto) => {
      if (!resto) {
        setLoading(false)
        return
      }

      fetchClientOrders(resto.id, clientSessionId).then((data) => {
        setOrders(data)
        setLoading(false)
      })

      // Écoute en temps réel des changements
      const channel = subscribeToOrders(resto.id, (updatedOrder) => {
        if (updatedOrder.client_session_id === clientSessionId) {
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

  const getStatusIcon = (status: OrderStatus) => {
    switch (status) {
      case 'preparing':
        return <ChefHat className="h-4 w-4 text-indigo-500" />
      case 'ready':
        return <Utensils className="h-4 w-4 text-emerald-500" />
      case 'served':
      case 'validated':
        return <CheckCircle2 className="h-4 w-4 text-teal-500" />
      default:
        return <Clock className="h-4 w-4 text-amber-500" />
    }
  }

  const getStatusMessage = (status: OrderStatus) => {
    switch (status) {
      case 'pending':
        return 'Votre commande a été transmise à la cuisine et est en attente de validation.'
      case 'preparing':
        return 'Le chef a commencé la préparation de vos plats en cuisine.'
      case 'ready':
        return 'Vos plats sont prêts ! Vous pouvez les récupérer ou le serveur va vous les apporter.'
      case 'served':
        return 'Commande servie. Nous vous souhaitons un excellent appétit !'
      case 'validated':
        return 'Commande finalisée. Merci pour votre visite chez Bon Appétit !'
      case 'reported':
        return 'Cette commande a été annulée ou signalée.'
      default:
        return 'Mise à jour de votre commande.'
    }
  }

  return (
    <div className="p-4 max-w-lg mx-auto space-y-4">
      <div className="flex items-center justify-between border-b border-gray-100 dark:border-[#202020] pb-3">
        <div>
          <h1 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Bell className="h-4 w-4 text-brand-600" />
            <span>Suivi & Notifications</span>
          </h1>
          <p className="text-xs text-gray-500">
            Mises à jour en direct de l'état de vos commandes
          </p>
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-xl bg-gray-100 dark:bg-[#181818]" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-200 p-8 text-center dark:border-[#333]">
          <Bell className="mx-auto h-8 w-8 text-gray-400" />
          <h3 className="mt-2 text-sm font-semibold text-gray-900 dark:text-white">
            Aucune notification pour le moment
          </h3>
          <p className="mt-1 text-xs text-gray-500 max-w-xs mx-auto">
            Dès que vous passerez une commande, vous recevrez des alertes en direct sur son avancement en cuisine.
          </p>
          <div className="mt-4">
            <Link
              to={`/client/${slug}`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700 transition-colors"
            >
              <UtensilsCrossed className="h-3.5 w-3.5" />
              <span>Voir le menu</span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => (
            <div
              key={order.id}
              className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm dark:border-[#262626] dark:bg-[#141414] transition-all"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gray-100 dark:bg-[#202020]">
                    {getStatusIcon(order.status)}
                  </div>
                  <div>
                    <span className="font-mono text-[11px] font-bold text-gray-700 dark:text-gray-300">
                      Commande #{order.id.slice(0, 6).toUpperCase()}
                    </span>
                    <p className="text-[10px] text-gray-400">
                      {formatTime(order.created_at)}
                    </p>
                  </div>
                </div>

                <Link
                  to={`/client/${slug}/orders`}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400"
                >
                  <span>Détails</span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>

              <p className="mt-2 text-xs text-gray-700 dark:text-gray-300 leading-relaxed">
                {getStatusMessage(order.status)}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
