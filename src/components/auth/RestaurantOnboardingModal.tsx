import { useState, useEffect } from 'react'
import {
  ArrowRight,
  ArrowLeft,
  Plus,
  Trash2,
  MapPin,
  AlertCircle,
  Smartphone,
  CreditCard,
  ShieldCheck,
  Calendar,
  Layers,
  Building2,
  Check,
  Mail,
} from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { PaymentModal } from '@/components/payment/PaymentModal'
import { formatPrice, maskCardNumber } from '@/lib/utils'
import { soundNotifier } from '@/lib/audio'
import {
  signUpStep1,
  createRestaurantAfterVerification,
  fetchRestaurantByOwner,
  signIn,
  resendConfirmationEmail,
  type RestaurantOnboardingPayload,
} from '@/services/api'
import { supabase } from '@/lib/supabase'
import {
  SUBSCRIPTION_PLANS_CONFIG,
  type SubscriptionPlan,
  type Restaurant,
} from '@/types'

interface RestaurantOnboardingModalProps {
  open: boolean
  onClose: () => void
  onSuccess: (user: any, restaurant: Restaurant) => void
  initialStep?: 1 | 2
  verifiedUser?: any
  initialOwnerName?: string
  initialEmail?: string
}

export function RestaurantOnboardingModal({
  open,
  onClose,
  onSuccess,
  initialStep = 1,
  verifiedUser = null,
  initialOwnerName = '',
  initialEmail = '',
}: RestaurantOnboardingModalProps) {
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4>(initialStep)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [awaitingEmailConfirm, setAwaitingEmailConfirm] = useState(false)
  const [resendingEmail, setResendingEmail] = useState(false)
  const [resendSuccess, setResendSuccess] = useState(false)
  const [checkingConfirm, setCheckingConfirm] = useState(false)
  const [localVerifiedUser, setLocalVerifiedUser] = useState<any>(verifiedUser)

  // ÉTAPE 1 : Responsable
  const [ownerName, setOwnerName] = useState(initialOwnerName)
  const [email, setEmail] = useState(initialEmail)
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  useEffect(() => {
    if (open) {
      if (verifiedUser || initialStep === 2) {
        setCurrentStep(2)
        setAwaitingEmailConfirm(false)
        setLocalVerifiedUser(verifiedUser)
        if (initialOwnerName) setOwnerName(initialOwnerName)
        if (initialEmail) setEmail(initialEmail)
      }
    }
  }, [open, initialStep, verifiedUser, initialOwnerName, initialEmail])

  // ÉTAPE 2 : Établissement
  const [restaurantName, setRestaurantName] = useState('')
  const [slogan, setSlogan] = useState('')
  const [description, setDescription] = useState('')
  const [city, setCity] = useState('Lomé')
  const [district, setDistrict] = useState('')
  const [landmark, setLandmark] = useState('')
  const [latitude, setLatitude] = useState<number | undefined>()
  const [longitude, setLongitude] = useState<number | undefined>()
  const [gpsDetected, setGpsDetected] = useState(false)

  // ÉTAPE 3 : Réception des encaissements
  const [paymentOpPrimary, setPaymentOpPrimary] = useState<'mixx' | 'flooz' | 'card'>('mixx')
  const [paymentPhonePrimary, setPaymentPhonePrimary] = useState('')
  const [paymentCardNumber, setPaymentCardNumber] = useState('')
  const [paymentCardExpiry, setPaymentCardExpiry] = useState('')
  const [paymentCardHolder, setPaymentCardHolder] = useState('')
  const [paymentCardCvv, setPaymentCardCvv] = useState('')

  // Coordonnées additionnelles (2e, 3e, 4e moyens de réception)
  interface AdditionalPayment {
    id: string
    operator: 'mixx' | 'flooz' | 'card'
    phone: string
    cardHolder?: string
    cardNumber?: string
    cardExpiry?: string
    cardCvv?: string
  }
  const [additionalPayments, setAdditionalPayments] = useState<AdditionalPayment[]>([])

  const handleAddAdditionalPayment = () => {
    if (additionalPayments.length >= 4) return
    // Proposer par défaut une alternance intelligente
    const usedOps = [paymentOpPrimary, ...additionalPayments.map((p) => p.operator)]
    const nextOp: 'mixx' | 'flooz' | 'card' = !usedOps.includes('flooz')
      ? 'flooz'
      : !usedOps.includes('card')
      ? 'card'
      : !usedOps.includes('mixx')
      ? 'mixx'
      : 'flooz'

    setAdditionalPayments((prev) => [
      ...prev,
      {
        id: Math.random().toString(36).substring(2, 9),
        operator: nextOp,
        phone: '',
        cardHolder: paymentCardHolder || '',
        cardNumber: paymentCardNumber || '',
        cardExpiry: paymentCardExpiry || '',
        cardCvv: paymentCardCvv || '',
      },
    ])
  }

  const handleUpdateAdditionalPayment = (id: string, updates: Partial<AdditionalPayment>) => {
    setAdditionalPayments((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...updates } : item))
    )
  }

  const handleRemoveAdditionalPayment = (id: string) => {
    setAdditionalPayments((prev) => prev.filter((item) => item.id !== id))
  }

  // ÉTAPE 4 : Abonnement
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlan>('trial')
  const [paymentModalOpen, setPaymentModalOpen] = useState(false)
  const [createdOnboardingResto, setCreatedOnboardingResto] = useState<Restaurant | null>(null)
  const [onboardingActiveUser, setOnboardingActiveUser] = useState<any>(null)

  // Détection GPS native
  const handleDetectGPS = () => {
    if (!navigator.geolocation) {
      alert("La géolocalisation n'est pas supportée par votre navigateur.")
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude)
        setLongitude(pos.coords.longitude)
        setGpsDetected(true)
        soundNotifier.playActionSuccessSound()
      },
      (err) => {
        console.error('Erreur GPS:', err)
        alert('Impossible de récupérer vos coordonnées GPS.')
      }
    )
  }

  // Navigation étapes
  const handleNextStep = async () => {
    setError('')
    if (currentStep === 1) {
      if (!ownerName.trim()) return setError('Le nom du responsable est requis.')
      const cleanEmail = email.trim().toLowerCase()
      if (!cleanEmail || !cleanEmail.includes('@')) return setError('Adresse email valide requise.')
      if (password.length < 8) return setError('Le mot de passe doit comporter au moins 8 caractères.')
      if (password !== confirmPassword) return setError('Les mots de passe ne correspondent pas.')

      setLoading(true)
      try {
        localStorage.setItem(
          'bon-appetit-onboarding-draft',
          JSON.stringify({ ownerName: ownerName.trim(), email: cleanEmail })
        )
        const { data, error: step1Err } = await signUpStep1(cleanEmail, password)
        if (step1Err) throw step1Err

        if (data?.needsEmailConfirmation) {
          setAwaitingEmailConfirm(true)
        } else if (data?.user) {
          setLocalVerifiedUser(data.user)
          setCurrentStep(2)
        }
      } catch (err: any) {
        setError(err?.message || "Impossible de vérifier votre compte.")
      } finally {
        setLoading(false)
      }
    } else if (currentStep === 2) {
      if (!restaurantName.trim()) return setError("Le nom de l'établissement est requis.")
      setCurrentStep(3)
    } else if (currentStep === 3) {
      if (paymentOpPrimary === 'card') {
        if (!paymentCardHolder.trim()) {
          return setError('Veuillez renseigner le nom du titulaire de la carte bancaire.')
        }
        if (!paymentCardNumber.trim() || paymentCardNumber.replace(/\s+/g, '').length < 16) {
          return setError('Veuillez renseigner un numéro de carte bancaire valide à 16 chiffres.')
        }
        if (!paymentCardExpiry.trim() || !paymentCardExpiry.includes('/')) {
          return setError('Veuillez renseigner une date d\'expiration valide (MM/AA).')
        }
      } else {
        if (!paymentPhonePrimary.trim() || paymentPhonePrimary.trim().length < 8) {
          return setError('Veuillez renseigner un numéro de réception Mobile Money valide.')
        }
      }

      // Valider les coordonnées secondaires/additionnelles si présentes
      for (let i = 0; i < additionalPayments.length; i++) {
        const item = additionalPayments[i]
        const labelNum = i === 0 ? 'second' : `${i + 2}ᵉ`
        if (item.operator === 'card') {
          if (!item.cardHolder?.trim()) {
            return setError(`Veuillez renseigner le titulaire pour le ${labelNum} moyen (Carte).`)
          }
          if (!item.cardNumber?.trim() || item.cardNumber.replace(/\s+/g, '').length < 16) {
            return setError(`Numéro à 16 chiffres requis pour le ${labelNum} moyen (Carte).`)
          }
          if (!item.cardExpiry?.trim() || !item.cardExpiry.includes('/')) {
            return setError(`Date d'expiration (MM/AA) requise pour le ${labelNum} moyen (Carte).`)
          }
        } else {
          if (!item.phone.trim() || item.phone.trim().length < 8) {
            return setError(`Numéro de téléphone valide requis pour le ${labelNum} moyen de réception.`)
          }
        }
      }

      setCurrentStep(4)
    }
  }

  // Soumission finale de l'onboarding (crée d'abord en essai côté serveur ; un plan payant ouvre SasPay ensuite)
  const handleFinalSubmit = async (requirePaidCheckout = false) => {
    setLoading(true)
    setError('')

    try {
      const { data: userData } = await supabase.auth.getUser()
      const activeUser = localVerifiedUser || verifiedUser || userData?.user
      if (!activeUser) {
        throw new Error('Session expirée. Veuillez confirmer votre email ou vous reconnecter.')
      }

      if (createdOnboardingResto && requirePaidCheckout) {
        setOnboardingActiveUser(activeUser)
        setPaymentModalOpen(true)
        return
      }

      // Extraire les infos carte (masquage strict PCI)
      const cardInAdditionals = additionalPayments.find((p) => p.operator === 'card')
      const finalCardHolder = paymentOpPrimary === 'card'
        ? paymentCardHolder.trim()
        : cardInAdditionals?.cardHolder?.trim()
      const rawCardNumber = paymentOpPrimary === 'card'
        ? paymentCardNumber.trim()
        : cardInAdditionals?.cardNumber?.trim()
      const finalCardNumber = maskCardNumber(rawCardNumber)

      // Regrouper les numéros mobiles secondaires
      const secondaryMobiles = additionalPayments
        .filter((p) => p.operator !== 'card' && p.phone.trim())
        .map((p) => `${p.operator === 'mixx' ? 'Mixx' : 'Flooz'}: ${p.phone.trim()}`)

      const firstAdditional = additionalPayments[0]

      const payload: Omit<RestaurantOnboardingPayload, 'password'> = {
        email: (email || initialEmail || localVerifiedUser?.email || '').trim().toLowerCase(),
        ownerName: (ownerName || initialOwnerName || 'Gérant').trim(),
        restaurantName: restaurantName.trim(),
        slogan: slogan.trim() || undefined,
        description: description.trim() || undefined,
        city: city.trim() || 'Lomé',
        district: district.trim() || undefined,
        landmark: landmark.trim() || undefined,
        latitude,
        longitude,
        paymentPhonePrimary: paymentOpPrimary === 'card' ? (finalCardNumber || 'Carte activée') : paymentPhonePrimary.trim(),
        paymentPhoneSecondary: secondaryMobiles.length > 0 ? secondaryMobiles.join(' | ') : (firstAdditional?.phone?.trim() || undefined),
        paymentOperatorPrimary: paymentOpPrimary,
        paymentOperatorSecondary: firstAdditional?.operator || undefined,
        paymentCardNumber: finalCardNumber || undefined,
        paymentCardExpiry: undefined,
        paymentCardHolder: finalCardHolder || undefined,
        subscriptionPlan: 'trial',
      }

      const { data: createdResto, error: err } = await createRestaurantAfterVerification(
        activeUser.id,
        payload
      )
      if (err) throw err
      if (createdResto) {
        setCreatedOnboardingResto(createdResto)
        setOnboardingActiveUser(activeUser)
        if (requirePaidCheckout) {
          setPaymentModalOpen(true)
        } else {
          localStorage.removeItem('bon-appetit-onboarding-draft')
          soundNotifier.playActionSuccessSound()
          onSuccess(activeUser, createdResto)
        }
      }
    } catch (err: any) {
      setError(err.message || "Erreur lors de la création de l'établissement.")
    } finally {
      setLoading(false)
    }
  }

  const handleConfirmPlan = () => {
    if (selectedPlan === 'trial') {
      handleFinalSubmit(false)
    } else {
      handleFinalSubmit(true)
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        setAwaitingEmailConfirm(false)
        setResendSuccess(false)
        onClose()
      }}
      title={awaitingEmailConfirm ? 'Confirmez votre adresse email' : 'Créer mon Restaurant'}
      maxWidth={awaitingEmailConfirm ? 'max-w-md' : currentStep === 4 ? 'max-w-6xl' : 'max-w-xl'}
    >
      {awaitingEmailConfirm ? (
        <div className="py-4 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-950/40 dark:text-brand-400">
            <Mail className="h-6 w-6" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-base font-bold text-gray-900 dark:text-white">
              Vérifiez votre adresse email
            </h3>
            <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
              Un email de confirmation vient d’être envoyé à{' '}
              <strong className="text-brand-600 dark:text-brand-400">{email.trim().toLowerCase()}</strong>.
            </p>
            <p className="text-[11px] text-gray-500">
              Ouvrez votre boîte mail et cliquez sur le lien pour valider votre adresse. Vous pourrez ensuite poursuivre avec l’étape 2 (Établissement).
            </p>
          </div>

          {error && (
            <div className="rounded-lg bg-red-50 p-2.5 text-xs text-red-700 dark:bg-red-950/30 dark:text-red-400">
              {error}
            </div>
          )}

          {resendSuccess && (
            <div className="rounded-lg bg-emerald-50 p-2.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300">
              Un nouveau lien de confirmation vient d’être envoyé.
            </div>
          )}

          <div className="flex flex-col gap-2 pt-2">
            <Button
              type="button"
              loading={checkingConfirm}
              onClick={async () => {
                setCheckingConfirm(true)
                setError('')
                try {
                  const { data, error: signInErr } = await signIn(email.trim().toLowerCase(), password)
                  if (signInErr) {
                    if (signInErr.message?.includes('Email not confirmed')) {
                      setError("Votre email n'est pas encore confirmé. Veuillez cliquer sur le lien reçu par mail.")
                    } else {
                      setError(signInErr.message)
                    }
                    return
                  }
                  if (data?.user) {
                    setLocalVerifiedUser(data.user)
                    setAwaitingEmailConfirm(false)
                    setCurrentStep(2)
                  }
                } finally {
                  setCheckingConfirm(false)
                }
              }}
              className="w-full bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs"
            >
              J'ai cliqué sur le lien, continuer
            </Button>
            <Button
              type="button"
              variant="ghost"
              loading={resendingEmail}
              onClick={async () => {
                setResendingEmail(true)
                setResendSuccess(false)
                await resendConfirmationEmail(email.trim().toLowerCase())
                setResendingEmail(false)
                setResendSuccess(true)
              }}
              className="w-full text-xs text-gray-600 dark:text-gray-300"
            >
              Renvoyer l'email de confirmation
            </Button>
          </div>
        </div>
      ) : (
      <>
      {/* Barre d'étapes */}
      <div className="mb-5 border-b border-gray-100 pb-3 dark:border-[#262626]">
        <div className="flex items-center justify-between text-xs font-semibold">
          {[
            { num: 1, label: 'Responsable' },
            { num: 2, label: 'Établissement' },
            { num: 3, label: 'Paiements' },
            { num: 4, label: 'Abonnement' },
          ].map(({ num, label }) => (
            <div
              key={num}
              className={`flex items-center gap-1.5 ${
                currentStep === num
                  ? 'text-brand-600 font-bold'
                  : currentStep > num
                  ? 'text-emerald-600 font-medium'
                  : 'text-gray-400'
              }`}
            >
              <div
                className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold transition-colors ${
                  currentStep === num
                    ? 'bg-brand-600 text-white'
                    : currentStep > num
                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                    : 'bg-gray-100 text-gray-500 dark:bg-[#202020]'
                }`}
              >
                {currentStep > num ? <Check className="h-3 w-3" /> : num}
              </div>
              <span className="hidden sm:inline">{label}</span>
            </div>
          ))}
        </div>
      </div>

      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-lg bg-red-50 p-2.5 text-xs text-red-700 dark:bg-red-950/30 dark:text-red-400">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* ÉTAPE 1 : RESPONSABLE */}
      {currentStep === 1 && (
        <div className="space-y-3.5">
          <div>
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">Vos identifiants administrateur</h3>
            <p className="text-xs text-gray-500">Ces informations vous permettront de gérer votre établissement.</p>
          </div>

          <Input
            label="Nom complet du gérant / représentant *"
            value={ownerName}
            onChange={(e) => setOwnerName(e.target.value)}
            placeholder="Ex: Emmanuel Mensah"
            required
          />

          <Input
            label="Adresse email professionnelle *"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="contact@monrestaurant.tg"
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Mot de passe *"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
            />
            <Input
              label="Confirmer le mot de passe *"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
              required
            />
          </div>

          <div className="flex justify-end pt-3">
            <Button
              onClick={handleNextStep}
              loading={loading}
              className="bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs"
            >
              <span>Continuer</span>
              <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
            </Button>
          </div>
        </div>
      )}

      {/* ÉTAPE 2 : ÉTABLISSEMENT & LOCALISATION */}
      {currentStep === 2 && (
        <div className="space-y-3.5">
          <div>
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">Votre restaurant ou maquis</h3>
            <p className="text-xs text-gray-500">Présentation visible par vos clients lors du scan du menu.</p>
          </div>

          <Input
            label="Nom de l'établissement *"
            value={restaurantName}
            onChange={(e) => setRestaurantName(e.target.value)}
            placeholder="Ex: Saveurs de Lomé"
            required
          />

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Slogan de l'établissement</label>
              <span className="text-[10px] text-gray-400 bg-gray-100 dark:bg-[#202020] px-1.5 py-0.5 rounded">Facultatif</span>
            </div>
            <Input
              value={slogan}
              onChange={(e) => setSlogan(e.target.value)}
              placeholder="Ex: Le goût authentique du terroir togolais"
            />
          </div>

          <Textarea
            label="Spécialités culinaires & description (optionnel)"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Ex: Gastronomie raffinée, spécialités africaines et européennes, viandes d'exception, poissons braisés, cuisine fusion..."
          />

          {/* Localisation */}
          <div className="rounded-xl border border-[#EADBCE] bg-[#FAF6F1]/60 p-3.5 dark:border-[#2C2622] dark:bg-[#1a1715] space-y-2.5">
            <span className="text-xs font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-brand-600" />
              <span>Localisation géographique (Togo)</span>
            </span>

            <div className="grid grid-cols-2 gap-2">
              <Input
                label="Ville"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Lomé, Kpalimé..."
              />
              <Input
                label="Quartier"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                placeholder="Agoè, Hedzranawoé, Bè..."
              />
            </div>

            <Input
              label="Repère visuel connu"
              value={landmark}
              onChange={(e) => setLandmark(e.target.value)}
              placeholder="Ex: 50m après la station Shell, face pharmacie"
            />

            <button
              type="button"
              onClick={handleDetectGPS}
              className={`w-full py-2 px-3 rounded-lg border text-xs font-bold transition-colors flex items-center justify-center gap-1.5 ${
                gpsDetected
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300'
                  : 'bg-white text-stone-700 border-[#EADBCE] hover:bg-[#FFE6C7]/50 dark:bg-[#201C18] dark:text-stone-300 dark:border-[#2C2622]'
              }`}
            >
              {gpsDetected ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Position GPS enregistrée</span>
                </>
              ) : (
                <>
                  <MapPin className="h-3.5 w-3.5 text-brand-600" />
                  <span>Détecter automatiquement ma position GPS</span>
                </>
              )}
            </button>
          </div>

          <div className="flex justify-between pt-3">
            <Button variant="ghost" onClick={() => setCurrentStep(1)} className="text-xs">
              <ArrowLeft className="h-3.5 w-3.5 mr-1.5" />
              <span>Retour</span>
            </Button>
            <Button onClick={handleNextStep} className="bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs">
              <span>Continuer</span>
              <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
            </Button>
          </div>
        </div>
      )}

      {/* ÉTAPE 3 : RÉCEPTION DES ENCAISSEMENTS CLIENTS */}
      {currentStep === 3 && (
        <div className="space-y-4">
          <div>
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">Réception de vos encaissements clients</h3>
            <p className="text-xs text-gray-500">
              Renseignez vos coordonnées marchandes sur lesquelles vos clients régleront leurs commandes.
            </p>
          </div>

          {/* Numéro principal */}
          <div className="rounded-xl border border-gray-200 bg-white p-3.5 dark:border-[#262626] dark:bg-[#181818] space-y-2.5">
            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase">
              Moyen d'encaissement principal *
            </label>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setPaymentOpPrimary('mixx')}
                className={`py-2 px-1 rounded-lg border text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                  paymentOpPrimary === 'mixx'
                    ? 'border-brand-600 bg-brand-50 text-brand-700 dark:bg-brand-950/40 dark:text-brand-300 ring-1 ring-brand-600'
                    : 'border-gray-200 dark:border-[#333] hover:bg-gray-50 dark:hover:bg-[#202020]'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5 text-amber-500" />
                <span>Mixx by Yas</span>
              </button>
              <button
                type="button"
                onClick={() => setPaymentOpPrimary('flooz')}
                className={`py-2 px-1 rounded-lg border text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                  paymentOpPrimary === 'flooz'
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 ring-1 ring-emerald-600'
                    : 'border-gray-200 dark:border-[#333] hover:bg-gray-50 dark:hover:bg-[#202020]'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5 text-emerald-500" />
                <span>Moov Flooz</span>
              </button>
              <button
                type="button"
                onClick={() => setPaymentOpPrimary('card')}
                className={`py-2 px-1 rounded-lg border text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                  paymentOpPrimary === 'card'
                    ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 ring-1 ring-blue-600'
                    : 'border-gray-200 dark:border-[#333] hover:bg-gray-50 dark:hover:bg-[#202020]'
                }`}
              >
                <CreditCard className="h-3.5 w-3.5 text-blue-500" />
                <span>Carte Bancaire</span>
              </button>
            </div>

            {paymentOpPrimary === 'card' ? (
              <div className="space-y-2.5 pt-1">
                <Input
                  label="Nom du titulaire de la carte *"
                  value={paymentCardHolder}
                  onChange={(e) => setPaymentCardHolder(e.target.value)}
                  placeholder="Ex: KOFFI MENSAH"
                  required
                />
                <Input
                  label="Numéro de carte bancaire (16 chiffres) *"
                  value={paymentCardNumber}
                  onChange={(e) => {
                    const raw = e.target.value.replace(/\D/g, '').slice(0, 16)
                    const formatted = raw.replace(/(\d{4})(?=\d)/g, '$1 ')
                    setPaymentCardNumber(formatted)
                  }}
                  placeholder="4000 1234 5678 9010"
                  required
                />
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    label="Date d'expiration *"
                    value={paymentCardExpiry}
                    onChange={(e) => {
                      let raw = e.target.value.replace(/\D/g, '').slice(0, 4)
                      if (raw.length >= 3) raw = `${raw.slice(0, 2)}/${raw.slice(2)}`
                      setPaymentCardExpiry(raw)
                    }}
                    placeholder="MM/AA"
                    required
                  />
                  <Input
                    label="Code de sécurité CVV"
                    type="password"
                    maxLength={4}
                    value={paymentCardCvv}
                    onChange={(e) => setPaymentCardCvv(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="123"
                  />
                </div>
              </div>
            ) : (
              <Input
                label={`Numéro de téléphone ${paymentOpPrimary === 'mixx' ? 'Togocom Mixx by Yas' : 'Moov Flooz'} *`}
                type="tel"
                value={paymentPhonePrimary}
                onChange={(e) => setPaymentPhonePrimary(e.target.value)}
                placeholder="+228 90 XX XX XX ou 70 XX XX XX"
                required
              />
            )}
          </div>

          {/* Numéros additionnels de secours (2e, 3e, 4e moyens) */}
          {additionalPayments.map((item, index) => {
            const countLabel =
              index === 0
                ? 'Second numéro de secours'
                : index === 1
                ? '3ᵉ numéro de secours'
                : index === 2
                ? '4ᵉ numéro de secours'
                : `${index + 2}ᵉ moyen de secours`

            return (
              <div
                key={item.id}
                className="rounded-xl border border-gray-200 bg-white p-3.5 dark:border-[#262626] dark:bg-[#181818] space-y-2.5 animate-in fade-in"
              >
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase">
                    {countLabel}
                  </label>
                  <button
                    type="button"
                    onClick={() => handleRemoveAdditionalPayment(item.id)}
                    className="text-red-500 hover:text-red-700 text-xs flex items-center gap-1 font-medium transition-colors"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>Supprimer</span>
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => handleUpdateAdditionalPayment(item.id, { operator: 'mixx' })}
                    className={`py-2 px-1 rounded-lg border text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                      item.operator === 'mixx'
                        ? 'border-brand-600 bg-brand-50 text-brand-700 dark:bg-brand-950/40 dark:text-brand-300 ring-1 ring-brand-600'
                        : 'border-gray-200 dark:border-[#333] hover:bg-gray-50 dark:hover:bg-[#202020]'
                    }`}
                  >
                    <Smartphone className="h-3.5 w-3.5 text-amber-500" />
                    <span>Mixx by Yas</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdateAdditionalPayment(item.id, { operator: 'flooz' })}
                    className={`py-2 px-1 rounded-lg border text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                      item.operator === 'flooz'
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 ring-1 ring-emerald-600'
                        : 'border-gray-200 dark:border-[#333] hover:bg-gray-50 dark:hover:bg-[#202020]'
                    }`}
                  >
                    <Smartphone className="h-3.5 w-3.5 text-emerald-500" />
                    <span>Moov Flooz</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdateAdditionalPayment(item.id, { operator: 'card' })}
                    className={`py-2 px-1 rounded-lg border text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                      item.operator === 'card'
                        ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 ring-1 ring-blue-600'
                        : 'border-gray-200 dark:border-[#333] hover:bg-gray-50 dark:hover:bg-[#202020]'
                    }`}
                  >
                    <CreditCard className="h-3.5 w-3.5 text-blue-500" />
                    <span>Carte Bancaire</span>
                  </button>
                </div>

                {item.operator === 'card' ? (
                  <div className="space-y-2.5 pt-1">
                    <Input
                      label="Nom du titulaire de la carte *"
                      value={item.cardHolder || ''}
                      onChange={(e) => handleUpdateAdditionalPayment(item.id, { cardHolder: e.target.value })}
                      placeholder="Ex: KOFFI MENSAH"
                      required
                    />
                    <Input
                      label="Numéro de carte bancaire (16 chiffres) *"
                      value={item.cardNumber || ''}
                      onChange={(e) => {
                        const raw = e.target.value.replace(/\D/g, '').slice(0, 16)
                        const formatted = raw.replace(/(\d{4})(?=\d)/g, '$1 ')
                        handleUpdateAdditionalPayment(item.id, { cardNumber: formatted })
                      }}
                      placeholder="4000 1234 5678 9010"
                      required
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <Input
                        label="Date d'expiration *"
                        value={item.cardExpiry || ''}
                        onChange={(e) => {
                          let raw = e.target.value.replace(/\D/g, '').slice(0, 4)
                          if (raw.length >= 3) raw = `${raw.slice(0, 2)}/${raw.slice(2)}`
                          handleUpdateAdditionalPayment(item.id, { cardExpiry: raw })
                        }}
                        placeholder="MM/AA"
                        required
                      />
                      <Input
                        label="Code de sécurité CVV"
                        type="password"
                        maxLength={4}
                        value={item.cardCvv || ''}
                        onChange={(e) => handleUpdateAdditionalPayment(item.id, { cardCvv: e.target.value.replace(/\D/g, '').slice(0, 4) })}
                        placeholder="123"
                      />
                    </div>
                  </div>
                ) : (
                  <Input
                    label={`Numéro de téléphone ${item.operator === 'mixx' ? 'Togocom Mixx by Yas' : 'Moov Flooz'} *`}
                    type="tel"
                    value={item.phone}
                    onChange={(e) => handleUpdateAdditionalPayment(item.id, { phone: e.target.value })}
                    placeholder="+228 99 XX XX XX ou 70 XX XX XX"
                    required
                  />
                )}
              </div>
            )
          })}

          {/* Bouton pour ajouter un moyen supplémentaire (2e, 3e, 4e...) */}
          {additionalPayments.length < 4 && (
            <button
              type="button"
              onClick={handleAddAdditionalPayment}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-600 hover:text-brand-700 dark:text-brand-400 p-1 transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>
                {additionalPayments.length === 0
                  ? 'Ajouter un second numéro de réception (Mixx, Flooz ou Carte)'
                  : additionalPayments.length === 1
                  ? 'Ajouter un 3ᵉ numéro de réception (Mixx, Flooz ou Carte)'
                  : additionalPayments.length === 2
                  ? 'Ajouter un 4ᵉ numéro de réception (Mixx, Flooz ou Carte)'
                  : 'Ajouter un autre moyen de réception'}
              </span>
            </button>
          )}

          <div className="flex justify-between pt-3">
            <Button variant="ghost" onClick={() => setCurrentStep(2)} className="text-xs">
              <ArrowLeft className="h-3.5 w-3.5 mr-1.5" />
              <span>Retour</span>
            </Button>
            <Button onClick={handleNextStep} className="bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs">
              <span>Continuer vers les Abonnements</span>
              <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
            </Button>
          </div>
        </div>
      )}

      {/* ÉTAPE 4 : CHOIX DE L'ABONNEMENT SAAS : PRÉSENTATION HORIZONTALE AVEC AVANTAGES */}
      {currentStep === 4 && (
        <div className="space-y-4">
          <div>
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">Choisissez votre formule d'abonnement</h3>
            <p className="text-xs text-gray-500">
              Démarrez l'esprit tranquille. Vous disposez de 14 jours d'essai complets avant tout engagement.
            </p>
          </div>

          {/* Grille horizontale des 4 formules avec avantages & mise en avant du Trimestriel */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-stretch pt-2">
            {(['trial', 'monthly', 'quarterly', 'yearly'] as SubscriptionPlan[]).map((planKey) => {
              const plan = SUBSCRIPTION_PLANS_CONFIG[planKey]
              const isSelected = selectedPlan === planKey
              const isRecommended = plan.recommended

              return (
                <div
                  key={planKey}
                  onClick={() => setSelectedPlan(planKey)}
                  className={`relative rounded-xl border p-3.5 cursor-pointer transition-all flex flex-col justify-between text-left ${
                    isSelected
                      ? isRecommended
                        ? 'border-brand-600 bg-brand-50/70 text-brand-950 dark:bg-brand-950/40 dark:text-brand-100 ring-2 ring-brand-600 shadow-md'
                        : 'border-emerald-600 bg-emerald-50/60 text-emerald-950 dark:bg-emerald-950/30 dark:text-emerald-200 ring-2 ring-emerald-600/40 shadow-sm'
                      : isRecommended
                      ? 'border-brand-300 bg-white hover:border-brand-500 hover:bg-brand-50/20 dark:border-brand-900/60 dark:bg-[#181818]'
                      : 'border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50/50 dark:border-[#262626] dark:bg-[#181818]'
                  }`}
                >
                  {/* Badge Recommandé ou Économie */}
                  {isRecommended ? (
                    <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-brand-600 px-2.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-white shadow-xs">
                      Recommandé
                    </span>
                  ) : plan.savingsBadge ? (
                    <span className="absolute -top-2.5 right-2 rounded-full bg-emerald-600 px-2 py-0.5 text-[9px] font-bold text-white shadow-xs">
                      {plan.savingsBadge}
                    </span>
                  ) : planKey === 'trial' ? (
                    <span className="absolute -top-2.5 right-2 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 px-2 py-0.5 text-[9px] font-bold">
                      14 jours
                    </span>
                  ) : null}

                  {/* En-tête de l'offre */}
                  <div>
                    <div className="flex items-center justify-between gap-1 mt-0.5">
                      <span className="text-xs font-bold flex items-center gap-1.5 text-gray-900 dark:text-white">
                        {planKey === 'trial' && <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />}
                        {planKey === 'monthly' && <Calendar className="h-3.5 w-3.5 text-brand-600 shrink-0" />}
                        {planKey === 'quarterly' && <Layers className="h-3.5 w-3.5 text-brand-600 shrink-0" />}
                        {planKey === 'yearly' && <Building2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />}
                        <span className="truncate">{plan.name}</span>
                      </span>

                      {/* Sélecteur radio rond */}
                      <div
                        className={`h-4 w-4 shrink-0 rounded-full border flex items-center justify-center transition-colors ${
                          isSelected
                            ? isRecommended
                              ? 'border-brand-600 bg-brand-600 text-white'
                              : 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-gray-300 dark:border-gray-600'
                        }`}
                      >
                        {isSelected && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                      </div>
                    </div>

                    {/* Prix */}
                    <div className="mt-2">
                      <p className="text-base font-black text-gray-900 dark:text-white leading-tight">
                        {plan.price === 0 ? '0 FCFA' : formatPrice(plan.price)}
                      </p>
                      <p className="text-[10px] text-gray-500 dark:text-gray-400 font-medium">
                        {plan.period}
                      </p>
                    </div>

                    <p className="text-[10px] text-gray-600 dark:text-gray-400 mt-1 line-clamp-2 min-h-[26px]">
                      {plan.description}
                    </p>

                    <div className="my-2 border-t border-gray-100 dark:border-[#262626]" />

                    {/* Liste des Avantages */}
                    <ul className="space-y-1.5 text-[10px] text-gray-600 dark:text-gray-400">
                      {plan.features.map((feature, idx) => (
                        <li key={idx} className="flex items-start gap-1.5 leading-tight">
                          <Check className="h-3 w-3 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-3 pt-2 border-t border-gray-100 dark:border-[#242424]">
                    <span
                      className={`block text-center text-[10px] font-bold py-1 px-2 rounded-md transition-colors ${
                        isSelected
                          ? isRecommended
                            ? 'bg-brand-600 text-white'
                            : 'bg-emerald-600 text-white'
                          : 'bg-gray-100 text-gray-700 dark:bg-[#222] dark:text-gray-300'
                      }`}
                    >
                      {isSelected ? 'Sélectionné' : 'Choisir cette offre'}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="flex justify-between pt-3 border-t border-gray-100 dark:border-[#222]">
            <Button variant="ghost" onClick={() => setCurrentStep(3)} className="text-xs">
              <ArrowLeft className="h-3.5 w-3.5 mr-1.5" />
              <span>Retour</span>
            </Button>
            <Button
              onClick={handleConfirmPlan}
              loading={loading}
              className="bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs"
            >
              {selectedPlan === 'trial' ? (
                <span>Activer mes 14 jours d'essai gratuit</span>
              ) : (
                <span>Régler {formatPrice(SUBSCRIPTION_PLANS_CONFIG[selectedPlan].price)} & Activer</span>
              )}
            </Button>
          </div>
        </div>
      )}

      {/* MODALE DE PAIEMENT SI PLAN PAYANT CHOISI DÈS L'ONBOARDING */}
      <PaymentModal
        open={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        totalAmount={SUBSCRIPTION_PLANS_CONFIG[selectedPlan]?.price || 0}
        restaurantName={`Abonnement Bon Appétit : ${SUBSCRIPTION_PLANS_CONFIG[selectedPlan]?.name || ''}`}
        defaultPhone={paymentPhonePrimary}
        defaultCustomerName={ownerName}
        subscriptionContext={
          createdOnboardingResto && selectedPlan !== 'trial'
            ? { restaurantId: createdOnboardingResto.id, plan: selectedPlan }
            : undefined
        }
        onPaymentSuccess={async () => {
          setPaymentModalOpen(false)
          if (onboardingActiveUser && createdOnboardingResto) {
            const refreshed = await fetchRestaurantByOwner(onboardingActiveUser.id)
            localStorage.removeItem('bon-appetit-onboarding-draft')
            soundNotifier.playActionSuccessSound()
            onSuccess(onboardingActiveUser, refreshed || createdOnboardingResto)
          }
        }}
      />
      </>
      )}
    </Modal>
  )
}
