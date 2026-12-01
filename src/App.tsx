import { useEffect } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AdminLayout } from '@/components/layout/AdminLayout'
import { MasterLayout } from '@/components/layout/MasterLayout'
import { ClientLayout } from '@/components/layout/ClientLayout'
import { LoginPage, ProtectedRoute, MasterProtectedRoute } from '@/pages/auth/LoginPage'
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage'
import { MasterOverviewPage } from '@/pages/master/MasterOverviewPage'
import { MasterDashboardPage } from '@/pages/master/MasterDashboardPage'
import { MasterSubscriptionsPage } from '@/pages/master/MasterSubscriptionsPage'
import { MasterFinancesPage } from '@/pages/master/MasterFinancesPage'
import { MasterSettingsPage } from '@/pages/master/MasterSettingsPage'
import { DashboardPage } from '@/pages/admin/DashboardPage'
import { OrdersPage } from '@/pages/admin/OrdersPage'
import { AnalyticsPage } from '@/pages/admin/AnalyticsPage'
import { MenuPage } from '@/pages/admin/MenuPage'
import { HistoryPage } from '@/pages/admin/HistoryPage'
import { SettingsPage } from '@/pages/admin/SettingsPage'
import { NotificationsPage } from '@/pages/admin/NotificationsPage'
import { DeliveryPage } from '@/pages/admin/DeliveryPage'
import { PricingPage } from '@/pages/admin/PricingPage'
import { ClientMenuPage } from '@/pages/client/ClientMenuPage'
import { ClientCartPage } from '@/pages/client/ClientCartPage'
import { ClientOrdersPage } from '@/pages/client/ClientOrdersPage'
import { ClientNotificationsPage } from '@/pages/client/ClientNotificationsPage'
import { ClientSettingsPage } from '@/pages/client/ClientSettingsPage'
import { useAuthStore } from '@/stores/authStore'
import { usePwaStore, type BeforeInstallPromptEvent } from '@/stores/pwaStore'

export function AppRoutes() {
  const user = useAuthStore((s) => s.user)
  const restaurant = useAuthStore((s) => s.restaurant)
  const isMaster = useAuthStore((s) => s.isMaster)
  const setDeferredPrompt = usePwaStore((s) => s.setDeferredPrompt)
  const setIsInstalled = usePwaStore((s) => s.setIsInstalled)

  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault()
      setDeferredPrompt(e as BeforeInstallPromptEvent)
    }
    const handleAppInstalled = () => {
      setDeferredPrompt(null)
      setIsInstalled(true)
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstall)
    window.addEventListener('appinstalled', handleAppInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall)
      window.removeEventListener('appinstalled', handleAppInstalled)
    }
  }, [setDeferredPrompt, setIsInstalled])

  return (
    <Routes>
      {/* Route unique de connexion / inscription */}
      <Route
        path="/login"
        element={
          user && (isMaster || restaurant) ? (
            isMaster ? <Navigate to="/master" replace /> : <Navigate to="/admin" replace />
          ) : (
            <LoginPage />
          )
        }
      />

      {/* Réinitialisation de mot de passe */}
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      {/* Redirection /master/login vers /login */}
      <Route path="/master/login" element={<Navigate to="/login" replace />} />

      {/* Espace Super Admin (Master) */}
      <Route
        path="/master"
        element={
          <MasterProtectedRoute>
            <MasterLayout />
          </MasterProtectedRoute>
        }
      >
        <Route index element={<MasterOverviewPage />} />
        <Route path="restaurants" element={<MasterDashboardPage />} />
        <Route path="subscriptions" element={<MasterSubscriptionsPage />} />
        <Route path="finances" element={<MasterFinancesPage />} />
        <Route path="settings" element={<MasterSettingsPage />} />
      </Route>

      {/* Espace Gestion Restaurant (Tenant) */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="orders" element={<OrdersPage />} />
        <Route path="analytics" element={<AnalyticsPage />} />
        <Route path="menu" element={<MenuPage />} />
        <Route path="history" element={<HistoryPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="account" element={<Navigate to="/admin/settings?section=account" replace />} />
        <Route path="delivery" element={<DeliveryPage />} />
        <Route path="pricing" element={<PricingPage />} />
      </Route>

      {/* Vue Client PWA (5 onglets + Panier) */}
      <Route path="/client/:slug" element={<ClientLayout />}>
        <Route index element={<ClientMenuPage />} />
        <Route path="cart" element={<ClientCartPage />} />
        <Route path="notifications" element={<ClientNotificationsPage />} />
        <Route path="orders" element={<ClientOrdersPage mode="orders" />} />
        <Route path="history" element={<ClientOrdersPage mode="history" />} />
        <Route path="settings" element={<ClientSettingsPage />} />
      </Route>

      {/* Fallback */}
      <Route
        path="*"
        element={
          <Navigate
            to={user ? (isMaster ? '/master' : restaurant ? '/admin' : '/login') : '/login'}
            replace
          />
        }
      />
    </Routes>
  )
}
