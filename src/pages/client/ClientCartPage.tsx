import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import {
  Minus,
  Plus,
  Trash2,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  X,
  UtensilsCrossed,
  Clock,
  Smartphone,
  CreditCard,
  Lock,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { useCartStore } from '@/stores/cartStore'
import { useTranslation } from '@/i18n/translations'
import { createOrder, fetchRestaurantBySlug } from '@/services/api'
import { verifySasPayOrderPayment } from '@/services/saspay'
import {
  formatPrice,
  getClientSessionId,
  getItemEffectivePrice,
  getRestaurantPaymentChannels,
} from '@/lib/utils'
import { soundNotifier } from '@/lib/audio'
import { PaymentModal } from '@/components/payment/PaymentModal'
import { PaymentBadge } from '@/components/orders/PaymentBadge'
import type { Restaurant, PaymentMethod, PaymentStatus } from '@/types'

type OrderMode = 'on_site' | 'upcoming'

export function ClientCartPage() {
  const { slug } = useParams<{ slug: string }>()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const { items, updateQuantity, removeItem, clearCart, total } = useCartStore()

  const [restaurant, setRestaurant] = useState<Restaurant | null>(null)
  const [orderMode, setOrderMode] = useState<OrderMode>('on_site')

  // Vérification automatique lors du retour depuis SasPay Checkout (?saspay_order_ref=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const ref = params.get('saspay_order_ref')
    if (!ref) return

    setLoading(true)
    verifySasPayOrderPayment({ idempotencyKey: ref })
      .then((res) => {
        if (res.status === 'SUCCESS' && res.orderId) {
          clearCart()
          soundNotifier.playActionSuccessSound()
          setOrderSuccess({
            id: res.orderId,
            method: 'tmoney',
            status: 'paid',
            reference: res.reference || ref,
          })
        } else if (res.status === 'FAILED') {
          setError('Le paiement a échoué ou a été annulé. Aucune commande n’a été validée.')
        }
      })
      .catch(() => {
        setError('Impossible de confirmer le paiement pour le moment.')
      })
      .finally(() => {
        setLoading(false)
        window.history.replaceState({}, '', window.location.pathname)
      })
  }, [clearCart])

  // Moyen de paiement
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash')
  const [paymentModalOpen, setPaymentModalOpen] = useState(false)

  // Formulaire "Déjà sur place"
  const [tableNumber, setTableNumber] = useState('1')
  const [onSiteCustomerName, setOnSiteCustomerName] = useState('')

  // Formulaire "Pas encore arrivé"
  const [upcomingCustomerName, setUpcomingCustomerName] = useState('')
  const [upcomingPhone, setUpcomingPhone] = useState('')
  const [upcomingTimePreset, setUpcomingTimePreset] = useState<'15' | '30' | '60' | 'custom'>('30')
  const [customArrivalTime, setCustomArrivalTime] = useState('')

  // Note pour la cuisine
  const [notes, setNotes] = useState('')

  // États de soumission
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [orderSuccess, setOrderSuccess] = useState<{
    id: string
    method: PaymentMethod
    status: PaymentStatus
    reference?: string
  } | null>(null)

  const channels = getRestaurantPaymentChannels(restaurant)
  const hasAnyConfigured = Boolean(channels.tmoney || channels.flooz || channels.card)
  const allowTmoney = hasAnyConfigured ? Boolean(channels.tmoney) : true
  const allowFlooz = hasAnyConfigured ? Boolean(channels.flooz) : true
  const allowCard = hasAnyConfigured ? Boolean(channels.card) : true

  const allowedOnlineMethods: ('tmoney' | 'flooz' | 'card')[] = [
    ...(allowTmoney ? (['tmoney'] as const) : []),
    ...(allowFlooz ? (['flooz'] as const) : []),
    ...(allowCard ? (['card'] as const) : []),
  ]

  useEffect(() => {
    if (slug) {
      fetchRestaurantBySlug(slug).then((resto) => {
        setRestaurant(resto)
        if (resto) {
          const ch = getRestaurantPaymentChannels(resto)
          const firstOnline: PaymentMethod = ch.tmoney ? 'tmoney' : ch.flooz ? 'flooz' : ch.card ? 'card' : 'tmoney'
          if (orderMode === 'upcoming') {
            setPaymentMethod(firstOnline)
          }
        }
      })
    }
  }, [slug])

  // Si on passe en mode "Sur place" => espèces automatique, si "Précommande" => paiement en ligne obligatoire
  const handleSelectOrderMode = (mode: OrderMode) => {
    setOrderMode(mode)
    if (mode === 'on_site') {
      setPaymentMethod('cash')
    } else if (mode === 'upcoming' && paymentMethod === 'cash') {
      setPaymentMethod(allowedOnlineMethods[0] || 'tmoney')
    }
  }

  // Calcul de la date d'arrivée
  const computeArrivalTime = (): Date => {
    const now = new Date()
    if (orderMode === 'on_site') {
      return now
    }
    if (upcomingTimePreset === '15') {
      return new Date(now.getTime() + 15 * 60 * 1000)
    }
    if (upcomingTimePreset === '30') {
      return new Date(now.getTime() + 30 * 60 * 1000)
    }
    if (upcomingTimePreset === '60') {
      return new Date(now.getTime() + 60 * 60 * 1000)
    }
    if (customArrivalTime) {
      if (/^\d{2}:\d{2}$/.test(customArrivalTime.trim())) {
        const [hours, minutes] = customArrivalTime.trim().split(':').map(Number)
        const target = new Date(now)
        target.setHours(hours, minutes, 0, 0)
        return target
      }
      const parsed = new Date(customArrivalTime)
      if (!isNaN(parsed.getTime())) {
        return parsed
      }
    }
    return new Date(now.getTime() + 30 * 60 * 1000)
  }

  // Validation avant envoi
  const validateForm = (): boolean => {
    if (!slug || items.length === 0) return false
    setError('')

    if (!restaurant) {
      setError('Restaurant introuvable.')
      return false
    }

    if (orderMode === 'upcoming') {
      if (!upcomingCustomerName.trim()) {
        setError('Veuillez renseigner votre nom complet.')
        return false
      }
      if (!upcomingPhone.trim() || upcomingPhone.trim().length < 8) {
        setError('Le numéro de téléphone est obligatoire pour les commandes à venir (format togolais +228).')
        return false
      }
    }

    return true
  }

  // Soumission réelle dans Supabase
  const submitOrderInternal = async (
    method: PaymentMethod,
    status: PaymentStatus,
    reference?: string
  ) => {
    if (!restaurant) return
    setLoading(true)
    setError('')

    try {
      const arrivalDate = computeArrivalTime()
      const clientSessionId = getClientSessionId()

      const customerLabel =
        orderMode === 'on_site'
          ? onSiteCustomerName.trim()
            ? `${onSiteCustomerName.trim()} (Sur place - Table ${tableNumber})`
            : `Sur place - Table ${tableNumber}`
          : `${upcomingCustomerName.trim()} (${upcomingPhone.trim()})`

      const { data: newOrder, error: orderError } = await createOrder({
        restaurantId: restaurant.id,
        clientSessionId,
        customerName: customerLabel,
        arrivalTime: arrivalDate.toISOString(),
        notes: notes.trim() || undefined,
        paymentMethod: method,
        paymentStatus: status,
        paymentReference: reference,
        items: items.map((i) => ({
          menuItemId: i.menuItem.id,
          quantity: i.quantity,
          unitPrice: getItemEffectivePrice(i.menuItem),
        })),
      })

      if (orderError || !newOrder) {
        throw new Error(orderError?.message || 'Erreur lors de la transmission de la commande.')
      }

      soundNotifier.playActionSuccessSound()
      clearCart()
      setOrderSuccess({
        id: newOrder.id,
        method,
        status,
        reference,
      })
    } catch (err: any) {
      setError(err.message || 'Impossible de finaliser la commande. Veuillez réessayer.')
    } finally {
      setLoading(false)
    }
  }

  // Clic sur "Confirmer la commande"
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validateForm()) return

    if (orderMode === 'on_site') {
      // Sur place : envoi direct en cuisine (règlement en espèces sur place)
      await submitOrderInternal('cash', 'pending')
    } else {
      // Précommande : paiement en ligne SasPay obligatoire avant création de la commande
      setPaymentModalOpen(true)
    }
  }

  // Bouton Annuler la commande en cours
  const handleCancelOrder = () => {
    if (confirm('Voulez-vous annuler et vider votre commande en cours ?')) {
      clearCart()
      navigate(`/client/${slug}`)
    }
  }

  // Écran de succès post-commande
  if (orderSuccess) {
    return (
      <div className="p-4 max-w-md mx-auto py-8 text-center space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-sm">
          <CheckCircle2 className="h-7 w-7 stroke-[2]" />
        </div>

        <div>
          <h2 className="text-lg font-bold text-gray-900 dark:text-white">Commande confirmée !</h2>
          <p className="mt-1 font-mono text-xs font-bold text-brand-600 dark:text-brand-400">
            #{orderSuccess.id.slice(0, 6).toUpperCase()}
          </p>

          <div className="mt-3 flex justify-center">
            <PaymentBadge
              method={orderSuccess.method}
              status={orderSuccess.status}
              reference={orderSuccess.reference}
            />
          </div>

          <p className="mt-3 text-xs text-gray-500 max-w-xs mx-auto">
            Votre commande a été transmise en direct à la cuisine. Vous pouvez suivre son avancement en temps réel.
          </p>
        </div>

        <div className="flex flex-col gap-2 pt-4">
          <Button
            onClick={() => navigate(`/client/${slug}/orders`)}
            className="w-full bg-brand-600 hover:bg-brand-700 text-white font-bold"
          >
            Suivre ma commande en direct
          </Button>

          <Button
            variant="secondary"
            onClick={() => {
              setOrderSuccess(null)
              navigate(`/client/${slug}`)
            }}
          >
            Retourner au menu
          </Button>
        </div>
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div className="p-8 text-center max-w-sm mx-auto py-12 space-y-3">
        <UtensilsCrossed className="mx-auto h-10 w-10 text-gray-300 dark:text-gray-600 stroke-[1.5]" />
        <h2 className="text-base font-bold text-gray-900 dark:text-white">{t.clientCart.empty_cart}</h2>
        <p className="text-xs text-gray-500">
          {t.clientCart.empty_cart_desc}
        </p>
        <div className="pt-2">
          <Button onClick={() => navigate(`/client/${slug}`)} className="bg-brand-600 hover:bg-brand-700 text-white text-xs">
            {t.clientCart.browse_menu}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="p-4 max-w-lg mx-auto space-y-4 pb-20">
      {/* En-tête avec bouton retour */}
      <div className="flex items-center gap-2 border-b border-gray-100 dark:border-[#202020] pb-3">
        <Link
          to={`/client/${slug}`}
          className="rounded-lg p-1.5 text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-[#1c1c1c]"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-sm font-bold text-gray-900 dark:text-white">Finaliser la commande</h1>
          <p className="text-[11px] text-gray-500">{restaurant?.name}</p>
        </div>
      </div>

      {/* Liste des Plats Choisis */}
      <div className="space-y-2">
        <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
          Plats sélectionnés ({items.reduce((sum, i) => sum + i.quantity, 0)})
        </h2>

        <div className="rounded-xl border border-[#EADBCE] bg-white dark:border-[#2C2622] dark:bg-[#1A1715] divide-y divide-[#EADBCE]/60 dark:divide-[#2C2622]">
          {items.map((item) => (
            <div key={item.menuItem.id} className="flex items-center justify-between p-3">
              <div className="flex-1 min-w-0 pr-2">
                <p className="text-xs font-semibold text-stone-900 dark:text-white truncate">
                  {item.menuItem.name}
                </p>
                <p className="text-[11px] font-bold text-brand-600 dark:text-brand-400">
                  {formatPrice(getItemEffectivePrice(item.menuItem) * item.quantity)}
                  {item.menuItem.is_promo && item.menuItem.promo_price && item.menuItem.promo_price < item.menuItem.price && (
                    <span className="ml-1.5 text-[10px] text-stone-400 line-through">
                      {formatPrice(item.menuItem.price * item.quantity)}
                    </span>
                  )}
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => updateQuantity(item.menuItem.id, item.quantity - 1)}
                  className="flex h-6 w-6 items-center justify-center rounded-md bg-stone-100 text-stone-700 dark:bg-[#201C18] dark:text-stone-200 hover:bg-stone-200"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <span className="w-5 text-center text-xs font-bold">{item.quantity}</span>
                <button
                  onClick={() => updateQuantity(item.menuItem.id, item.quantity + 1)}
                  className="flex h-6 w-6 items-center justify-center rounded-md bg-stone-100 text-stone-700 dark:bg-[#201C18] dark:text-stone-200 hover:bg-stone-200"
                >
                  <Plus className="h-3 w-3" />
                </button>
                <button
                  onClick={() => removeItem(item.menuItem.id)}
                  className="ml-1 p-1 text-red-500 hover:text-red-700"
                  title="Retirer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Récapitulatif Total */}
      <div className="flex items-center justify-between rounded-xl border border-[#EADBCE] bg-white p-3.5 dark:border-[#2C2622] dark:bg-[#1A1715]">
        <span className="text-xs font-bold text-stone-900 dark:text-white">{t.clientCart.total_to_pay}</span>
        <span className="text-base font-extrabold text-brand-600 dark:text-brand-400">
          {formatPrice(total())}
        </span>
      </div>

      {/* Formulaire de Commande Binaire */}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-2">
            {t.clientCart.order_type}
          </label>

          <div className="grid grid-cols-2 gap-2.5">
            {/* Option 1 : Déjà sur place */}
            <button
              type="button"
              onClick={() => handleSelectOrderMode('on_site')}
              className={`flex flex-col items-center justify-center rounded-xl border p-3 text-center transition-all ${
                orderMode === 'on_site'
                  ? 'border-brand-600 bg-brand-50/70 dark:bg-brand-950/30 text-brand-700 dark:text-brand-300 ring-1 ring-brand-600'
                  : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50 dark:border-[#262626] dark:bg-[#141414] dark:text-gray-400'
              }`}
            >
              <UtensilsCrossed className="h-5 w-5 text-brand-600 mb-1" />
              <span className="mt-1 text-xs font-bold">{t.clientCart.dine_in}</span>
              <span className="text-[10px] text-gray-500 mt-0.5">{t.clientCart.dine_in_desc}</span>
            </button>

            {/* Option 2 : Pas encore arrivé */}
            <button
              type="button"
              onClick={() => handleSelectOrderMode('upcoming')}
              className={`flex flex-col items-center justify-center rounded-xl border p-3 text-center transition-all ${
                orderMode === 'upcoming'
                  ? 'border-brand-600 bg-brand-50/70 dark:bg-brand-950/30 text-brand-700 dark:text-brand-300 ring-1 ring-brand-600'
                  : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50 dark:border-[#262626] dark:bg-[#141414] dark:text-gray-400'
              }`}
            >
              <Clock className="h-5 w-5 text-brand-600 mb-1" />
              <span className="mt-1 text-xs font-bold">{t.clientCart.preorder}</span>
              <span className="text-[10px] text-gray-500 mt-0.5">{t.clientCart.preorder_desc}</span>
            </button>
          </div>
        </div>

        {/* Champs spécifiques : "Déjà sur place" */}
        {orderMode === 'on_site' && (
          <div className="rounded-xl border border-gray-200 bg-white p-3.5 dark:border-[#262626] dark:bg-[#141414] space-y-3">
            <div>
              <label className="block text-xs font-semibold uppercase text-gray-700 dark:text-gray-300 mb-1.5">
                Numéro de votre table *
              </label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setTableNumber(num)}
                    className={`h-7 w-7 rounded-lg text-xs font-bold transition-colors ${
                      tableNumber === num
                        ? 'bg-brand-600 text-white'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-[#202020] dark:text-gray-300'
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>
              <Input
                label="Ou saisissez un autre numéro"
                value={tableNumber}
                onChange={(e) => setTableNumber(e.target.value)}
                placeholder="Ex: Table 14 / Terrasse 2"
                required
              />
            </div>

            <Input
              label="Votre nom (optionnel)"
              value={onSiteCustomerName}
              onChange={(e) => setOnSiteCustomerName(e.target.value)}
              placeholder="Ex: Koffi"
            />
          </div>
        )}

        {/* Champs spécifiques : "Pas encore arrivé" */}
        {orderMode === 'upcoming' && (
          <div className="rounded-xl border border-gray-200 bg-white p-3.5 dark:border-[#262626] dark:bg-[#141414] space-y-3">
            <Input
              label="Votre nom complet *"
              value={upcomingCustomerName}
              onChange={(e) => setUpcomingCustomerName(e.target.value)}
              placeholder="Ex: Koffi Mensah"
              required
            />

            <div>
              <Input
                label="Téléphone (Togo +228) *"
                type="tel"
                value={upcomingPhone}
                onChange={(e) => setUpcomingPhone(e.target.value)}
                placeholder="+228 90 12 34 56"
                required
              />
              <p className="mt-1 text-[10px] text-gray-400">
                Obligatoire pour que le restaurant prépare vos plats à temps.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-gray-700 dark:text-gray-300 mb-1.5">
                Heure d'arrivée prévue *
              </label>
              <div className="grid grid-cols-3 gap-1.5 mb-2">
                {[
                  { key: '15', label: 'Dans 15 min' },
                  { key: '30', label: 'Dans 30 min' },
                  { key: '60', label: 'Dans 1 heure' },
                ].map((tPreset) => (
                  <button
                    key={tPreset.key}
                    type="button"
                    onClick={() => setUpcomingTimePreset(tPreset.key as any)}
                    className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                      upcomingTimePreset === tPreset.key
                        ? 'bg-brand-600 text-white'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-[#202020] dark:text-gray-300'
                    }`}
                  >
                    {tPreset.label}
                  </button>
                ))}
              </div>

              <Input
                label="Ou heure précise"
                type="time"
                value={customArrivalTime}
                onChange={(e) => {
                  setCustomArrivalTime(e.target.value)
                  setUpcomingTimePreset('custom')
                }}
              />
            </div>
          </div>
        )}

        {/* SECTION MOYEN DE PAIEMENT (UNIQUEMENT POUR PRÉCOMMANDE) */}
        {orderMode === 'upcoming' && (
        <div className="space-y-2">
          <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300">
            Moyen de paiement souhaité *
          </label>

          <div className="rounded-lg bg-brand-50/80 border border-brand-200/80 p-2.5 text-[11px] text-brand-900 dark:bg-brand-950/20 dark:border-brand-900/40 dark:text-brand-300 flex items-start gap-2">
            <Lock className="h-3.5 w-3.5 shrink-0 mt-0.5 text-brand-600" />
            <span>
              Pour garantir la réservation et la cuisson de vos plats avant votre arrivée, le paiement immédiat en ligne (Mixx by Yas, Flooz ou Carte) est requis.
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {/* Option T-Money / Mixx by Yas */}
            <button
              type="button"
              disabled={!allowTmoney}
              onClick={() => allowTmoney && setPaymentMethod('tmoney')}
              className={`p-3 rounded-xl border flex flex-col items-start gap-1 text-left transition-all ${
                !allowTmoney
                  ? 'border-gray-200 bg-gray-100 text-gray-400 opacity-50 grayscale cursor-not-allowed dark:border-[#222] dark:bg-[#1a1a1a]'
                  : paymentMethod === 'tmoney'
                  ? 'border-brand-600 bg-brand-50/70 text-brand-900 ring-1 ring-brand-600 dark:bg-brand-950/30 dark:text-brand-300'
                  : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50 dark:border-[#262626] dark:bg-[#141414] dark:text-gray-300'
              }`}
            >
              <div className="flex items-center justify-between w-full">
                <Smartphone className="h-4 w-4 text-amber-500" />
                <span className="text-[10px] font-bold text-amber-600 bg-amber-50 px-1 rounded dark:bg-amber-950/50">Togocom</span>
              </div>
              <span className="text-xs font-bold">Mixx by Yas</span>
              <span className="text-[10px] text-gray-400">
                {allowTmoney ? 'Paiement mobile direct' : 'Non activé par le restaurant'}
              </span>
            </button>

            {/* Option Moov Flooz */}
            <button
              type="button"
              disabled={!allowFlooz}
              onClick={() => allowFlooz && setPaymentMethod('flooz')}
              className={`p-3 rounded-xl border flex flex-col items-start gap-1 text-left transition-all ${
                !allowFlooz
                  ? 'border-gray-200 bg-gray-100 text-gray-400 opacity-50 grayscale cursor-not-allowed dark:border-[#222] dark:bg-[#1a1a1a]'
                  : paymentMethod === 'flooz'
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-900 ring-1 ring-emerald-600 dark:bg-emerald-950/30 dark:text-emerald-300'
                  : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50 dark:border-[#262626] dark:bg-[#141414] dark:text-gray-300'
              }`}
            >
              <div className="flex items-center justify-between w-full">
                <Smartphone className="h-4 w-4 text-emerald-600" />
                <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1 rounded dark:bg-emerald-950/50">Moov</span>
              </div>
              <span className="text-xs font-bold">Moov Flooz</span>
              <span className="text-[10px] text-gray-400">
                {allowFlooz ? 'Paiement mobile direct' : 'Non activé par le restaurant'}
              </span>
            </button>

            {/* Option Carte Bancaire */}
            <button
              type="button"
              disabled={!allowCard}
              onClick={() => allowCard && setPaymentMethod('card')}
              className={`p-3 rounded-xl border flex flex-col items-start gap-1 text-left transition-all ${
                !allowCard
                  ? 'border-gray-200 bg-gray-100 text-gray-400 opacity-50 grayscale cursor-not-allowed dark:border-[#222] dark:bg-[#1a1a1a]'
                  : paymentMethod === 'card'
                  ? 'border-blue-600 bg-blue-50 text-blue-900 ring-1 ring-blue-600 dark:bg-blue-950/30 dark:text-blue-300'
                  : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50 dark:border-[#262626] dark:bg-[#141414] dark:text-gray-300'
              }`}
            >
              <div className="flex items-center justify-between w-full">
                <CreditCard className="h-4 w-4 text-blue-600" />
                <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-1 rounded dark:bg-blue-950/50">CB / Visa</span>
              </div>
              <span className="text-xs font-bold">Carte Bancaire</span>
              <span className="text-[10px] text-gray-400">
                {allowCard ? 'Visa / Mastercard' : 'Non activé par le restaurant'}
              </span>
            </button>
          </div>
        </div>
        )}

        {/* Note spéciale */}
        <Textarea
          label="Note pour la cuisine (optionnel)"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Ex: Sans piment, sauce à part..."
          rows={2}
        />

        {error && (
          <div className="flex items-center gap-2 rounded-lg bg-red-50 p-2.5 text-xs text-red-700 dark:bg-red-950/30 dark:text-red-400">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* BOUTONS CÔTE À CÔTE : COMMANDER / RÉSERVER + ANNULER */}
        <div className="flex items-center gap-2 pt-2">
          <Button
            type="button"
            variant="secondary"
            onClick={handleCancelOrder}
            className="flex-1 border-gray-300 text-gray-700 hover:bg-gray-100 dark:border-[#333] dark:text-gray-300 dark:hover:bg-[#202020] text-xs font-bold"
          >
            <X className="h-3.5 w-3.5" />
            <span>{t.common.cancel}</span>
          </Button>

          <Button
            type="submit"
            loading={loading}
            className="flex-2 bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold py-2.5 shadow-sm"
          >
            {orderMode === 'on_site'
              ? 'Envoyer ma commande (Sur place)'
              : `Payer maintenant (${formatPrice(total())})`}
          </Button>
        </div>
      </form>

      {/* MODALE DE PAIEMENT SASPAY (ENCAISSEMENT + DÉCAISSEMENT AUTO) */}
      <PaymentModal
        open={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        totalAmount={total()}
        restaurantName={restaurant?.name || 'Restaurant'}
        defaultPhone={upcomingPhone}
        defaultCustomerName={onSiteCustomerName || upcomingCustomerName}
        allowedMethods={allowedOnlineMethods}
        orderContext={
          restaurant
            ? {
                restaurantId: restaurant.id,
                slug,
                clientSessionId: getClientSessionId(),
                customerName:
                  orderMode === 'on_site'
                    ? onSiteCustomerName.trim()
                      ? `${onSiteCustomerName.trim()} (Table ${tableNumber})`
                      : `Table ${tableNumber}`
                    : `${upcomingCustomerName.trim()} (${upcomingPhone.trim()})`,
                arrivalTime: computeArrivalTime().toISOString(),
                notes: notes.trim() || undefined,
                items: items.map((i) => ({
                  menuItemId: i.menuItem.id,
                  quantity: i.quantity,
                })),
              }
            : undefined
        }
        onPaymentSuccess={({ method, reference, status, orderId }) => {
          setPaymentModalOpen(false)
          if (!orderId) {
            setError("Paiement non confirmé par le serveur. Aucune commande n'a été enregistrée.")
            return
          }
          clearCart()
          soundNotifier.playActionSuccessSound()
          setOrderSuccess({ id: orderId, method, status, reference })
        }}
      />
    </div>
  )
}
