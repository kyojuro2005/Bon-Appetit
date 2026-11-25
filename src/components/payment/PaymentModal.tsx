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
  KeyRound,
} from 'lucide-react'
import type { PaymentMethod } from '@/types'

interface PaymentModalProps {
  open: boolean
  onClose: () => void
  totalAmount: number
  restaurantName: string
  defaultPhone?: string
  defaultCustomerName?: string
  onPaymentSuccess: (result: {
    method: PaymentMethod
    reference: string
    status: 'paid'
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
  onPaymentSuccess,
}: PaymentModalProps) {
  const [selectedMethod, setSelectedMethod] = useState<'tmoney' | 'flooz' | 'card'>('tmoney')
  const [step, setStep] = useState<Step>('select')
  const [phone, setPhone] = useState(defaultPhone || '')
  const [customerName, setCustomerName] = useState(defaultCustomerName || '')

  // Champs Carte
  const [cardNumber, setCardNumber] = useState('4242 •••• •••• 4242')
  const [cardExpiry, setCardExpiry] = useState('12/28')
  const [cardCvv, setCardCvv] = useState('888')

  // Code OTP
  const [otpCode, setOtpCode] = useState('1234')
  const [generatedRef, setGeneratedRef] = useState('')

  const handleStartPayment = () => {
    setStep('processing')
    setTimeout(() => {
      setStep('prompt')
    }, 1200)
  }

  const handleConfirmPrompt = () => {
    setStep('processing')
    const ref =
      selectedMethod === 'tmoney'
        ? `TMG-${Math.floor(100000 + Math.random() * 900000)}`
        : selectedMethod === 'flooz'
        ? `FLZ-${Math.floor(100000 + Math.random() * 900000)}`
        : `CB-${Math.floor(100000 + Math.random() * 900000)}`

    setGeneratedRef(ref)

    setTimeout(() => {
      soundNotifier.playActionSuccessSound()
      setStep('success')
      setTimeout(() => {
        onPaymentSuccess({
          method: selectedMethod,
          reference: ref,
          status: 'paid',
        })
        handleReset()
      }, 1500)
    }, 1200)
  }

  const handleReset = () => {
    setStep('select')
    setGeneratedRef('')
  }

  const handleModalClose = () => {
    if (step === 'processing') return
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
          <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
            Choisissez votre mode de règlement :
          </label>

          <div className="grid grid-cols-3 gap-2">
            {/* T-Money */}
            <button
              type="button"
              onClick={() => setSelectedMethod('tmoney')}
              className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 transition-all ${
                selectedMethod === 'tmoney'
                  ? 'border-brand-600 bg-brand-50/70 text-brand-700 dark:bg-brand-950/40 dark:text-brand-300 ring-2 ring-brand-600/30 font-bold'
                  : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50 dark:border-[#262626] dark:bg-[#181818] dark:text-gray-300'
              }`}
            >
              <Smartphone className="h-5 w-5 text-amber-500" />
              <span className="text-xs">T-Money</span>
              <span className="text-[9px] text-gray-400">Togocom</span>
            </button>

            {/* Moov Flooz */}
            <button
              type="button"
              onClick={() => setSelectedMethod('flooz')}
              className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 transition-all ${
                selectedMethod === 'flooz'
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
              onClick={() => setSelectedMethod('card')}
              className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 transition-all ${
                selectedMethod === 'card'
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

      {/* ÉTAPE 3 : PROMPT USSD / VALIDATION CLIENT */}
      {step === 'prompt' && (
        <div className="space-y-4 py-2">
          {selectedMethod === 'card' ? (
            <div className="space-y-3">
              <div className="rounded-xl border border-blue-200 bg-blue-50/70 dark:bg-blue-950/40 p-4 text-center space-y-2">
                <CreditCard className="h-8 w-8 text-blue-600 mx-auto" />
                <h4 className="text-sm font-bold text-blue-900 dark:text-blue-100">
                  Validation 3D Secure OTP
                </h4>
                <p className="text-xs text-blue-800 dark:text-blue-300">
                  Un code SMS a été envoyé pour sécuriser le paiement de{' '}
                  <strong>{formatPrice(totalAmount)}</strong>.
                </p>
                <div className="max-w-xs mx-auto pt-2">
                  <Input
                    label="Code de confirmation SMS"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder="1234"
                    className="text-center text-lg font-mono tracking-widest"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-brand-200 bg-brand-50/70 dark:bg-brand-950/40 p-4 text-center space-y-2.5">
              <Smartphone className="h-8 w-8 text-brand-600 mx-auto animate-bounce" />
              <h4 className="text-sm font-bold text-brand-900 dark:text-brand-100">
                Demande de paiement envoyée sur votre téléphone !
              </h4>
              <p className="text-xs text-stone-700 dark:text-stone-300">
                Un message push a été transmis à votre mobile ({phone || '+228 ...'}).
              </p>
              <div className="rounded-lg bg-white dark:bg-[#1a1715] p-3 text-xs font-mono text-gray-800 dark:text-gray-200 border border-brand-200 flex items-center justify-center gap-1.5">
                <KeyRound className="h-4 w-4 text-brand-600 shrink-0" />
                <span>
                  Veuillez composer votre code secret{' '}
                  <strong>{selectedMethod === 'tmoney' ? 'T-Money' : 'Flooz'}</strong> sur votre téléphone pour
                  valider le débit de <strong>{formatPrice(totalAmount)}</strong>.
                </span>
              </div>
            </div>
          )}

          <div className="flex gap-2 pt-2 border-t border-gray-100 dark:border-[#222]">
            <Button variant="ghost" onClick={handleReset} className="flex-1">
              Changer de mode
            </Button>
            <Button
              onClick={handleConfirmPrompt}
              className="flex-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
            >
              <CheckCircle2 className="h-4 w-4 mr-1.5" />
              <span>J'ai validé mon code secret</span>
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
