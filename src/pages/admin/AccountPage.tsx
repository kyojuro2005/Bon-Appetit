import { LogOut, User, Mail } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { AdminPageHeader } from '@/components/layout/AdminLayout'
import { Card, CardTitle } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { useAuthStore } from '@/stores/authStore'
import { signOut } from '@/services/api'

export function AccountPage() {
  const navigate = useNavigate()
  const { user, restaurant, logout } = useAuthStore()

  const handleLogout = async () => {
    await signOut()
    logout()
    navigate('/login')
  }

  return (
    <div>
      <AdminPageHeader title="Compte" subtitle="Informations et déconnexion" />

      <div className="p-4 lg:p-8 space-y-6">
        <Card>
          <CardTitle>Profil</CardTitle>
          <div className="mt-4 space-y-3">
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-gray-200 bg-gray-50 text-gray-800 dark:border-[#2a2a2a] dark:bg-[#181818] dark:text-gray-200">
                <User className="h-5 w-5 stroke-[1.75]" />
              </div>
              <div>
                <p className="font-semibold text-gray-900 dark:text-white">{restaurant?.name || 'Restaurant'}</p>
                <p className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
                  <Mail className="h-3.5 w-3.5" />
                  {user?.email}
                </p>
              </div>
            </div>
          </div>
        </Card>

        <Card>
          <CardTitle>Déconnexion</CardTitle>
          <p className="mt-1 text-sm text-gray-500">
            Fermez votre session de gestion en toute sécurité.
          </p>
          <Button variant="danger" className="mt-4" onClick={handleLogout}>
            <LogOut className="h-4 w-4" />
            Se déconnecter
          </Button>
        </Card>
      </div>
    </div>
  )
}
