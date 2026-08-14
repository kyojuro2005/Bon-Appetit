import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Utensils, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { signIn, signUp } from '@/services/api'
import { useAuthStore } from '@/stores/authStore'
import { config } from '@/config'
import { hashPassword } from '@/lib/utils'
import { supabase } from '@/lib/supabase'

export function LoginPage() {
  const [isRegister, setIsRegister] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [restaurantName, setRestaurantName] = useState('')
  const [ownerName, setOwnerName] = useState('')
  const [ownerPhone, setOwnerPhone] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { setUser, setRestaurant } = useAuthStore()
  const navigate = useNavigate()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    const cleanEmail = email.trim().toLowerCase()
    const isMasterEmail = cleanEmail === config.master.email.toLowerCase()

    try {
      if (isRegister) {
        if (isMasterEmail) {
          // Inscription directe du compte Master sans création de restaurant
          const { data, error: err } = await supabase.auth.signUp({
            email: cleanEmail,
            password,
          })
          if (err) throw err
          if (data.user) {
            setUser(data.user)
            navigate('/master')
          }
        } else {
          // Inscription d'un nouveau restaurant
          const { data, error: err } = await signUp(
            cleanEmail,
            password,
            restaurantName.trim(),
            ownerName.trim(),
            ownerPhone.trim()
          )
          if (err) throw err
          if (data?.user) {
            setUser(data.user)
            if ('restaurant' in data && data.restaurant) {
              setRestaurant(data.restaurant)
            }
            navigate('/admin')
          }
        }
      } else {
        // Connexion
        const { data, error: err } = await signIn(cleanEmail, password)
        if (err) throw err
        if (data.user) {
          setUser(data.user)
          if (isMasterEmail) {
            navigate('/master')
          } else {
            navigate('/admin')
          }
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erreur de connexion'
      if (msg.includes('Email not confirmed')) {
        setError('Email non confirmé par Supabase Auth. Veuillez vérifier vos emails.')
      } else if (msg.includes('Invalid login credentials')) {
        setError('Email ou mot de passe incorrect.')
      } else if (msg.includes('User already registered')) {
        setError('Un compte existe déjà avec cette adresse email. Veuillez vous connecter.')
      } else {
        setError(msg)
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-white p-4 dark:bg-[#0d0d0d]">
      <div className="w-full max-w-md rounded-xl border border-gray-200 bg-white p-8 shadow-sm dark:border-[#262626] dark:bg-[#141414]">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-brand-600 text-white font-bold">
            <Utensils className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
            {config.app.name}
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {isRegister ? 'Créer un nouveau compte' : 'Connexion à votre espace'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {isRegister && email.trim().toLowerCase() !== config.master.email.toLowerCase() && (
            <>
              <Input
                label="Nom du restaurant"
                value={restaurantName}
                onChange={(e) => setRestaurantName(e.target.value)}
                placeholder="Ex: Saveurs de Lomé"
                required
              />
              <Input
                label="Nom du responsable"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="Ex: Koffi Mensah"
              />
              <Input
                label="Numéro de téléphone"
                type="tel"
                value={ownerPhone}
                onChange={(e) => setOwnerPhone(e.target.value)}
                placeholder="Ex: +228 90 12 34 56"
              />
            </>
          )}

          <Input
            label="Adresse email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Ex: contact@bonappetit.tg"
            required
            autoComplete="email"
          />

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

          {error && (
            <div className="flex items-center gap-2 rounded-md bg-red-50 p-3 text-xs text-red-600 dark:bg-red-950/40 dark:text-red-400 border border-red-200 dark:border-red-900">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <Button type="submit" className="w-full bg-brand-600 hover:bg-brand-700 text-white" loading={loading}>
            {isRegister ? 'Créer mon compte' : 'Se connecter'}
          </Button>
        </form>

        <div className="mt-5 border-t border-gray-100 pt-4 text-center dark:border-[#262626]">
          <button
            type="button"
            onClick={() => {
              setIsRegister(!isRegister)
              setError('')
            }}
            className="text-xs font-medium text-brand-600 hover:underline dark:text-brand-400"
          >
            {isRegister ? 'Déjà un compte ? Se connecter' : 'Nouveau ? Créer un compte'}
          </button>
        </div>
      </div>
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
          <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-brand-600 text-white font-bold">
            <Utensils className="h-5 w-5" />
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
