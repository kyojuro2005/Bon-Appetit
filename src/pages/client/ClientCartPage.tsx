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
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { useCartStore } from '@/stores/cartStore'
import { createOrder, fetchRestaurantBySlug } from '@/services/api'
import { formatPrice, getClientSessionId } from '@/lib/utils'
import { soundNotifier } from '@/lib/audio'
import type { Restaurant } from '@/types'

type OrderMode = 'on_site' | 'upcoming'

export function ClientCartPage() {
  const { slug } = useParams<{ slug: string }>()
  const navigate = useNavigate()
  const { items, updateQuantity, removeItem, clearCart, total } = useCartStore()

  const [restaurant, setRestaurant] = useState<Restaurant | null>(null)
  const [orderMode, setOrderMode] = useState<OrderMode>('on_site')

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
  const [orderSuccess, setOrderSuccess] = useState<string | null>(null)

  useEffect(() => {
    if (slug) {
      fetchRestaurantBySlug(slug).then(setRestaurant)
    }
  }, [slug])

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
      return new Date(customArrivalTime)
    }
    return new Date(now.getTime() + 30 * 60 * 1000)
  }

  // Soumission de la commande
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!slug || items.length === 0) return
    setError('')

    if (!restaurant) {
      setError('Restaurant introuvable.')
      return
    }

    // Validation du mode "Pas encore arrivé"
    if (orderMode === 'upcoming') {
      if (!upcomingCustomerName.trim()) {
        setError('Veuillez renseigner votre nom complet.')
        return
      }
      if (!upcomingPhone.trim() || upcomingPhone.trim().length < 8) {
        setError('Le numéro de téléphone est obligatoire pour les commandes à venir (format togolais +228).')
        return
      }
    }

    setLoading(true)

    try {
      const arrivalDate = computeArrivalTime()
      const clientSessionId = getClientSessionId()

      const customerLabel =
        orderMode === 'on_site'
          ? onSiteCustomerName.trim()
            ? `${onSiteCustomerName.trim()} (Table ${tableNumber})`
            : `Table ${tableNumber}`
          : `${upcomingCustomerName.trim()} (${upcomingPhone.trim()})`

      const { data: newOrder, error: orderError } = await createOrder({
        restaurantId: restaurant.id,
        clientSessionId,
        customerName: customerLabel,
        arrivalTime: arrivalDate.toISOString(),
        notes: notes.trim() || undefined,
        items: items.map((i) => ({
          menuItemId: i.menuItem.id,
          quantity: i.quantity,
          unitPrice: i.menuItem.price,
        })),
      })

      if (orderError || !newOrder) {
        throw new Error(orderError?.message || 'Erreur lors de la transmission de la commande.')
      }

      soundNotifier.playActionSuccessSound()
      clearCart()
      setOrderSuccess(newOrder.id)
    } catch (err: any) {
      setError(err.message || 'Impossible de finaliser la commande. Veuillez réessayer.')
    } finally {
      setLoading(false)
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
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400">
          <CheckCircle2 className="h-10 w-10" />
        </div>

        <div>
          <h2 className="text-lg font-bold text-gray-900 dark:text-white">Commande confirmée !</h2>
          <p className="mt-1 font-mono text-xs font-bold text-brand-600 dark:text-brand-400">
            #{orderSuccess.slice(0, 6).toUpperCase()}
          </p>
          <p className="mt-2 text-xs text-gray-500 max-w-xs mx-auto">
            Votre commande a été transmise en direct à la cuisine. Vous pouvez suivre son avancement en temps réel.
          </p>
        </div>

        <div className="flex flex-col gap-2 pt-4">
          <Button
            onClick={() => navigate(`/client/${slug}/orders`)}
            className="w-full bg-brand-600 hover:bg-brand-700 text-white"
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
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-gray-100 dark:bg-[#1c1c1c] text-gray-400">
          <UtensilsCrossed className="h-7 w-7" />
        </div>
        <h2 className="text-base font-bold text-gray-900 dark:text-white">Votre panier est vide</h2>
        <p className="text-xs text-gray-500">
          Découvrez nos spécialités et ajoutez vos plats préférés.
        </p>
        <div className="pt-2">
          <Button onClick={() => navigate(`/client/${slug}`)} className="bg-brand-600 hover:bg-brand-700 text-white text-xs">
            Consulter le menu
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="p-4 max-w-lg mx-auto space-y-4">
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
        <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
          Plats sélectionnés ({items.reduce((sum, i) => sum + i.quantity, 0)})
        </h2>

        <div className="rounded-xl border border-gray-200 bg-white dark:border-[#262626] dark:bg-[#141414] divide-y divide-gray-100 dark:divide-[#202020]">
          {items.map((item) => (
            <div key={item.menuItem.id} className="flex items-center justify-between p-3">
              <div className="flex-1 min-w-0 pr-2">
                <p className="text-xs font-semibold text-gray-900 dark:text-white truncate">
                  {item.menuItem.name}
                </p>
                <p className="text-[11px] font-bold text-brand-600 dark:text-brand-400">
                  {formatPrice(item.menuItem.price * item.quantity)}
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => updateQuantity(item.menuItem.id, item.quantity - 1)}
                  className="flex h-6 w-6 items-center justify-center rounded-md bg-gray-100 text-gray-700 dark:bg-[#202020] dark:text-gray-200 hover:bg-gray-200"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <span className="w-5 text-center text-xs font-bold">{item.quantity}</span>
                <button
                  onClick={() => updateQuantity(item.menuItem.id, item.quantity + 1)}
                  className="flex h-6 w-6 items-center justify-center rounded-md bg-gray-100 text-gray-700 dark:bg-[#202020] dark:text-gray-200 hover:bg-gray-200"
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
      <div className="flex items-center justify-between rounded-xl border border-gray-200 bg-white p-3.5 dark:border-[#262626] dark:bg-[#141414]">
        <span className="text-xs font-bold text-gray-900 dark:text-white">Total à régler</span>
        <span className="text-base font-extrabold text-brand-600 dark:text-brand-400">
          {formatPrice(total())}
        </span>
      </div>

      {/* Formulaire de Commande Binaire */}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-2">
            Votre situation actuelle *
          </label>

          <div className="grid grid-cols-2 gap-2.5">
            {/* Option 1 : Déjà sur place */}
            <button
              type="button"
              onClick={() => setOrderMode('on_site')}
              className={`flex flex-col items-center justify-center rounded-xl border p-3 text-center transition-all ${
                orderMode === 'on_site'
                  ? 'border-brand-600 bg-brand-50/70 dark:bg-brand-950/30 text-brand-700 dark:text-brand-300 ring-1 ring-brand-600'
                  : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50 dark:border-[#262626] dark:bg-[#141414] dark:text-gray-400'
              }`}
            >
              <span className="text-lg">🍽️</span>
              <span className="mt-1 text-xs font-bold">Déjà sur place</span>
              <span className="text-[10px] text-gray-500 mt-0.5">Service à table</span>
            </button>

            {/* Option 2 : Pas encore arrivé */}
            <button
              type="button"
              onClick={() => setOrderMode('upcoming')}
              className={`flex flex-col items-center justify-center rounded-xl border p-3 text-center transition-all ${
                orderMode === 'upcoming'
                  ? 'border-brand-600 bg-brand-50/70 dark:bg-brand-950/30 text-brand-700 dark:text-brand-300 ring-1 ring-brand-600'
                  : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50 dark:border-[#262626] dark:bg-[#141414] dark:text-gray-400'
              }`}
            >
              <span className="text-lg">🚗</span>
              <span className="mt-1 text-xs font-bold">Pas encore arrivé</span>
              <span className="text-[10px] text-gray-500 mt-0.5">Pré-commande</span>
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
                ].map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setUpcomingTimePreset(t.key as any)}
                    className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                      upcomingTimePreset === t.key
                        ? 'bg-brand-600 text-white'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-[#202020] dark:text-gray-300'
                    }`}
                  >
                    {t.label}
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
            <span>Annuler</span>
          </Button>

          <Button
            type="submit"
            loading={loading}
            className="flex-2 bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold py-2.5 shadow-sm"
          >
            {orderMode === 'on_site' ? 'Commander maintenant' : 'Réserver ma commande'}
          </Button>
        </div>
      </form>
    </div>
  )
}
