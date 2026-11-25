import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Shield, Lock, AlertCircle, ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { signIn } from '@/services/api'
import { useAuthStore } from '@/stores/authStore'
import { config } from '@/config'

export function MasterLoginPage() {
  const [email, setEmail] = useState<string>(config.master.email)
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  const { setUser } = useAuthStore()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (email.trim().toLowerCase() !== config.master.email.toLowerCase()) {
      setError(`Cet espace est strictement réservé au compte Master (${config.master.email}).`)
      return
    }

    setLoading(true)

    try {
      const { data, error: err } = await signIn(email.trim(), password)
      if (err) throw err

      if (data.user) {
        if (data.user.email?.toLowerCase() !== config.master.email.toLowerCase()) {
          setError('Compte non autorisé pour l\'espace Master.')
          return
        }
        setUser(data.user)
        navigate('/master')
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erreur de connexion'
      if (msg.includes('Invalid login credentials')) {
        setError('Mot de passe incorrect pour le compte Master.')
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
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-xl bg-brand-600 text-white font-bold">
            <Shield className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
            Connexion Master
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Espace Super Admin : {config.app.name}
          </p>
        </div>

        <div className="mb-6 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300">
          <Lock className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Cet espace de gestion global est réservé exclusivement au compte Super Admin plate-forme.
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Email Super Admin"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
          />

          <Input
            label="Mot de passe"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={6}
            autoComplete="current-password"
          />

          {error && (
            <div className="flex items-center gap-2 rounded-md bg-red-50 p-3 text-sm text-red-600 dark:bg-red-950/40 dark:text-red-400 border border-red-200 dark:border-red-900">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <Button type="submit" className="w-full bg-brand-600 hover:bg-brand-700 text-white" loading={loading}>
            Se connecter à l'espace Master
          </Button>
        </form>

        <div className="mt-6 border-t border-gray-100 pt-4 text-center dark:border-[#262626]">
          <button
            onClick={() => navigate('/login')}
            className="inline-flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Retour à l'espace Restaurant</span>
          </button>
        </div>
      </div>
    </div>
  )
}
