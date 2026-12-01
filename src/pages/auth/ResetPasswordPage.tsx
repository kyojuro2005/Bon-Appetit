import { useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import {
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  KeyRound,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { AppLogo } from '@/components/ui/AppLogo'
import { updatePassword } from '@/services/api'
import { supabase } from '@/lib/supabase'
import { config } from '@/config'

export function ResetPasswordPage() {
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [isRecoverySession, setIsRecoverySession] = useState(false)
  const [checkingSession, setCheckingSession] = useState(true)

  useEffect(() => {
    // Vérifier si un token de récupération ou une session Supabase est présent
    let mounted = true

    const checkSession = async () => {
      // 1. Écoute de l'événement Supabase PASSWORD_RECOVERY
      const { data: authListener } = supabase.auth.onAuthStateChange(
        async (event, session) => {
          if (!mounted) return
          if (event === 'PASSWORD_RECOVERY' || session) {
            setIsRecoverySession(true)
            setCheckingSession(false)
          }
        }
      )

      // 2. Vérification directe de session existante ou hash dans l'URL
      const { data } = await supabase.auth.getSession()
      if (!mounted) return

      const hash = window.location.hash
      const hasRecoveryHash = hash.includes('type=recovery') || hash.includes('access_token')

      if (data.session || hasRecoveryHash) {
        setIsRecoverySession(true)
      }
      setCheckingSession(false)

      return () => {
        authListener.subscription.unsubscribe()
      }
    }

    checkSession()

    return () => {
      mounted = false
    }
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (password.length < 8) {
      setError('Le mot de passe doit comporter au moins 8 caractères.')
      return
    }

    if (password !== confirmPassword) {
      setError('Les deux mots de passe ne correspondent pas.')
      return
    }

    setLoading(true)

    try {
      const { error: updateErr } = await updatePassword(password)
      if (updateErr) throw updateErr

      setSuccess(true)
      // Déconnecter la session temporaire de recovery pour forcer une connexion propre
      await supabase.auth.signOut()

      setTimeout(() => {
        navigate('/login')
      }, 3500)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Impossible de modifier le mot de passe.'
      if (msg.includes('Auth session missing')) {
        setError('Votre session de réinitialisation a expiré. Veuillez refaire une demande depuis la page de connexion.')
      } else {
        setError(msg)
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAF6F1] p-4 dark:bg-[#12100E]">
      <div className="w-full max-w-md rounded-xl border border-[#EADBCE] bg-white p-8 shadow-sm dark:border-[#2C2622] dark:bg-[#1A1715]">
        <div className="mb-6 flex flex-col items-center text-center">
          <AppLogo size="lg" showText={false} className="mb-3" />
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
            {config.app.name}
          </h1>
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            Mise à jour sécurisée de vos identifiants
          </p>
        </div>

        {checkingSession ? (
          <div className="py-8 text-center space-y-2">
            <div className="mx-auto h-7 w-7 animate-spin rounded-full border-2 border-brand-600 border-t-transparent" />
            <p className="text-xs text-gray-500">Vérification du lien de récupération...</p>
          </div>
        ) : success ? (
          <div className="space-y-5 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
              <CheckCircle2 className="h-8 w-8" />
            </div>

            <div className="space-y-1.5">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                Nouveau mot de passe validé !
              </h2>
              <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                Votre nouveau mot de passe a été enregistré avec succès sur votre compte. Il s'agit désormais de votre mot de passe par défaut.
              </p>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300 flex items-center justify-center gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Redirection automatique vers la connexion dans quelques secondes...</span>
            </div>

            <Button
              type="button"
              onClick={() => navigate('/login')}
              className="w-full bg-brand-600 hover:bg-brand-700 text-white font-bold flex items-center justify-center gap-2"
            >
              <span>Se connecter maintenant</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        ) : !isRecoverySession ? (
          <div className="space-y-4 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
              <AlertCircle className="h-6 w-6" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-base font-bold text-gray-900 dark:text-white">
                Lien de réinitialisation invalide ou expiré
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
                Aucune session de récupération valide n'a été détectée. Veuillez effectuer une nouvelle demande depuis la page de connexion.
              </p>
            </div>
            <Button
              type="button"
              onClick={() => navigate('/login')}
              className="w-full bg-brand-600 hover:bg-brand-700 text-white font-bold"
            >
              Retour à la connexion
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="text-left">
              <div className="flex items-center gap-2 text-brand-600 dark:text-brand-400 mb-1">
                <KeyRound className="h-4 w-4" />
                <span className="text-xs font-bold uppercase tracking-wide">Sécurité</span>
              </div>
              <h2 className="text-base font-bold text-gray-900 dark:text-white">
                Définir un nouveau mot de passe
              </h2>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
                Choisissez un nouveau mot de passe d'au moins 8 caractères pour sécuriser l'accès à votre établissement.
              </p>
            </div>

            <div className="relative">
              <Input
                label="Nouveau mot de passe"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Au moins 8 caractères"
                required
                minLength={8}
                autoComplete="new-password"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-[34px] text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                title={showPassword ? 'Masquer' : 'Afficher'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            <div className="relative">
              <Input
                label="Confirmer le nouveau mot de passe"
                type={showConfirmPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Retapez votre mot de passe"
                required
                minLength={8}
                autoComplete="new-password"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute right-3 top-[34px] text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                title={showConfirmPassword ? 'Masquer' : 'Afficher'}
              >
                {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            {error && (
              <div className="flex items-center gap-2 rounded-md bg-red-50 p-3 text-xs text-red-600 dark:bg-red-950/40 dark:text-red-400 border border-red-200 dark:border-red-900">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <Button
              type="submit"
              className="w-full bg-brand-600 hover:bg-brand-700 text-white font-bold flex items-center justify-center gap-2"
              loading={loading}
            >
              <Lock className="h-4 w-4" />
              <span>Valider le nouveau mot de passe</span>
            </Button>

            <div className="text-center pt-2">
              <Link
                to="/login"
                className="text-xs font-semibold text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
              >
                Retour à la page de connexion
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
