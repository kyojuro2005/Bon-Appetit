import { useEffect, useMemo, useState } from 'react'
import {
  CreditCard,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Search,
  RefreshCw,
  CalendarPlus,
} from 'lucide-react'
import {
  fetchMasterRestaurants,
  extendRestaurantSubscriptionByMaster,
} from '@/services/api'
import type { Restaurant } from '@/types'
import { SUBSCRIPTION_PLANS_CONFIG } from '@/types'
import { cn } from '@/lib/utils'

type SubFilter = 'all' | 'urgent' | 'trial' | 'paid' | 'expired'

export function MasterSubscriptionsPage() {
  const [restaurants, setRestaurants] = useState<Restaurant[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<SubFilter>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [extendingId, setExtendingId] = useState<string | null>(null)

  const loadData = async () => {
    setLoading(true)
    try {
      const data = await fetchMasterRestaurants()
      setRestaurants(data)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const now = new Date()

  const getLifecycleInfo = (r: Restaurant) => {
    const endsAt = r.subscription_ends_at ? new Date(r.subscription_ends_at) : null
    const daysLeft = endsAt
      ? Math.ceil((endsAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
      : null
    const isGrace = daysLeft !== null && daysLeft <= 0 && daysLeft >= -2
    const isExpired =
      (daysLeft !== null && daysLeft < -2) ||
      r.subscription_status === 'expired' ||
      r.subscription_status === 'suspended'
    const isWarning = daysLeft !== null && daysLeft > 0 && daysLeft <= 5
    const isUrgent = isGrace || isWarning || isExpired

    return { endsAt, daysLeft, isGrace, isExpired, isWarning, isUrgent }
  }

  const handleQuickExtend = async (restaurantId: string, days: number) => {
    setExtendingId(`${restaurantId}-${days}`)
    try {
      await extendRestaurantSubscriptionByMaster(restaurantId, days)
      await loadData()
    } finally {
      setExtendingId(null)
    }
  }

  const stats = useMemo(() => {
    let paid = 0
    let trial = 0
    let urgent = 0
    let expired = 0

    for (const r of restaurants) {
      const info = getLifecycleInfo(r)
      if (r.subscription_status === 'trial') trial++
      if (r.subscription_status === 'active' && r.subscription_plan !== 'trial') paid++
      if (info.isWarning || info.isGrace) urgent++
      if (info.isExpired) expired++
    }
    return { paid, trial, urgent, expired }
  }, [restaurants])

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return restaurants.filter((r) => {
      if (
        q &&
        !r.name.toLowerCase().includes(q) &&
        !(r.owner_email || '').toLowerCase().includes(q) &&
        !(r.owner_name || '').toLowerCase().includes(q)
      ) {
        return false
      }
      const info = getLifecycleInfo(r)
      if (filter === 'urgent') return info.isUrgent
      if (filter === 'trial') return r.subscription_status === 'trial'
      if (filter === 'paid') return r.subscription_status === 'active' && r.subscription_plan !== 'trial'
      if (filter === 'expired') return info.isExpired
      return true
    })
  }, [restaurants, filter, searchQuery])

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-white">
            Abonnements & Échéances
          </h1>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Suivi des essais 14 jours, sursis silencieux (J14-J16) et prolongations rapides.
          </p>
        </div>

        <button
          onClick={loadData}
          disabled={loading}
          className="inline-flex items-center gap-2 self-start rounded-full border border-[#EADBCE] bg-white px-4 py-2 text-xs font-semibold text-stone-700 transition-colors hover:border-brand-600 hover:text-brand-600 dark:border-[#2C2622] dark:bg-[#1A1715] dark:text-stone-200"
        >
          <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
          Actualiser
        </button>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl bg-[#1C1917] p-5 text-white shadow-sm dark:border dark:border-[#2C2622] dark:bg-[#1A1715]">
          <div className="flex items-center justify-between">
            <span className="text-xs text-stone-300">Formules payantes</span>
            <CreditCard className="h-4 w-4 text-brand-400" />
          </div>
          <p className="mt-2 text-2xl font-bold">{stats.paid}</p>
          <p className="mt-1 text-[11px] text-stone-400">Mensuel, Trimestriel ou Annuel</p>
        </div>

        <div className="rounded-2xl border border-[#EADBCE] bg-white p-5 dark:border-[#2C2622] dark:bg-[#1A1715]">
          <div className="flex items-center justify-between">
            <span className="text-xs text-stone-500 dark:text-stone-400">En essai 14j</span>
            <Clock className="h-4 w-4 text-blue-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-stone-900 dark:text-white">{stats.trial}</p>
          <p className="mt-1 text-[11px] text-stone-500 dark:text-stone-400">Essai découverte gratuit</p>
        </div>

        <div className="rounded-2xl border border-[#EADBCE] bg-white p-5 dark:border-[#2C2622] dark:bg-[#1A1715]">
          <div className="flex items-center justify-between">
            <span className="text-xs text-stone-500 dark:text-stone-400">Alerte J-5 / Sursis</span>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-600">{stats.urgent}</p>
          <p className="mt-1 text-[11px] text-stone-500 dark:text-stone-400">Renouvellement imminent</p>
        </div>

        <div className="rounded-2xl border border-[#EADBCE] bg-white p-5 dark:border-[#2C2622] dark:bg-[#1A1715]">
          <div className="flex items-center justify-between">
            <span className="text-xs text-stone-500 dark:text-stone-400">Expirés / Bloqués</span>
            <CheckCircle2 className="h-4 w-4 text-red-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-red-600">{stats.expired}</p>
          <p className="mt-1 text-[11px] text-stone-500 dark:text-stone-400">En attente de paiement</p>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#EADBCE] bg-white p-4 dark:border-[#2C2622] dark:bg-[#1A1715] md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1 md:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filtrer par restaurant, gérant ou email..."
            className="w-full rounded-xl border border-[#EADBCE] bg-[#FAF6F1] py-2 pl-9 pr-3 text-xs text-stone-800 placeholder:text-stone-400 focus:border-brand-600 focus:outline-none dark:border-[#2C2622] dark:bg-[#12100E] dark:text-stone-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: 'Tous' },
              { id: 'urgent', label: 'Urgents' },
              { id: 'trial', label: 'Essai' },
              { id: 'paid', label: 'Payants' },
              { id: 'expired', label: 'Expirés' },
            ] as { id: SubFilter; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={cn(
                'rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors',
                filter === tab.id
                  ? 'bg-brand-600 text-white'
                  : 'bg-[#FAF6F1] text-stone-600 hover:text-stone-900 dark:bg-[#12100E] dark:text-stone-300'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Subscriptions Table */}
      <div className="overflow-hidden rounded-2xl border border-[#EADBCE] bg-white dark:border-[#2C2622] dark:bg-[#1A1715]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#EADBCE] bg-[#FAF6F1]/70 text-[10px] font-semibold uppercase tracking-wider text-stone-500 dark:border-[#2C2622] dark:bg-[#12100E] dark:text-stone-400">
              <tr>
                <th className="px-5 py-3.5">Restaurant</th>
                <th className="px-5 py-3.5">Formule</th>
                <th className="px-5 py-3.5">Échéance</th>
                <th className="px-5 py-3.5">État cycle</th>
                <th className="px-5 py-3.5 text-right">Prolongation rapide</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EADBCE]/60 dark:divide-[#2C2622]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-stone-500 dark:text-stone-400">
                    Aucun restaurant ne correspond à ce filtre.
                  </td>
                </tr>
              ) : (
                filtered.map((r) => {
                  const info = getLifecycleInfo(r)
                  const planCfg =
                    SUBSCRIPTION_PLANS_CONFIG[
                      (r.subscription_plan || 'trial') as keyof typeof SUBSCRIPTION_PLANS_CONFIG
                    ] || SUBSCRIPTION_PLANS_CONFIG.trial

                  return (
                    <tr key={r.id} className="hover:bg-[#FAF6F1]/50 dark:hover:bg-[#12100E]/40">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-stone-900 dark:text-white">{r.name}</p>
                        <p className="text-[11px] text-stone-500 dark:text-stone-400">
                          {r.owner_email || r.owner_phone || r.slug}
                        </p>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="inline-flex rounded-lg bg-[#FAF6F1] px-2.5 py-1 text-[11px] font-semibold text-stone-800 dark:bg-[#12100E] dark:text-stone-200">
                          {planCfg.name}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-stone-600 dark:text-stone-300">
                        {info.endsAt
                          ? info.endsAt.toLocaleDateString('fr-FR', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })
                          : 'Non définie'}
                      </td>
                      <td className="px-5 py-3.5">
                        {info.isExpired ? (
                          <span className="inline-flex rounded-full bg-red-100 px-2.5 py-0.5 text-[10px] font-semibold text-red-700 dark:bg-red-950/40 dark:text-red-400">
                            Bloqué / Expiré
                          </span>
                        ) : info.isGrace ? (
                          <span className="inline-flex rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:bg-amber-950/40 dark:text-amber-400">
                            Sursis silencieux
                          </span>
                        ) : info.isWarning ? (
                          <span className="inline-flex rounded-full bg-orange-100 px-2.5 py-0.5 text-[10px] font-semibold text-brand-700 dark:bg-orange-950/40 dark:text-brand-400">
                            J-{info.daysLeft}
                          </span>
                        ) : (
                          <span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
                            {info.daysLeft !== null ? `${info.daysLeft} j restants` : 'Actif'}
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          {[14, 30, 90].map((days) => (
                            <button
                              key={days}
                              onClick={() => handleQuickExtend(r.id, days)}
                              disabled={extendingId !== null}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#EADBCE] bg-[#FAF6F1] px-2.5 py-1 text-[11px] font-semibold text-stone-700 transition-colors hover:border-brand-600 hover:bg-brand-600 hover:text-white disabled:opacity-50 dark:border-[#2C2622] dark:bg-[#12100E] dark:text-stone-200 dark:hover:bg-brand-600"
                            >
                              <CalendarPlus className="h-3 w-3" />
                              +{days}j
                            </button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
