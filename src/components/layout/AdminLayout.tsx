import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import {
  LayoutDashboard,
  ShoppingBag,
  BarChart3,
  UtensilsCrossed,
  History,
  Settings,
  Bell,
  AlertOctagon,
  Truck,
  AlertTriangle,
  Lock,
  Zap,
  LogOut,
  CreditCard,
  X,
  ShieldCheck,
} from 'lucide-react'
import { cn, formatDateTime, formatPrice } from '@/lib/utils'
import { useAuthStore } from '@/stores/authStore'
import { useTranslation } from '@/i18n/translations'
import { LanguageSelector } from '@/components/ui/LanguageSelector'
import { Button } from '@/components/ui/Button'
import { PaymentModal } from '@/components/payment/PaymentModal'
import {
  SubscriptionPlansGrid,
  type PaidSubscriptionPlan,
} from '@/components/subscription/SubscriptionPlansGrid'
import { PwaInstallPrompt } from '@/components/pwa/PwaInstallPrompt'
import { config } from '@/config'
import { fetchNotifications, fetchRestaurantByOwner, signOut } from '@/services/api'
import { AppLogo } from '@/components/ui/AppLogo'
import { soundNotifier } from '@/lib/audio'
import { SUBSCRIPTION_PLANS_CONFIG } from '@/types'

export function AdminLayout() {
  const restaurant = useAuthStore((s) => s.restaurant)
  const setRestaurant = useAuthStore((s) => s.setRestaurant)
  const setUser = useAuthStore((s) => s.setUser)
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [unreadCount, setUnreadCount] = useState(0)

  // Gestion du renouvellement & sursis silencieux (14j + 2j)
  const [renewModalOpen, setRenewModalOpen] = useState(false)
  const [selectedRenewPlan, setSelectedRenewPlan] = useState<PaidSubscriptionPlan>('quarterly')
  const [trialPromptDismissed, setTrialPromptDismissed] = useState(false)

  useEffect(() => {
    if (!restaurant) return
    fetchNotifications(restaurant.id).then((notifs) => {
      setUnreadCount(notifs.filter((n) => !n.is_read).length)
    })
  }, [restaurant])

  // Calculs du cycle de vie de l'abonnement (14j d'essai + 2j de sursis silencieux = 16j max)
  const now = new Date()
  const endsAt = restaurant?.subscription_ends_at ? new Date(restaurant.subscription_ends_at) : null
  const effectiveGraceEndsAt = endsAt
    ? new Date(endsAt.getTime() + 2 * 24 * 60 * 60 * 1000)
    : null

  const daysRemaining = endsAt ? Math.ceil((endsAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)) : 999

  const isInSilentGrace = Boolean(
    endsAt && now > endsAt && effectiveGraceEndsAt && now <= effectiveGraceEndsAt
  )
  const isAccountSuspended = Boolean(
    (effectiveGraceEndsAt && now > effectiveGraceEndsAt) ||
      restaurant?.subscription_status === 'suspended' ||
      restaurant?.subscription_status === 'expired'
  )
  const isWarningJ5 = Boolean(
    endsAt && daysRemaining <= 5 && daysRemaining > 0 && !isInSilentGrace && !isAccountSuspended
  )
  const showImperativePrompt = (isInSilentGrace && !trialPromptDismissed) || isAccountSuspended

  const handleRenewSuccess = async () => {
    if (!restaurant) return
    const updated = await fetchRestaurantByOwner(restaurant.owner_id)
    if (updated) {
      setRestaurant(updated)
      soundNotifier.playActionSuccessSound()
      setRenewModalOpen(false)
    }
  }

  const handleLogout = async () => {
    await signOut()
    setUser(null)
    setRestaurant(null)
    navigate('/login')
  }

  const navItems = [
    { to: '/admin', icon: LayoutDashboard, label: t.nav.dashboard, end: true },
    { to: '/admin/orders', icon: ShoppingBag, label: t.nav.orders },
    { to: '/admin/menu', icon: UtensilsCrossed, label: t.nav.menu },
    { to: '/admin/history', icon: History, label: t.nav.history },
    { to: '/admin/analytics', icon: BarChart3, label: 'Analyse' },
    {
      to: '/admin/notifications',
      icon: Bell,
      label: t.nav.notifications,
      badge: unreadCount > 0 ? unreadCount : undefined,
    },
    { to: '/admin/delivery', icon: Truck, label: t.nav.delivery, soonBadge: true },
    { to: '/admin/pricing', icon: CreditCard, label: t.nav.pricing },
    { to: '/admin/settings', icon: Settings, label: t.nav.settings },
  ]

  const mobileNavItems = [
    { to: '/admin', icon: LayoutDashboard, label: t.nav.dashboard, end: true },
    { to: '/admin/orders', icon: ShoppingBag, label: t.nav.orders },
    { to: '/admin/menu', icon: UtensilsCrossed, label: t.nav.menu },
    {
      to: '/admin/notifications',
      icon: Bell,
      label: t.nav.notifications,
      badge: unreadCount > 0 ? unreadCount : undefined,
    },
    { to: '/admin/settings', icon: Settings, label: t.nav.settings },
  ]

  return (
    <div className="flex min-h-screen lg:h-screen lg:overflow-hidden flex-col lg:flex-row overflow-x-hidden bg-white dark:bg-[#12100E] text-stone-900 dark:text-stone-100">
      {/* Sidebar Desktop figée (et scrollable indépendamment si petit écran) */}
      {!isAccountSuspended && (
        <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:h-full lg:overflow-y-auto lg:border-r lg:border-gray-200 lg:bg-white lg:dark:border-[#2C2622] lg:dark:bg-[#1A1715]">
        {/* Logo / Nom */}
        <div className="flex items-center gap-3 border-b border-gray-100 px-4 py-4 dark:border-[#2C2622]">
          {restaurant?.logo_url ? (
            <>
              <img
                src={restaurant.logo_url}
                alt="Logo"
                className="h-9 w-9 rounded-xl object-cover border border-gray-200 dark:border-[#333]"
              />
              <div className="leading-tight">
                <p className="text-sm font-bold tracking-tight">{config.app.name}</p>
                <p className="max-w-[160px] truncate text-xs text-gray-500 dark:text-gray-400">
                  {restaurant.name}
                </p>
              </div>
            </>
          ) : (
            <AppLogo subtitle={restaurant?.name || 'Mon Restaurant'} />
          )}
        </div>

        {/* Rappel Abonnement compact dans la sidebar */}
        {restaurant && (
          <div className="mx-3 my-2 rounded-lg bg-gray-50 p-2.5 text-xs border border-gray-200 dark:bg-[#201C18] dark:border-[#2C2622]">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-bold text-gray-500">
                {restaurant.subscription_plan === 'trial' ? 'Essai Gratuit' : 'Formule Active'}
              </span>
              <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${
                isAccountSuspended
                  ? 'bg-red-100 text-red-700'
                  : isInSilentGrace
                  ? 'bg-amber-100 text-amber-700'
                  : 'bg-emerald-100 text-emerald-700'
              }`}>
                {isAccountSuspended || isInSilentGrace ? 'Expiré' : `${daysRemaining}j`}
              </span>
            </div>
            {endsAt && (
              <p className="text-[10px] text-gray-400 mt-1">
                Échéance : {formatDateTime(endsAt.toISOString()).split(' ')[0]}
              </p>
            )}
          </div>
        )}

        {/* Navigation */}
        <nav className="flex-1 space-y-0.5 p-3">
          {navItems.map(({ to, icon: Icon, label, end, badge, soonBadge }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-brand-600 text-white'
                    : 'text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-[#1c1c1c]'
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="flex-1">{label}</span>
                  {badge !== undefined && (
                    <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${isActive ? 'bg-white/20 text-white' : 'bg-brand-600 text-white'}`}>
                      {badge}
                    </span>
                  )}
                  {soonBadge && (
                    <span className={`rounded px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider ${isActive ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-500 dark:bg-[#262626] dark:text-gray-400'}`}>
                      Bientôt
                    </span>
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Pied de sidebar : Sélecteur de langue */}
        <div className="border-t border-gray-100 p-3 dark:border-[#2C2622] flex items-center justify-between">
          <span className="text-xs text-gray-500 font-medium">{t.clientSettings.select_language}</span>
          <LanguageSelector variant="compact" />
        </div>
        </aside>
      )}

      {/* Zone de contenu principale (scroll indépendant à droite) */}
      <div className="flex flex-1 min-w-0 flex-col lg:h-full lg:overflow-y-auto pb-20 lg:pb-0 bg-white dark:bg-[#12100E]">
        {/* Barre de navigation rapide Mobile & Tablette pour accéder à tous les onglets (dont Tarifs, Analyse, Historique) */}
        {!isAccountSuspended && (
          <div className="lg:hidden flex items-center gap-1.5 overflow-x-auto border-b border-gray-100 bg-white px-3 py-2 dark:border-[#2C2622] dark:bg-[#1A1715]">
            {navItems.map(({ to, icon: Icon, label, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn(
                    'flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors',
                    isActive
                      ? 'bg-brand-600 text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-[#262626] dark:text-gray-300'
                  )
                }
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{label}</span>
              </NavLink>
            ))}
          </div>
        )}
        {/* BANDEAU SUSPENSION ADMINISTRATIVE */}
        {restaurant && !restaurant.is_active && (
          <div className="border-b border-red-300 bg-red-600 p-4 text-white dark:border-red-900">
            <div className="mx-auto flex max-w-5xl items-start gap-3">
              <AlertOctagon className="h-5 w-5 shrink-0 mt-0.5" />
              <div>
                <h3 className="font-bold text-sm">Votre compte restaurant a été suspendu par l'administration</h3>
                <p className="mt-0.5 text-xs text-red-100">
                  Motif : {restaurant.suspension_reason || 'Suspension administrative en cours de régularisation.'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* BANDEAU ALERTE J-5 (ÉCHÉANCE PROCHE) */}
        {isWarningJ5 && (
          <div className="border-b border-amber-300 bg-amber-500 p-3 text-white">
            <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  <strong>Alerte abonnement :</strong> Votre formule se termine dans{' '}
                  <strong>{daysRemaining} jour{daysRemaining > 1 ? 's' : ''}</strong> (le {endsAt ? endsAt.toLocaleDateString('fr-FR') : ''}). Renouvelez dès maintenant pour garantir la continuité de votre service.
                </span>
              </div>
              <button
                onClick={() => setRenewModalOpen(true)}
                className="bg-white text-amber-900 px-3 py-1 rounded font-bold hover:bg-amber-50 shrink-0"
              >
                Renouveler
              </button>
            </div>
          </div>
        )}

        {/* ÉCRAN DE SUSPENSION TOTALE (APRÈS 16 JOURS) : PLUS RIEN D'AUTRE NE MARCHE */}
        {isAccountSuspended ? (
          <div className="flex-1 flex items-center justify-center p-4 sm:p-8 bg-white dark:bg-[#12100E]">
            <div className="max-w-4xl w-full rounded-2xl border border-gray-200 bg-white p-6 sm:p-8 dark:border-[#2C2622] dark:bg-[#1A1715] shadow-sm space-y-6">
              <div className="text-center space-y-3">
                <div className="h-14 w-14 rounded-2xl bg-red-100 text-red-600 dark:bg-red-950/40 dark:text-red-400 flex items-center justify-center mx-auto">
                  <Lock className="h-7 w-7" />
                </div>
                <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">
                  Votre compte a été suspendu.
                </h2>
                <p className="text-sm font-medium text-gray-600 dark:text-gray-300">
                  Veuillez choisir un abonnement.
                </p>
              </div>

              <SubscriptionPlansGrid
                selectedPlan={selectedRenewPlan}
                onSelectPlan={setSelectedRenewPlan}
                onSubscribe={(plan) => {
                  setSelectedRenewPlan(plan)
                  setRenewModalOpen(true)
                }}
                actionLabel="Choisir cet abonnement"
              />

              <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-gray-100 dark:border-[#2C2622]">
                <Button variant="ghost" onClick={handleLogout} className="text-xs text-gray-500 flex items-center gap-1.5">
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Se déconnecter</span>
                </Button>

                <Button
                  onClick={() => setRenewModalOpen(true)}
                  className="w-full sm:w-auto bg-brand-600 hover:bg-brand-700 text-white font-bold py-2.5 px-6"
                >
                  <Zap className="h-4 w-4 mr-1.5" />
                  <span>
                    Activer {SUBSCRIPTION_PLANS_CONFIG[selectedRenewPlan].name} (
                    {formatPrice(SUBSCRIPTION_PLANS_CONFIG[selectedRenewPlan].price)})
                  </span>
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <main className="flex-1">
            <Outlet />
          </main>
        )}
      </div>

      {/* PAGE IMPÉRATIVE DE FIN D'ESSAI (JOURS 14 À 16) AVEC CROIX DE FERMETURE SILENCIEUSE */}
      {showImperativePrompt && !isAccountSuspended && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-white/95 backdrop-blur-xs dark:bg-[#12100E]/95 flex items-center justify-center p-4 sm:p-8">
          <div className="relative max-w-4xl w-full rounded-2xl border border-gray-200 bg-white p-6 sm:p-8 dark:border-[#2C2622] dark:bg-[#1A1715] shadow-xl space-y-6 my-auto">
            <button
              type="button"
              onClick={() => setTrialPromptDismissed(true)}
              aria-label="Fermer"
              className="absolute top-4 right-4 rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-[#262626] dark:hover:text-gray-200 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="text-center space-y-2 pr-6 pl-6">
              <div className="h-12 w-12 rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-950/40 dark:text-brand-400 flex items-center justify-center mx-auto">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">
                {restaurant?.subscription_plan === 'trial'
                  ? "Votre période d'essai de 14 jours est terminée"
                  : "Votre abonnement est arrivé à échéance"}
              </h2>
              <p className="text-sm text-gray-600 dark:text-gray-300 max-w-lg mx-auto">
                Veuillez choisir un abonnement pour continuer à gérer votre établissement{' '}
                <strong>{restaurant?.name}</strong> sans interruption.
              </p>
            </div>

            <SubscriptionPlansGrid
              selectedPlan={selectedRenewPlan}
              onSelectPlan={setSelectedRenewPlan}
              onSubscribe={(plan) => {
                setSelectedRenewPlan(plan)
                setRenewModalOpen(true)
              }}
              actionLabel="Choisir cet abonnement"
            />

            <div className="pt-2 flex justify-end border-t border-gray-100 dark:border-[#2C2622]">
              <Button
                onClick={() => setRenewModalOpen(true)}
                className="w-full sm:w-auto bg-brand-600 hover:bg-brand-700 text-white font-bold py-2.5 px-6"
              >
                <Zap className="h-4 w-4 mr-1.5" />
                <span>
                  Souscrire ({SUBSCRIPTION_PLANS_CONFIG[selectedRenewPlan].name} -{' '}
                  {formatPrice(SUBSCRIPTION_PLANS_CONFIG[selectedRenewPlan].price)})
                </span>
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Navigation Mobile (masquée si compte suspendu) */}
      {!isAccountSuspended && (
        <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-gray-200 bg-white safe-bottom lg:hidden dark:border-[#2C2622] dark:bg-[#1A1715]">
        <div className="flex justify-around px-2 py-2">
          {mobileNavItems.map(({ to, icon: Icon, label, end, badge }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'relative flex flex-col items-center gap-0.5 px-3 py-1 text-[10px] font-medium transition-colors',
                  isActive ? 'text-brand-600' : 'text-gray-500 dark:text-gray-400'
                )
              }
            >
              <div className="relative">
                <Icon className="h-5 w-5" />
                {badge !== undefined && (
                  <span className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-brand-600 text-[9px] font-bold text-white">
                    {badge > 9 ? '9+' : badge}
                  </span>
                )}
              </div>
              <span>{label}</span>
            </NavLink>
          ))}
        </div>
        </nav>
      )}

      {/* INVITE D'INSTALLATION PWA APRÈS CRÉATION DE COMPTE */}
      {!isAccountSuspended && <PwaInstallPrompt />}

      {/* MODAL DE RENOUVELLEMENT DE L'ABONNEMENT */}
      <PaymentModal
        open={renewModalOpen}
        onClose={() => setRenewModalOpen(false)}
        totalAmount={SUBSCRIPTION_PLANS_CONFIG[selectedRenewPlan].price}
        restaurantName={`Abonnement Bon Appétit : ${SUBSCRIPTION_PLANS_CONFIG[selectedRenewPlan].name}`}
        defaultPhone={restaurant?.payment_phone_primary || restaurant?.owner_phone || ''}
        defaultCustomerName={restaurant?.owner_name || restaurant?.name || ''}
        subscriptionContext={
          restaurant ? { restaurantId: restaurant.id, plan: selectedRenewPlan } : undefined
        }
        onPaymentSuccess={() => {
          handleRenewSuccess()
        }}
      />
    </div>
  )
}

export function AdminPageHeader({
  title,
  subtitle,
  action,
}: {
  title: string
  subtitle?: string
  action?: React.ReactNode
}) {
  return (
    <header className="sticky top-0 z-20 border-b border-gray-100 bg-white/95 backdrop-blur-xs px-4 py-4 dark:border-[#2C2622] dark:bg-[#1A1715]/95 lg:px-8 flex items-center justify-between gap-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-stone-900 dark:text-white">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-stone-500 dark:text-stone-400">{subtitle}</p>}
      </div>
      <div className="flex items-center gap-2">
        {action}
        <LanguageSelector variant="compact" />
      </div>
    </header>
  )
}
