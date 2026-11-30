import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ShieldCheck, CheckCircle2, Zap, Loader2 } from 'lucide-react'
import { AdminPageHeader } from '@/components/layout/AdminLayout'
import { Button } from '@/components/ui/Button'
import {
  SubscriptionPlansGrid,
  type PaidSubscriptionPlan,
} from '@/components/subscription/SubscriptionPlansGrid'
import { PaymentModal } from '@/components/payment/PaymentModal'
import { useAuthStore } from '@/stores/authStore'
import { fetchRestaurantByOwner } from '@/services/api'
import { verifySasPaySubscriptionPayment } from '@/services/saspay'
import { formatDateTime, formatPrice } from '@/lib/utils'
import { soundNotifier } from '@/lib/audio'
import { SUBSCRIPTION_PLANS_CONFIG } from '@/types'

export function PricingPage() {
  const restaurant = useAuthStore((s) => s.restaurant)
  const setRestaurant = useAuthStore((s) => s.setRestaurant)
  const [searchParams, setSearchParams] = useSearchParams()

  const [selectedPlan, setSelectedPlan] = useState<PaidSubscriptionPlan>('quarterly')
  const [paymentModalOpen, setPaymentModalOpen] = useState(false)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [verifyingReturn, setVerifyingReturn] = useState(false)

  // Vérification automatique lors du retour depuis SasPay Checkout (?saspay_ref=...)
  useEffect(() => {
    const saspayRef = searchParams.get('saspay_ref')
    if (!saspayRef) return

    let active = true
    setVerifyingReturn(true)
    verifySasPaySubscriptionPayment({ idempotencyKey: saspayRef })
      .then((res) => {
        if (!active) return
        if (res.status === 'SUCCESS') {
          if (res.restaurant) setRestaurant(res.restaurant)
          soundNotifier.playActionSuccessSound()
          setSuccessMessage('Paiement SasPay vérifié et abonnement activé avec succès !')
        }
      })
      .catch(() => {
        // Ignorer silencieusement si la vérification manuelle reste possible
      })
      .finally(() => {
        if (!active) return
        setVerifyingReturn(false)
        searchParams.delete('saspay_ref')
        setSearchParams(searchParams, { replace: true })
      })

    return () => {
      active = false
    }
  }, [searchParams, setSearchParams, setRestaurant])

  const endsAt = restaurant?.subscription_ends_at
    ? new Date(restaurant.subscription_ends_at)
    : null
  const daysRemaining = endsAt
    ? Math.max(0, Math.ceil((endsAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
    : 0

  const currentPlanLabel =
    restaurant?.subscription_plan && SUBSCRIPTION_PLANS_CONFIG[restaurant.subscription_plan]
      ? SUBSCRIPTION_PLANS_CONFIG[restaurant.subscription_plan].name
      : 'Essai Découverte'

  const handleSubscribe = (plan: PaidSubscriptionPlan) => {
    setSelectedPlan(plan)
    setPaymentModalOpen(true)
  }

  const handlePaymentSuccess = async () => {
    if (!restaurant) return
    const updated = await fetchRestaurantByOwner(restaurant.owner_id)
    if (updated) {
      setRestaurant(updated)
    }
    soundNotifier.playActionSuccessSound()
    setPaymentModalOpen(false)
    setSuccessMessage(
      `Votre abonnement ${SUBSCRIPTION_PLANS_CONFIG[selectedPlan].name} a été activé avec succès !`
    )
  }

  return (
    <div className="min-h-screen bg-white dark:bg-[#12100E]">
      <AdminPageHeader
        title="Tarifs & Abonnement"
        subtitle="Choisissez la formule adaptée à l'activité de votre établissement"
      />

      <div className="p-4 lg:p-8 max-w-6xl space-y-6">
        {verifyingReturn && (
          <div className="flex items-center gap-2.5 rounded-xl border border-brand-200 bg-brand-50 p-4 text-sm font-semibold text-brand-800 dark:border-brand-900/50 dark:bg-brand-950/30 dark:text-brand-300">
            <Loader2 className="h-5 w-5 shrink-0 animate-spin text-brand-600" />
            <span>Vérification de votre paiement SasPay en cours...</span>
          </div>
        )}

        {successMessage && (
          <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
            <span>{successMessage}</span>
          </div>
        )}

        {/* Résumé de la formule actuelle */}
        <div className="rounded-2xl border border-gray-200 bg-gray-50/70 p-5 dark:border-[#2C2622] dark:bg-[#1A1715] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-600 dark:bg-brand-950/50 dark:text-brand-400">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                Formule actuelle
              </p>
              <p className="text-base font-bold text-gray-900 dark:text-white mt-0.5">
                {currentPlanLabel}
              </p>
              {endsAt && (
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  Échéance : {formatDateTime(endsAt.toISOString()).split(' ')[0]} ({daysRemaining} jour
                  {daysRemaining > 1 ? 's' : ''} restant{daysRemaining > 1 ? 's' : ''})
                </p>
              )}
            </div>
          </div>

          <Button
            onClick={() => setPaymentModalOpen(true)}
            className="bg-brand-600 hover:bg-brand-700 text-white font-bold flex items-center gap-2 shrink-0"
          >
            <Zap className="h-4 w-4" />
            <span>
              Activer {SUBSCRIPTION_PLANS_CONFIG[selectedPlan].name} (
              {formatPrice(SUBSCRIPTION_PLANS_CONFIG[selectedPlan].price)})
            </span>
          </Button>
        </div>

        {/* Grille des 3 tarifs payants (sans l'offre gratuite) */}
        <div className="pt-2">
          <SubscriptionPlansGrid
            selectedPlan={selectedPlan}
            onSelectPlan={setSelectedPlan}
            onSubscribe={handleSubscribe}
            actionLabel="Choisir cet abonnement"
          />
        </div>
      </div>

      <PaymentModal
        open={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        totalAmount={SUBSCRIPTION_PLANS_CONFIG[selectedPlan].price}
        restaurantName={`Abonnement Bon Appétit : ${SUBSCRIPTION_PLANS_CONFIG[selectedPlan].name}`}
        defaultPhone={restaurant?.payment_phone_primary || restaurant?.owner_phone || ''}
        defaultCustomerName={restaurant?.owner_name || restaurant?.name || ''}
        subscriptionContext={
          restaurant ? { restaurantId: restaurant.id, plan: selectedPlan } : undefined
        }
        onPaymentSuccess={() => {
          handlePaymentSuccess()
        }}
      />
    </div>
  )
}
