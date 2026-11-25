import { Navigate, Route, Routes } from 'react-router-dom'
import { AdminLayout } from '@/components/layout/AdminLayout'
import { MasterLayout } from '@/components/layout/MasterLayout'
import { ClientLayout } from '@/components/layout/ClientLayout'
import { LoginPage, ProtectedRoute, MasterProtectedRoute } from '@/pages/auth/LoginPage'
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage'
import { MasterDashboardPage } from '@/pages/master/MasterDashboardPage'
import { MasterSettingsPage } from '@/pages/master/MasterSettingsPage'
import { DashboardPage } from '@/pages/admin/DashboardPage'
import { OrdersPage } from '@/pages/admin/OrdersPage'
import { AnalyticsPage } from '@/pages/admin/AnalyticsPage'
import { MenuPage } from '@/pages/admin/MenuPage'
import { HistoryPage } from '@/pages/admin/HistoryPage'
import { SettingsPage } from '@/pages/admin/SettingsPage'
import { NotificationsPage } from '@/pages/admin/NotificationsPage'
import { DeliveryPage } from '@/pages/admin/DeliveryPage'
import { ClientMenuPage } from '@/pages/client/ClientMenuPage'
import { ClientCartPage } from '@/pages/client/ClientCartPage'
import { ClientOrdersPage } from '@/pages/client/ClientOrdersPage'
import { ClientNotificationsPage } from '@/pages/client/ClientNotificationsPage'
import { ClientSettingsPage } from '@/pages/client/ClientSettingsPage'
import { useAuthStore } from '@/stores/authStore'

export function AppRoutes() {
  const user = useAuthStore((s) => s.user)
  const isMaster = useAuthStore((s) => s.isMaster)

  return (
    <Routes>
      {/* Route unique de connexion / inscription */}
      <Route
        path="/login"
        element={
          user ? (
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
        <Route index element={<MasterDashboardPage />} />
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
      </Route>

      {/* Vue Client PWA (4 onglets + Panier) */}
      <Route path="/client/:slug" element={<ClientLayout />}>
        <Route index element={<ClientMenuPage />} />
        <Route path="cart" element={<ClientCartPage />} />
        <Route path="notifications" element={<ClientNotificationsPage />} />
        <Route path="orders" element={<ClientOrdersPage />} />
        <Route path="settings" element={<ClientSettingsPage />} />
      </Route>

      {/* Fallback */}
      <Route
        path="*"
        element={
          <Navigate
            to={user ? (isMaster ? '/master' : '/admin') : '/login'}
            replace
          />
        }
      />
    </Routes>
  )
}
