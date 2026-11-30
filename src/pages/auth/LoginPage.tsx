import { useState, useEffect } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { AlertCircle, Lock, ArrowLeft, CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { AppLogo } from '@/components/ui/AppLogo'
import { signIn, resetPassword, resendConfirmationEmail, fetchRestaurantByOwner } from '@/services/api'
import { useAuthStore } from '@/stores/authStore'
import { usePwaStore } from '@/stores/pwaStore'
import { config } from '@/config'
import { hashPassword } from '@/lib/utils'
import { RestaurantOnboardingModal } from '@/components/auth/RestaurantOnboardingModal'

export function LoginPage() {
  const [view, setView] = useState<'login' | 'forgot_password'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [needsEmailConfirm, setNeedsEmailConfirm] = useState(false)
  const [resendingConfirm, setResendingConfirm] = useState(false)
  const [resendConfirmSuccess, setResendConfirmSuccess] = useState(false)
  const [loading, setLoading] = useState(false)
  const [onboardingOpen, setOnboardingOpen] = useState(false)

  // États pour la réinitialisation de mot de passe
  const [resetEmail, setResetEmail] = useState('')
  const [resetLoading, setResetLoading] = useState(false)
  const [resetSuccess, setResetSuccess] = useState(false)
  const [resetError, setResetError] = useState('')

  const { user, restaurant, isMaster, setUser, setRestaurant } = useAuthStore()
  const navigate = useNavigate()

  const [onboardingDraft, setOnboardingDraft] = useState<{ ownerName?: string; email?: string }>({})
  const [onboardingInitialStep, setOnboardingInitialStep] = useState<1 | 2>(1)

  // Si l'utilisateur vient de confirmer son email (session active mais pas encore de restaurant), reprendre à l'étape 2
  useEffect(() => {
    if (user && !isMaster && !restaurant) {
      try {
        const raw = localStorage.getItem('bon-appetit-onboarding-draft')
        if (raw) {
          setOnboardingDraft(JSON.parse(raw))
        }
      } catch {
        // ignore
      }
      setOnboardingInitialStep(2)
      setOnboardingOpen(true)
    }
  }, [user, isMaster, restaurant])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setNeedsEmailConfirm(false)
    setResendConfirmSuccess(false)
    setLoading(true)

    const cleanEmail = email.trim().toLowerCase()
    const isMasterEmail = cleanEmail === config.master.email.toLowerCase()

    try {
      // Connexion
      const { data, error: err } = await signIn(cleanEmail, password)
      if (err) throw err
      if (data.user) {
        setUser(data.user)
        if (isMasterEmail) {
          navigate('/master')
        } else {
          const existingResto = await fetchRestaurantByOwner(data.user.id)
          if (existingResto) {
            setRestaurant(existingResto)
            navigate('/admin')
          } else {
            // Email vérifié mais étapes 2-4 pas encore terminées -> reprendre à l'étape 2
            setOnboardingInitialStep(2)
            setOnboardingOpen(true)
          }
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erreur de connexion'
      if (msg.includes('Email not confirmed')) {
        setNeedsEmailConfirm(true)
        setError('Email non confirmé. Veuillez cliquer sur le lien reçu dans votre boîte mail.')
      } else if (msg.includes('Invalid login credentials')) {
        setError('Email ou mot de passe incorrect.')
      } else {
        setError(msg)
      }
    } finally {
      setLoading(false)
    }
  }

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setResetError('')
    setResetSuccess(false)

    const cleanResetEmail = resetEmail.trim().toLowerCase()
    if (!cleanResetEmail) {
      setResetError('Veuillez saisir votre adresse email.')
      return
    }

    setResetLoading(true)
    try {
      const { error: err } = await resetPassword(cleanResetEmail)
      if (err) throw err
      setResetSuccess(true)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Impossible d\'envoyer le lien de réinitialisation.'
      if (msg.toLowerCase().includes('rate limit')) {
        setResetError("Une erreur relative à la limite d'envoi est survenue.")
      } else {
        setResetError("Une erreur relative à l'adresse email est survenue.")
      }
    } finally {
      setResetLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-white p-4 dark:bg-[#12100E]">
      <div className="w-full max-w-md rounded-xl border border-gray-200 bg-white p-8 shadow-xs dark:border-[#2C2622] dark:bg-[#1A1715]">
        <div className="mb-6 flex flex-col items-center text-center">
          <AppLogo size="lg" showText={false} className="mb-3" />
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
            {config.app.name}
          </h1>
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            Plateforme de gestion & commande de restaurant au Togo
          </p>
        </div>

        {view === 'login' ? (
          <>
            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                label="Adresse email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Ex: contact@bonappetit.tg"
                required
                autoComplete="email"
              />

              <div className="space-y-1">
                <Input
                  label="Mot de passe"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  minLength={6}
                  autoComplete="current-password"
                />
                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setResetEmail(email || '')
                      setResetError('')
                      setResetSuccess(false)
                      setView('forgot_password')
                    }}
                    className="text-xs font-semibold text-brand-600 hover:text-brand-700 hover:underline dark:text-brand-400"
                  >
                    Mot de passe oublié ?
                  </button>
                </div>
              </div>

              {error && (
                <div className="space-y-2 rounded-md bg-red-50 p-3 text-xs text-red-600 dark:bg-red-950/40 dark:text-red-400 border border-red-200 dark:border-red-900">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                  {needsEmailConfirm && email.trim() && (
                    <button
                      type="button"
                      disabled={resendingConfirm}
                      onClick={async () => {
                        setResendingConfirm(true)
                        setResendConfirmSuccess(false)
                        await resendConfirmationEmail(email.trim().toLowerCase())
                        setResendingConfirm(false)
                        setResendConfirmSuccess(true)
                      }}
                      className="font-bold underline hover:text-red-800 dark:hover:text-red-300 disabled:opacity-50"
                    >
                      {resendingConfirm ? 'Envoi en cours...' : 'Renvoyer le lien de confirmation par email'}
                    </button>
                  )}
                </div>
              )}

              {resendConfirmSuccess && (
                <div className="flex items-center gap-2 rounded-md bg-emerald-50 p-3 text-xs text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>Nouveau lien de confirmation envoyé ! Vérifiez votre boîte mail.</span>
                </div>
              )}

              <Button type="submit" className="w-full bg-brand-600 hover:bg-brand-700 text-white font-bold" loading={loading}>
                Se connecter
              </Button>
            </form>

            <div className="mt-5 border-t border-gray-100 pt-4 text-center dark:border-[#262626] space-y-2">
              <p className="text-xs text-gray-500">Vous êtes un restaurant, hôtel ou maquis ?</p>
              <button
                type="button"
                onClick={() => {
                  setOnboardingOpen(true)
                  setError('')
                }}
                className="w-full py-2.5 px-3 rounded-lg border border-brand-600/40 bg-brand-50/70 text-brand-700 hover:bg-brand-100 dark:bg-brand-950/30 dark:text-brand-300 dark:border-brand-800 text-xs font-bold transition-colors"
              >
                Créer un compte Gratuit
              </button>
            </div>
          </>
        ) : (
          <div className="space-y-4">
            <div className="text-left">
              <h2 className="text-base font-bold text-gray-900 dark:text-white">
                Mot de passe oublié
              </h2>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
                Renseignez votre adresse email. Nous vérifierons votre compte et vous recevrez un lien officiel Supabase pour créer votre nouveau mot de passe.
              </p>
            </div>

            {resetSuccess ? (
              <div className="space-y-4">
                <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/80 p-4 text-xs text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-bold">Email de confirmation envoyé !</p>
                    <p className="leading-relaxed">
                      Un lien de réinitialisation sécurisé a été transmis à <span className="font-semibold">{resetEmail}</span>.
                    </p>
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-400 pt-1">
                      Veuillez vérifier votre boîte de réception (ainsi que le dossier courriers indésirables / spams) et cliquer sur le lien pour définir votre nouveau mot de passe.
                    </p>
                  </div>
                </div>

                <Button
                  type="button"
                  onClick={() => {
                    setView('login')
                    setResetSuccess(false)
                  }}
                  className="w-full bg-brand-600 hover:bg-brand-700 text-white font-bold"
                >
                  Retour à la connexion
                </Button>
              </div>
            ) : (
              <form onSubmit={handleResetSubmit} className="space-y-4">
                <Input
                  label="Votre adresse email"
                  type="email"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="Ex: contact@monrestaurant.tg"
                  required
                  autoComplete="email"
                />

                {resetError && (
                  <div className="flex items-center gap-2 rounded-md bg-red-50 p-3 text-xs text-red-600 dark:bg-red-950/40 dark:text-red-400 border border-red-200 dark:border-red-900">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{resetError}</span>
                  </div>
                )}

                <Button
                  type="submit"
                  className="w-full bg-brand-600 hover:bg-brand-700 text-white font-bold"
                  loading={resetLoading}
                >
                  Envoyer le lien de confirmation
                </Button>

                <div className="text-center pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setView('login')
                      setResetError('')
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white transition-colors"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Retour à la connexion</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>

      {/* MODAL D'ONBOARDING PROGRESSIF EN 4 ÉTAPES */}
      <RestaurantOnboardingModal
        open={onboardingOpen}
        onClose={() => setOnboardingOpen(false)}
        initialStep={onboardingInitialStep}
        verifiedUser={user}
        initialOwnerName={onboardingDraft.ownerName || ''}
        initialEmail={onboardingDraft.email || user?.email || ''}
        onSuccess={(loggedUser, createdResto) => {
          setOnboardingOpen(false)
          setUser(loggedUser)
          setRestaurant(createdResto)
          usePwaStore.getState().setJustSignedUp(true)
          navigate('/admin')
        }}
      />
    </div>
  )
}

export function LockScreen() {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const restaurant = useAuthStore((s) => s.restaurant)
  const setLocked = useAuthStore((s) => s.setLocked)

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault()
    const hash = await hashPassword(password)
    if (hash === restaurant?.app_lock_password) {
      setLocked(false)
    } else {
      setError('Mot de passe incorrect')
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4 bg-white dark:bg-[#0d0d0d]">
      <form onSubmit={handleUnlock} className="w-full max-w-sm space-y-4 rounded-xl border border-gray-200 bg-white p-6 dark:border-[#262626] dark:bg-[#141414]">
        <div className="text-center">
          <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-white">
            <Lock className="h-5 w-5 stroke-[1.75]" />
          </div>
          <h2 className="text-lg font-bold text-gray-900 dark:text-white">Application verrouillée</h2>
        </div>
        <Input
          label="Mot de passe"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={error}
        />
        <Button type="submit" className="w-full bg-brand-600 hover:bg-brand-700 text-white">
          Déverrouiller
        </Button>
      </form>
    </div>
  )
}

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const user = useAuthStore((s) => s.user)
  const isMaster = useAuthStore((s) => s.isMaster)
  const isLocked = useAuthStore((s) => s.isLocked)
  const restaurant = useAuthStore((s) => s.restaurant)

  if (!user) return <Navigate to="/login" replace />
  // Règle stricte de cloisonnement : le compte Master ne peut PAS accéder au dashboard restaurant
  if (isMaster) return <Navigate to="/master" replace />
  // Si email confirmé mais onboarding (étapes 2-4) non terminé
  if (!restaurant) return <Navigate to="/login" replace />
  if (restaurant?.app_lock_password && isLocked) return <LockScreen />

  return <>{children}</>
}

export function MasterProtectedRoute({ children }: { children: React.ReactNode }) {
  const user = useAuthStore((s) => s.user)
  const isMaster = useAuthStore((s) => s.isMaster)

  if (!user) return <Navigate to="/login" replace />
  // Règle stricte : seul le compte Master peut accéder à l'espace Master
  if (!isMaster) return <Navigate to="/admin" replace />

  return <>{children}</>
}
