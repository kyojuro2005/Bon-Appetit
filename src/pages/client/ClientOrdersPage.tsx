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
  MapPin,
  Navigation,
  Star,
  MessageSquareHeart,
  Check,
} from 'lucide-react'
import {
  fetchRestaurantBySlug,
  fetchClientOrders,
  cancelClientOrder,
  createRestaurantReview,
} from '@/services/api'
import { formatPrice, formatDateTime, formatTime, getClientSessionId } from '@/lib/utils'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { PaymentBadge } from '@/components/orders/PaymentBadge'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { soundNotifier } from '@/lib/audio'
import { useTranslation } from '@/i18n/translations'
import type { Order, OrderStatus, Restaurant } from '@/types'

const REVIEWED_STORAGE_KEY = 'bon-appetit-reviewed-orders'
const CANCEL_WINDOW_MS = 5 * 60 * 1000

export function ClientOrdersPage({ mode = 'orders' }: { mode?: 'orders' | 'history' }) {
  const { slug } = useParams<{ slug: string }>()
  const { t } = useTranslation()
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null)
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [cancellingId, setCancellingId] = useState<string | null>(null)
  const [cancelError, setCancelError] = useState<string | null>(null)
  const [nowMs, setNowMs] = useState<number>(() => Date.now())

  // Gestion des avis
  const [reviewedOrders, setReviewedOrders] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(REVIEWED_STORAGE_KEY) || '[]')
    } catch {
      return []
    }
  })
  const [reviewOrder, setReviewOrder] = useState<Order | null>(null)
  const [rating, setRating] = useState<number>(5)
  const [hoverRating, setHoverRating] = useState<number>(0)
  const [reviewerName, setReviewerName] = useState<string>('')
  const [reviewComment, setReviewComment] = useState<string>('')
  const [submittingReview, setSubmittingReview] = useState(false)
  const [reviewSuccess, setReviewSuccess] = useState(false)

  const loadOrders = async (restoId: string, sessionId: string) => {
    const data = await fetchClientOrders(restoId, sessionId)
    setOrders(data)
  }

  useEffect(() => {
    if (!slug) return
    const sessionId = getClientSessionId()
    let active = true
    let intervalId: number | undefined

    fetchRestaurantBySlug(slug).then((resto) => {
      if (!active) return
      if (!resto) {
        setLoading(false)
        return
      }
      setRestaurant(resto)

      loadOrders(resto.id, sessionId).finally(() => {
        if (active) setLoading(false)
      })

      // Actualisation périodique sécurisée des commandes de cette session uniquement
      intervalId = window.setInterval(() => {
        loadOrders(resto.id, sessionId)
      }, 10000)
    })

    return () => {
      active = false
      if (intervalId) window.clearInterval(intervalId)
    }
  }, [slug])

  // Tick 1 seconde uniquement si une commande "pending" est encore dans la fenêtre de 5 minutes
  useEffect(() => {
    const hasActiveCancelWindow = orders.some((o) => {
      if (o.status !== 'pending') return false
      return Date.now() - new Date(o.created_at).getTime() < CANCEL_WINDOW_MS
    })
    if (!hasActiveCancelWindow) return

    const timer = window.setInterval(() => {
      setNowMs(Date.now())
    }, 1000)
    return () => window.clearInterval(timer)
  }, [orders])

  // Annulation de la commande (uniquement si "pending" ET dans les 5 premières minutes)
  const handleCancelOrder = async (orderId: string) => {
    if (!restaurant) return
    if (!confirm('Voulez-vous vraiment annuler cette commande ?')) return

    setCancellingId(orderId)
    setCancelError(null)
    try {
      const { error } = await cancelClientOrder(orderId, restaurant.id)
      if (error) {
        throw new Error(error.message || 'Impossible d’annuler cette commande.')
      }
      const sessionId = getClientSessionId()
      await loadOrders(restaurant.id, sessionId)
      soundNotifier.playActionSuccessSound()
    } catch (err: any) {
      setCancelError(err?.message || 'Impossible d’annuler cette commande.')
      const sessionId = getClientSessionId()
      await loadOrders(restaurant.id, sessionId)
    } finally {
      setCancellingId(null)
    }
  }

  // Ouverture du formulaire d'avis
  const openReviewModal = (order: Order) => {
    setReviewOrder(order)
    setReviewerName(order.customer_name || '')
    setRating(5)
    setReviewComment('')
    setReviewSuccess(false)
  }

  // Soumission de l'avis
  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!restaurant || !reviewOrder) return

    setSubmittingReview(true)
    try {
      const res = await createRestaurantReview({
        restaurant_id: restaurant.id,
        order_id: reviewOrder.id,
        customer_name: reviewerName.trim() || 'Client vérifié',
        rating,
        comment: reviewComment.trim() || undefined,
        is_verified: true,
      })

      if (!res.error) {
        const updated = [...reviewedOrders, reviewOrder.id]
        setReviewedOrders(updated)
        localStorage.setItem(REVIEWED_STORAGE_KEY, JSON.stringify(updated))
        soundNotifier.playActionSuccessSound()
        setReviewSuccess(true)
        setTimeout(() => {
          setReviewOrder(null)
          setReviewSuccess(false)
        }, 1600)
      } else {
        alert("Une erreur est survenue lors de l'envoi de votre avis.")
      }
    } catch (err) {
      console.error("Erreur soumission avis:", err)
      alert("Impossible d'enregistrer votre avis pour l'instant.")
    } finally {
      setSubmittingReview(false)
    }
  }

  // Étapes de la timeline
  const getTimelineSteps = (status: OrderStatus) => {
    const steps: { label: string; key: OrderStatus; icon: typeof Clock }[] = [
      { label: t.status.pending, key: 'pending', icon: Clock },
      { label: t.status.preparing, key: 'preparing', icon: ChefHat },
      { label: t.status.ready, key: 'ready', icon: Utensils },
      { label: t.status.served, key: 'served', icon: CheckCircle2 },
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

  const displayedOrders =
    mode === 'orders'
      ? orders.filter((o) => o.status !== 'reported')
      : orders

  return (
    <div className="p-4 max-w-lg mx-auto space-y-4 pb-20">
      {/* En-tête */}
      <div className="flex items-center justify-between border-b border-gray-100 dark:border-[#202020] pb-3">
        <div>
          <h1 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
            {mode === 'orders' ? (
              <ShoppingBag className="h-4 w-4 text-brand-600" />
            ) : (
              <Clock className="h-4 w-4 text-brand-600" />
            )}
            <span>{mode === 'orders' ? 'Mes commandes' : 'Historique des paiements'}</span>
          </h1>
          <p className="text-xs text-gray-500">
            {mode === 'orders'
              ? 'Suivi en direct de vos commandes et préparation en cuisine'
              : 'Consultez tous vos paiements et commandes passées'}
          </p>
        </div>

        {restaurant && (
          <button
            onClick={() => loadOrders(restaurant.id, getClientSessionId())}
            className="rounded-lg p-1.5 text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-[#1c1c1c]"
            title={t.common.refresh}
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        )}
      </div>

      {cancelError && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          {cancelError}
        </div>
      )}

      {displayedOrders.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-200 p-8 text-center dark:border-[#333]">
          <ShoppingBag className="mx-auto h-8 w-8 text-gray-400" />
          <h3 className="mt-2 text-sm font-semibold text-gray-900 dark:text-white">
            {t.clientOrders.no_orders}
          </h3>
          <p className="mt-1 text-xs text-gray-500 max-w-xs mx-auto">
            {t.clientOrders.no_orders_desc}
          </p>
          <div className="mt-4">
            <Link
              to={`/client/${slug}`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700 transition-colors"
            >
              <UtensilsCrossed className="h-3.5 w-3.5" />
              <span>{t.clientOrders.order_now}</span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {displayedOrders.map((order) => {
            const { steps, currentLevel } = getTimelineSteps(order.status)
            const isCancelled = order.status === 'reported'
            const isCompleted = order.status === 'served' || order.status === 'validated'
            const hasReviewed = reviewedOrders.includes(order.id)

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

                {/* Statut du règlement & Référence */}
                <div className="flex items-center justify-between text-xs border-b border-gray-100 dark:border-[#222] pb-2">
                  <PaymentBadge
                    method={order.payment_method}
                    status={order.payment_status}
                    reference={order.payment_reference}
                  />
                  {order.payment_reference && (
                    <span className="text-[10px] font-mono text-gray-400">
                      Réf: {order.payment_reference}
                    </span>
                  )}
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

                {/* Lien Itinéraire si commande active */}
                {(order.status === 'pending' || order.status === 'preparing' || order.status === 'ready') &&
                  restaurant &&
                  (restaurant.district || (restaurant.latitude && restaurant.longitude)) && (
                    <div className="flex items-center justify-between bg-[#FAF6F1] dark:bg-[#141210] p-2 rounded-lg border border-[#EADBCE] dark:border-[#2C2622] text-xs">
                      <div className="flex items-center gap-1.5 truncate text-[11px] text-stone-600 dark:text-stone-300">
                        <MapPin className="h-3.5 w-3.5 text-brand-600 shrink-0" />
                        <span className="truncate">
                          {restaurant.district
                            ? `${restaurant.district}, ${restaurant.city || 'Lomé'}`
                            : restaurant.city || 'Lomé'}
                        </span>
                      </div>
                      <a
                        href={
                          restaurant.latitude && restaurant.longitude
                            ? `https://www.google.com/maps/dir/?api=1&destination=${restaurant.latitude},${restaurant.longitude}`
                            : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${restaurant.name} ${restaurant.district || ''} ${restaurant.city || 'Lomé'} Togo`)}`
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-brand-600 dark:text-brand-400 hover:underline shrink-0"
                      >
                        <Navigation className="h-3 w-3" />
                        <span>Itinéraire</span>
                      </a>
                    </div>
                  )}

                {/* BANDEAU AVIS CLIENT VÉRIFIÉ (Pour les commandes servies ou validées) */}
                {isCompleted && (
                  <div>
                    {hasReviewed ? (
                      <div className="flex items-center gap-2 p-2.5 rounded-lg bg-amber-50/70 border border-amber-200/60 dark:bg-amber-950/20 dark:border-amber-900/40 text-xs text-amber-800 dark:text-amber-300">
                        <Star className="h-4 w-4 fill-amber-400 text-amber-400 shrink-0" />
                        <span className="font-medium">
                          {t.clientOrders.review_sent}
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-gradient-to-r from-brand-50 to-[#FFE6C7]/50 dark:from-brand-950/30 dark:to-[#8A6F5A]/20 border border-brand-200/70 dark:border-brand-900/50">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                            <MessageSquareHeart className="h-4 w-4 text-brand-600 dark:text-brand-400 shrink-0" />
                            <span>{t.clientOrders.rate_meal_prompt}</span>
                          </p>
                          <p className="text-[11px] text-gray-600 dark:text-gray-300 truncate">
                            {t.clientOrders.rate_meal_sub}
                          </p>
                        </div>
                        <button
                          onClick={() => openReviewModal(order)}
                          className="px-3 py-1.5 bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold rounded-lg shadow-xs flex items-center gap-1.5 shrink-0 transition-colors"
                        >
                          <Star className="h-3.5 w-3.5 fill-white" />
                          <span>{t.clientOrders.rate_btn}</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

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

                {/* BOUTON ANNULER LA COMMANDE (Silencieusement masqué après 5 min ou prise en charge) */}
                {order.status === 'pending' &&
                  nowMs - new Date(order.created_at).getTime() < CANCEL_WINDOW_MS && (
                    <div className="border-t border-gray-100 pt-2 dark:border-[#202020]">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleCancelOrder(order.id)}
                        loading={cancellingId === order.id}
                        className="w-full text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-semibold flex items-center justify-center gap-1.5"
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>{t.clientOrders.cancel_this_order}</span>
                      </Button>
                    </div>
                  )}
              </div>
            )
          })}
        </div>
      )}

      {/* MODALE DE NOTATION & AVIS CLIENT */}
      <Modal
        open={!!reviewOrder}
        onClose={() => setReviewOrder(null)}
        title={t.clientOrders.review_modal_title}
        maxWidth="max-w-md"
      >
        {reviewSuccess ? (
          <div className="text-center py-6 space-y-3">
            <div className="h-12 w-12 rounded-full bg-emerald-100 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
              <Check className="h-6 w-6 stroke-[2.5]" />
            </div>
            <h3 className="text-base font-bold text-gray-900 dark:text-white">{t.clientOrders.review_thanks}</h3>
            <p className="text-xs text-gray-500 max-w-xs mx-auto">
              {t.clientOrders.review_thanks_desc}
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmitReview} className="space-y-4">
            <p className="text-xs text-gray-500">
              {t.clientOrders.order_number} <strong className="font-mono text-gray-800 dark:text-gray-200">#{reviewOrder?.id.slice(0, 6).toUpperCase()}</strong> chez <strong className="text-gray-800 dark:text-gray-200">{restaurant?.name}</strong>.
            </p>

            {/* Étoiles interactives */}
            <div className="text-center py-2 space-y-1.5 bg-[#FAF6F1] dark:bg-[#1a1715] rounded-xl p-4 border border-[#EADBCE] dark:border-[#332b26]">
              <span className="text-xs font-medium text-gray-600 dark:text-gray-300">
                {t.clientOrders.review_question}
              </span>
              <div className="flex items-center justify-center gap-2 pt-1">
                {[1, 2, 3, 4, 5].map((starValue) => {
                  const isFilled = (hoverRating || rating) >= starValue
                  return (
                    <button
                      key={starValue}
                      type="button"
                      onMouseEnter={() => setHoverRating(starValue)}
                      onMouseLeave={() => setHoverRating(0)}
                      onClick={() => setRating(starValue)}
                      className="p-1 hover:scale-115 active:scale-95 transition-transform"
                      aria-label={`${starValue} étoiles sur 5`}
                    >
                      <Star
                        className={`h-8 w-8 transition-colors ${
                          isFilled
                            ? 'fill-amber-400 text-amber-400 drop-shadow-xs'
                            : 'text-gray-300 dark:text-gray-600'
                        }`}
                      />
                    </button>
                  )
                })}
              </div>
              <p className="text-xs font-semibold text-brand-600 dark:text-brand-400">
                {rating === 5 && t.clientOrders.review_rating_5}
                {rating === 4 && t.clientOrders.review_rating_4}
                {rating === 3 && t.clientOrders.review_rating_3}
                {rating === 2 && t.clientOrders.review_rating_2}
                {rating === 1 && t.clientOrders.review_rating_1}
              </p>
            </div>

            <Input
              label={t.clientOrders.review_name_label}
              value={reviewerName}
              onChange={(e) => setReviewerName(e.target.value)}
              placeholder="Ex: Koffi, Amina..."
            />

            <Textarea
              label={t.clientOrders.review_comment_label}
              rows={3}
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder={t.clientOrders.review_comment_placeholder}
            />

            <div className="flex justify-end gap-2 pt-2 border-t border-gray-100 dark:border-[#222]">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setReviewOrder(null)}
                disabled={submittingReview}
              >
                {t.common.cancel}
              </Button>
              <Button
                type="submit"
                loading={submittingReview}
                className="bg-brand-600 hover:bg-brand-700 text-white"
              >
                {t.clientOrders.review_submit}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}
