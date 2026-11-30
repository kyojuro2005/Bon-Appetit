import { useState } from 'react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { formatPrice } from '@/lib/utils'
import { soundNotifier } from '@/lib/audio'
import {
  Smartphone,
  CreditCard,
  ShieldCheck,
  CheckCircle2,
  Lock,
  ArrowRight,
  Loader2,
  ExternalLink,
  AlertCircle,
  RefreshCw,
} from 'lucide-react'
import {
  createSasPaySubscriptionPayment,
  verifySasPaySubscriptionPayment,
  createSasPayOrderPayment,
  verifySasPayOrderPayment,
  type PaidPlan,
} from '@/services/saspay'
import type { PaymentMethod } from '@/types'

interface PaymentModalProps {
  open: boolean
  onClose: () => void
  totalAmount: number
  restaurantName: string
  defaultPhone?: string
  defaultCustomerName?: string
  subscriptionContext?: {
    restaurantId: string
    plan: PaidPlan
  }
  orderContext?: {
    restaurantId: string
    slug?: string
    clientSessionId: string
    customerName?: string
    arrivalTime: string
    notes?: string
    items: { menuItemId: string; quantity: number }[]
  }
  allowedMethods?: ('tmoney' | 'flooz' | 'card')[]
  onPaymentSuccess: (result: {
    method: PaymentMethod
    reference: string
    status: 'paid'
    orderId?: string
  }) => void
}

type Step = 'select' | 'processing' | 'prompt' | 'success'

export function PaymentModal({
  open,
  onClose,
  totalAmount,
  restaurantName,
  defaultPhone = '',
  defaultCustomerName = '',
  subscriptionContext,
  orderContext,
  allowedMethods,
  onPaymentSuccess,
}: PaymentModalProps) {
  const isMethodAllowed = (m: 'tmoney' | 'flooz' | 'card') =>
    !allowedMethods || allowedMethods.length === 0 || allowedMethods.includes(m)

  const [selectedMethod, setSelectedMethod] = useState<'tmoney' | 'flooz' | 'card'>(
    allowedMethods && allowedMethods.length > 0 ? allowedMethods[0] : 'tmoney'
  )
  const [step, setStep] = useState<Step>('select')
  const [phone, setPhone] = useState(defaultPhone || '')
  const [customerName, setCustomerName] = useState(defaultCustomerName || '')

  // Champs Carte
  const [cardNumber, setCardNumber] = useState('4242 •••• •••• 4242')
  const [cardExpiry, setCardExpiry] = useState('12/28')
  const [cardCvv, setCardCvv] = useState('888')

  // SasPay state
  const [generatedRef, setGeneratedRef] = useState('')
  const [saspayError, setSaspayError] = useState<string | null>(null)
  const [saspayCheckoutUrl, setSaspayCheckoutUrl] = useState<string | null>(null)
  const [saspayTxIds, setSaspayTxIds] = useState<{
    idempotencyKey?: string
    paymentId?: string | null
    sessionId?: string | null
  }>({})
  const [verifyingSasPay, setVerifyingSasPay] = useState(false)

  const handleStartPayment = async () => {
    setSaspayError(null)

    // Flux réel SasPay (Abonnement SaaS ou Commande Client)
    if (subscriptionContext || orderContext) {
      setStep('processing')
      try {
        const res = subscriptionContext
          ? await createSasPaySubscriptionPayment({
              restaurantId: subscriptionContext.restaurantId,
              plan: subscriptionContext.plan,
              flow: 'checkout',
              phone: phone.trim() || undefined,
              network:
                selectedMethod === 'tmoney'
                  ? 'tmoney_tg'
                  : selectedMethod === 'flooz'
                  ? 'flooz_tg'
                  : undefined,
            })
          : await createSasPayOrderPayment({
              restaurantId: orderContext!.restaurantId,
              slug: orderContext!.slug,
              clientSessionId: orderContext!.clientSessionId,
              customerName: customerName.trim() || orderContext!.customerName,
              customerPhone: phone.trim() || undefined,
              arrivalTime: orderContext!.arrivalTime,
              notes: orderContext!.notes,
              paymentMethod: selectedMethod,
              items: orderContext!.items,
            })

        setSaspayTxIds({
          idempotencyKey: res.idempotencyKey,
          paymentId: res.paymentId,
          sessionId: res.sessionId,
        })
        setSaspayCheckoutUrl(res.checkoutUrl)
        setGeneratedRef(res.paymentId || res.sessionId || res.idempotencyKey)
        setStep('prompt')

        if (res.checkoutUrl) {
          window.open(res.checkoutUrl, '_blank', 'noopener,noreferrer')
        }
      } catch (err: any) {
        setSaspayError(err?.message || "Erreur lors de l'initialisation du paiement SasPay.")
        setStep('select')
      }
      return
    }
  }

  const handleConfirmPrompt = async () => {
    if (subscriptionContext || orderContext) {
      setVerifyingSasPay(true)
      setSaspayError(null)
      try {
        const verifyRes = subscriptionContext
          ? await verifySasPaySubscriptionPayment(saspayTxIds)
          : await verifySasPayOrderPayment(saspayTxIds)

        if (verifyRes.status === 'SUCCESS') {
          soundNotifier.playActionSuccessSound()
          setStep('success')
          setTimeout(() => {
            onPaymentSuccess({
              method: selectedMethod,
              reference:
                ('reference' in verifyRes && verifyRes.reference) ||
                generatedRef ||
                saspayTxIds.idempotencyKey ||
                'SASPAY',
              status: 'paid',
              orderId: 'orderId' in verifyRes ? verifyRes.orderId : undefined,
            })
            handleReset()
          }, 1500)
        } else if (verifyRes.status === 'FAILED') {
          setSaspayError('Le paiement a échoué ou a été refusé. Veuillez réessayer.')
        } else {
          setSaspayError(
            'Paiement toujours en attente de confirmation. Validez sur la page SasPay puis cliquez sur Vérifier.'
          )
        }
      } catch (err: any) {
        setSaspayError(err?.message || 'Impossible de vérifier le statut du paiement.')
      } finally {
        setVerifyingSasPay(false)
      }
      return
    }
  }

  const handleReset = () => {
    setStep('select')
    setGeneratedRef('')
    setSaspayError(null)
    setSaspayCheckoutUrl(null)
    setSaspayTxIds({})
  }

  const handleModalClose = () => {
    if (step === 'processing' || verifyingSasPay) return
    handleReset()
    onClose()
  }

  return (
    <Modal open={open} onClose={handleModalClose} title="Paiement Sécurisé Immédiat" maxWidth="max-w-md">
      {/* Récapitulatif montant */}
      <div className="rounded-xl bg-gradient-to-r from-brand-600 to-[#FFB26B] p-4 text-white shadow-sm mb-4">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-[11px] font-medium opacity-90 uppercase tracking-wider block">
              {restaurantName}
            </span>
            <span className="text-2xl font-black">{formatPrice(totalAmount)}</span>
          </div>
          <div className="h-10 w-10 rounded-full bg-white/20 backdrop-blur-xs flex items-center justify-center">
            <Lock className="h-5 w-5 text-white" />
          </div>
        </div>
        <p className="text-[10px] opacity-80 mt-1 flex items-center gap-1">
          <ShieldCheck className="h-3 w-3" />
          Transactions cryptées & garanties
        </p>
      </div>

      {/* ÉTAPE 1 : CHOIX DU CANAL & SAISIE */}
      {step === 'select' && (
        <div className="space-y-4">
          {saspayError && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{saspayError}</span>
            </div>
          )}
          <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
            Choisissez votre mode de règlement :
          </label>

          <div className="grid grid-cols-3 gap-2">
            {/* Mixx by Yas / T-Money */}
            <button
              type="button"
              disabled={!isMethodAllowed('tmoney')}
              onClick={() => isMethodAllowed('tmoney') && setSelectedMethod('tmoney')}
              className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 transition-all ${
                !isMethodAllowed('tmoney')
                  ? 'border-gray-200 bg-gray-100 text-gray-400 opacity-50 grayscale cursor-not-allowed dark:border-[#222] dark:bg-[#1a1a1a]'
                  : selectedMethod === 'tmoney'
                  ? 'border-brand-600 bg-brand-50/70 text-brand-700 dark:bg-brand-950/40 dark:text-brand-300 ring-2 ring-brand-600/30 font-bold'
                  : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50 dark:border-[#262626] dark:bg-[#181818] dark:text-gray-300'
              }`}
            >
              <Smartphone className="h-5 w-5 text-amber-500" />
              <span className="text-xs">Mixx by Yas</span>
              <span className="text-[9px] text-gray-400">Togocom</span>
            </button>

            {/* Moov Flooz */}
            <button
              type="button"
              disabled={!isMethodAllowed('flooz')}
              onClick={() => isMethodAllowed('flooz') && setSelectedMethod('flooz')}
              className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 transition-all ${
                !isMethodAllowed('flooz')
                  ? 'border-gray-200 bg-gray-100 text-gray-400 opacity-50 grayscale cursor-not-allowed dark:border-[#222] dark:bg-[#1a1a1a]'
                  : selectedMethod === 'flooz'
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 ring-2 ring-emerald-600/30 font-bold'
                  : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50 dark:border-[#262626] dark:bg-[#181818] dark:text-gray-300'
              }`}
            >
              <Smartphone className="h-5 w-5 text-emerald-500" />
              <span className="text-xs">Moov Flooz</span>
              <span className="text-[9px] text-gray-400">Moov Africa</span>
            </button>

            {/* Carte Bancaire */}
            <button
              type="button"
              disabled={!isMethodAllowed('card')}
              onClick={() => isMethodAllowed('card') && setSelectedMethod('card')}
              className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 transition-all ${
                !isMethodAllowed('card')
                  ? 'border-gray-200 bg-gray-100 text-gray-400 opacity-50 grayscale cursor-not-allowed dark:border-[#222] dark:bg-[#1a1a1a]'
                  : selectedMethod === 'card'
                  ? 'border-blue-600 bg-blue-50 text-blue-800 dark:bg-blue-950/40 dark:text-blue-300 ring-2 ring-blue-600/30 font-bold'
                  : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50 dark:border-[#262626] dark:bg-[#181818] dark:text-gray-300'
              }`}
            >
              <CreditCard className="h-5 w-5 text-blue-500" />
              <span className="text-xs">Carte</span>
              <span className="text-[9px] text-gray-400">Visa/Mastercard</span>
            </button>
          </div>

          {/* Formulaire selon méthode */}
          {selectedMethod === 'tmoney' && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/60 dark:bg-amber-950/20 dark:border-amber-900/40 p-3 space-y-2">
              <p className="text-xs text-amber-900 dark:text-amber-200 font-medium">
                Paiement direct via compte T-Money Togocom (+228) :
              </p>
              <Input
                label="Numéro Togocom T-Money"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+228 90 12 34 56 ou 70 XX XX XX"
                required
              />
            </div>
          )}

          {selectedMethod === 'flooz' && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 dark:bg-emerald-950/20 dark:border-emerald-900/40 p-3 space-y-2">
              <p className="text-xs text-emerald-900 dark:text-emerald-200 font-medium">
                Paiement direct via compte Moov Money Flooz (+228) :
              </p>
              <Input
                label="Numéro Moov Flooz"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+228 99 12 34 56 ou 98 XX XX XX"
                required
              />
            </div>
          )}

          {selectedMethod === 'card' && (
            <div className="rounded-xl border border-blue-200 bg-blue-50/60 dark:bg-blue-950/20 dark:border-blue-900/40 p-3 space-y-2.5">
              <Input
                label="Nom du titulaire"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Ex: KOFFI MENSAH"
                required
              />
              <Input
                label="Numéro de carte"
                value={cardNumber}
                onChange={(e) => setCardNumber(e.target.value)}
                placeholder="4000 1234 5678 9010"
                required
              />
              <div className="grid grid-cols-2 gap-2">
                <Input
                  label="Expiration"
                  value={cardExpiry}
                  onChange={(e) => setCardExpiry(e.target.value)}
                  placeholder="MM/AA"
                  required
                />
                <Input
                  label="CVV"
                  value={cardCvv}
                  onChange={(e) => setCardCvv(e.target.value)}
                  placeholder="123"
                  required
                />
              </div>
            </div>
          )}

          <div className="flex gap-2 pt-2 border-t border-gray-100 dark:border-[#222]">
            <Button variant="ghost" onClick={handleModalClose} className="flex-1">
              Annuler
            </Button>
            <Button
              onClick={handleStartPayment}
              className="flex-2 bg-brand-600 hover:bg-brand-700 text-white font-bold"
            >
              <span>Payer {formatPrice(totalAmount)}</span>
              <ArrowRight className="h-4 w-4 ml-1.5" />
            </Button>
          </div>
        </div>
      )}

      {/* ÉTAPE 2 : CHARGEMENT / CONNEXION */}
      {step === 'processing' && (
        <div className="py-10 text-center space-y-3">
          <Loader2 className="h-10 w-10 text-brand-600 animate-spin mx-auto" />
          <h3 className="text-sm font-bold text-gray-900 dark:text-white">
            Traitement de la transaction...
          </h3>
          <p className="text-xs text-gray-500 max-w-xs mx-auto">
            Communication sécurisée avec la passerelle{' '}
            {selectedMethod === 'tmoney'
              ? 'Togocom T-Money'
              : selectedMethod === 'flooz'
              ? 'Moov Money Flooz'
              : 'bancaire 3D-Secure'}
            ...
          </p>
        </div>
      )}

      {/* ÉTAPE 3 : PROMPT USSD / VALIDATION CLIENT / SASPAY */}
      {step === 'prompt' && (
        <div className="space-y-4 py-2">
          {saspayError && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{saspayError}</span>
            </div>
          )}

          {subscriptionContext || orderContext ? (
            <div className="rounded-xl border border-brand-200 bg-brand-50/60 dark:bg-brand-950/30 p-5 text-center space-y-3">
              <ShieldCheck className="h-9 w-9 text-brand-600 mx-auto" />
              <h4 className="text-sm font-bold text-gray-900 dark:text-white">
                Finalisez votre paiement sécurisé sur SasPay
              </h4>
              <p className="text-xs text-gray-600 dark:text-gray-300 max-w-sm mx-auto">
                Montant à régler : <strong>{formatPrice(totalAmount)}</strong>. Une fois le paiement confirmé, cliquez sur le bouton ci-dessous.
              </p>

              {saspayCheckoutUrl && (
                <a
                  href={saspayCheckoutUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-brand-700 transition-colors"
                >
                  <span>Ouvrir la page de paiement SasPay</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          ) : null}

          <div className="flex gap-2 pt-2 border-t border-gray-100 dark:border-[#222]">
            <Button variant="ghost" onClick={handleReset} className="flex-1" disabled={verifyingSasPay}>
              Changer de mode
            </Button>
            <Button
              onClick={handleConfirmPrompt}
              loading={verifyingSasPay}
              className="flex-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
            >
              <RefreshCw className="h-4 w-4 mr-1.5" />
              <span>Vérifier mon paiement</span>
            </Button>
          </div>
        </div>
      )}

      {/* ÉTAPE 4 : SUCCÈS & CONFIRMATION */}
      {step === 'success' && (
        <div className="py-8 text-center space-y-3">
          <div className="h-14 w-14 rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400 flex items-center justify-center mx-auto shadow-sm">
            <CheckCircle2 className="h-8 w-8 stroke-[2.5]" />
          </div>
          <h3 className="text-base font-bold text-gray-900 dark:text-white">
            Paiement Validé avec Succès !
          </h3>
          <p className="text-xs text-gray-500">
            Référence transaction :{' '}
            <strong className="font-mono text-brand-600 dark:text-brand-400">{generatedRef}</strong>
          </p>
          <p className="text-[11px] text-gray-400">
            Votre commande est confirmée et immédiatement prise en charge par la cuisine.
          </p>
        </div>
      )}
    </Modal>
  )
}
