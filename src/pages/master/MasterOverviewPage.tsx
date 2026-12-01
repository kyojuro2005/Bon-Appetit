import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Search,
  RefreshCw,
  TrendingUp,
  Store,
  Clock,
  Wallet,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Calendar,
} from 'lucide-react'
import {
  fetchMasterRestaurants,
  fetchMasterSubscriptionPayments,
  fetchMasterOrderPayments,
  type MasterSubscriptionPayment,
  type MasterOrderPayment,
} from '@/services/api'
import type { Restaurant } from '@/types'
import { cn, formatPrice } from '@/lib/utils'

type PeriodFilter = 'day' | 'week' | 'month' | 'year'

const PERIOD_LABELS: Record<PeriodFilter, string> = {
  day: 'Jour',
  week: 'Semaine',
  month: 'Mois',
  year: 'Année',
}

function getPeriodStart(period: PeriodFilter, now: Date): Date {
  const start = new Date(now)
  if (period === 'day') {
    start.setHours(0, 0, 0, 0)
  } else if (period === 'week') {
    start.setDate(start.getDate() - 6)
    start.setHours(0, 0, 0, 0)
  } else if (period === 'month') {
    start.setDate(start.getDate() - 29)
    start.setHours(0, 0, 0, 0)
  } else {
    start.setMonth(start.getMonth() - 5, 1)
    start.setHours(0, 0, 0, 0)
  }
  return start
}

export function MasterOverviewPage() {
  const [restaurants, setRestaurants] = useState<Restaurant[]>([])
  const [subPayments, setSubPayments] = useState<MasterSubscriptionPayment[]>([])
  const [orderPayments, setOrderPayments] = useState<MasterOrderPayment[]>([])
  const [loading, setLoading] = useState(true)
  const [period, setPeriod] = useState<PeriodFilter>('month')
  const [searchQuery, setSearchQuery] = useState('')
  const [calendarOffset, setCalendarOffset] = useState(0)

  const loadAll = async () => {
    setLoading(true)
    try {
      const [rests, subs, orders] = await Promise.all([
        fetchMasterRestaurants(),
        fetchMasterSubscriptionPayments(),
        fetchMasterOrderPayments(),
      ])
      setRestaurants(rests)
      setSubPayments(subs)
      setOrderPayments(orders)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAll()
  }, [])

  const now = useMemo(() => new Date(), [])
  const periodStart = useMemo(() => getPeriodStart(period, now), [period, now])

  // KPIs
  const saasRevenue = useMemo(() => {
    return subPayments
      .filter((p) => p.status === 'SUCCESS' && new Date(p.created_at) >= periodStart)
      .reduce((sum, p) => sum + (parseFloat(p.amount) || 0), 0)
  }, [subPayments, periodStart])

  const saasSuccessCount = useMemo(
    () => subPayments.filter((p) => p.status === 'SUCCESS' && new Date(p.created_at) >= periodStart).length,
    [subPayments, periodStart]
  )

  const orderVolume = useMemo(() => {
    return orderPayments
      .filter((p) => p.status === 'SUCCESS' && new Date(p.created_at) >= periodStart)
      .reduce((sum, p) => sum + (parseFloat(p.amount) || 0), 0)
  }, [orderPayments, periodStart])

  const queuedPayoutTotal = useMemo(() => {
    return orderPayments
      .filter((p) => p.status === 'SUCCESS' && p.payout_status === 'QUEUED')
      .reduce((sum, p) => sum + (parseFloat(p.net_amount || p.amount) || 0), 0)
  }, [orderPayments])

  const activeCount = restaurants.filter((r) => r.is_active).length
  const totalCount = restaurants.length
  const activePct = totalCount > 0 ? Math.round((activeCount / totalCount) * 100) : 0
  const trialCount = restaurants.filter((r) => r.subscription_status === 'trial').length

  const expiringSoonList = useMemo(() => {
    return restaurants
      .filter((r) => {
        if (!r.subscription_ends_at) return false
        const diffDays = Math.ceil(
          (new Date(r.subscription_ends_at).getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
        )
        return diffDays <= 5
      })
      .sort((a, b) => {
        const ta = a.subscription_ends_at ? new Date(a.subscription_ends_at).getTime() : 0
        const tb = b.subscription_ends_at ? new Date(b.subscription_ends_at).getTime() : 0
        return ta - tb
      })
  }, [restaurants, now])

  // Bar Chart Buckets
  const chartBuckets = useMemo(() => {
    const buckets: { label: string; saas: number; orders: number }[] = []

    if (period === 'day') {
      const ranges = [
        { label: '00h-06h', start: 0, end: 6 },
        { label: '06h-10h', start: 6, end: 10 },
        { label: '10h-14h', start: 10, end: 14 },
        { label: '14h-18h', start: 14, end: 18 },
        { label: '18h-22h', start: 18, end: 22 },
        { label: '22h-00h', start: 22, end: 24 },
      ]
      for (const r of ranges) {
        const saas = subPayments
          .filter((p) => {
            if (p.status !== 'SUCCESS') return false
            const d = new Date(p.created_at)
            return d >= periodStart && d.getHours() >= r.start && d.getHours() < r.end
          })
          .reduce((s, p) => s + (parseFloat(p.amount) || 0), 0)
        const orders = orderPayments
          .filter((p) => {
            if (p.status !== 'SUCCESS') return false
            const d = new Date(p.created_at)
            return d >= periodStart && d.getHours() >= r.start && d.getHours() < r.end
          })
          .reduce((s, p) => s + (parseFloat(p.amount) || 0), 0)
        buckets.push({ label: r.label, saas, orders })
      }
    } else if (period === 'week') {
      const days = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam']
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now)
        d.setDate(d.getDate() - i)
        const dayStr = d.toISOString().slice(0, 10)
        const saas = subPayments
          .filter((p) => p.status === 'SUCCESS' && p.created_at.slice(0, 10) === dayStr)
          .reduce((s, p) => s + (parseFloat(p.amount) || 0), 0)
        const orders = orderPayments
          .filter((p) => p.status === 'SUCCESS' && p.created_at.slice(0, 10) === dayStr)
          .reduce((s, p) => s + (parseFloat(p.amount) || 0), 0)
        buckets.push({ label: `${days[d.getDay()]} ${d.getDate()}`, saas, orders })
      }
    } else if (period === 'month') {
      for (let w = 4; w >= 0; w--) {
        const end = new Date(now)
        end.setDate(end.getDate() - w * 6)
        end.setHours(23, 59, 59, 999)
        const start = new Date(end)
        start.setDate(start.getDate() - 5)
        start.setHours(0, 0, 0, 0)
        const saas = subPayments
          .filter((p) => {
            if (p.status !== 'SUCCESS') return false
            const d = new Date(p.created_at)
            return d >= start && d <= end
          })
          .reduce((s, p) => s + (parseFloat(p.amount) || 0), 0)
        const orders = orderPayments
          .filter((p) => {
            if (p.status !== 'SUCCESS') return false
            const d = new Date(p.created_at)
            return d >= start && d <= end
          })
          .reduce((s, p) => s + (parseFloat(p.amount) || 0), 0)
        buckets.push({
          label: `${start.getDate()}/${start.getMonth() + 1}`,
          saas,
          orders,
        })
      }
    } else {
      const months = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc']
      for (let m = 5; m >= 0; m--) {
        const d = new Date(now.getFullYear(), now.getMonth() - m, 1)
        const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
        const saas = subPayments
          .filter((p) => p.status === 'SUCCESS' && p.created_at.startsWith(ym))
          .reduce((s, p) => s + (parseFloat(p.amount) || 0), 0)
        const orders = orderPayments
          .filter((p) => p.status === 'SUCCESS' && p.created_at.startsWith(ym))
          .reduce((s, p) => s + (parseFloat(p.amount) || 0), 0)
        buckets.push({ label: months[d.getMonth()], saas, orders })
      }
    }

    return buckets
  }, [period, subPayments, orderPayments, now, periodStart])

  const maxChartValue = useMemo(() => {
    const max = Math.max(...chartBuckets.map((b) => Math.max(b.saas, b.orders)), 1)
    return max
  }, [chartBuckets])

  // 5-day calendar strip
  const calendarDays = useMemo(() => {
    const dayNames = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam']
    const items = []
    for (let i = -2; i <= 2; i++) {
      const d = new Date(now)
      d.setDate(d.getDate() + i + calendarOffset * 5)
      items.push({
        label: dayNames[d.getDay()],
        num: d.getDate(),
        isToday: d.toDateString() === now.toDateString(),
      })
    }
    return items
  }, [now, calendarOffset])

  // Combined recent transactions
  const recentTransactions = useMemo(() => {
    const subs = subPayments.map((p) => ({
      id: `sub-${p.id}`,
      type: 'Abonnement' as const,
      detail:
        p.plan === 'monthly'
          ? 'Formule Mensuelle'
          : p.plan === 'quarterly'
          ? 'Formule Trimestrielle'
          : 'Formule Annuelle',
      restaurantName: p.restaurants?.name || 'Restaurant',
      amount: parseFloat(p.amount) || 0,
      status: p.status,
      payoutStatus: null as string | null,
      createdAt: p.created_at,
    }))
    const orders = orderPayments.map((p) => ({
      id: `ord-${p.id}`,
      type: 'Commande SasPay' as const,
      detail: p.recipient_phone || 'Client QR',
      restaurantName: p.restaurants?.name || 'Restaurant',
      amount: parseFloat(p.amount) || 0,
      status: p.status,
      payoutStatus: p.payout_status,
      createdAt: p.created_at,
    }))
    const q = searchQuery.trim().toLowerCase()
    return [...subs, ...orders]
      .filter((t) => {
        if (!q) return true
        return (
          t.restaurantName.toLowerCase().includes(q) ||
          t.type.toLowerCase().includes(q) ||
          t.detail.toLowerCase().includes(q)
        )
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 8)
  }, [subPayments, orderPayments, searchQuery])

  const monthTitle = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(now)

  return (
    <div className="space-y-6">
      {/* Top Bar: Title + Search + Period Pills */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-white">
            Tableau de bord
          </h1>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Supervision globale de la plateforme, revenus SaaS et flux SasPay.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:w-60 sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher un restaurant..."
              className="w-full rounded-full border border-[#EADBCE] bg-white py-2 pl-9 pr-3 text-xs text-stone-800 placeholder:text-stone-400 focus:border-brand-600 focus:outline-none dark:border-[#2C2622] dark:bg-[#1A1715] dark:text-stone-100"
            />
          </div>

          <div className="flex items-center rounded-full border border-[#EADBCE] bg-white p-1 dark:border-[#2C2622] dark:bg-[#1A1715]">
            {(['day', 'week', 'month', 'year'] as PeriodFilter[]).map((key) => (
              <button
                key={key}
                onClick={() => setPeriod(key)}
                className={cn(
                  'rounded-full px-3 py-1 text-xs font-semibold transition-colors',
                  period === key
                    ? 'bg-brand-600 text-white'
                    : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-white'
                )}
              >
                {PERIOD_LABELS[key]}
              </button>
            ))}
          </div>

          <button
            onClick={loadAll}
            disabled={loading}
            aria-label="Actualiser les données"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#EADBCE] bg-white text-stone-600 transition-colors hover:border-brand-600 hover:text-brand-600 dark:border-[#2C2622] dark:bg-[#1A1715] dark:text-stone-300"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
          </button>
        </div>
      </div>

      {/* 4 KPI Cards (First card highlighted in dark espresso) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* KPI 1: Primary Dark Card */}
        <div className="rounded-2xl bg-[#1C1917] p-5 text-white shadow-sm dark:border dark:border-[#2C2622] dark:bg-[#1A1715]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-stone-300">Revenus SaaS</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-600/20 text-brand-400">
              <TrendingUp className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-bold tracking-tight">
            {formatPrice(saasRevenue)}
          </p>
          <p className="mt-2 text-[11px] text-stone-400">
            <span className="font-semibold text-emerald-400">{saasSuccessCount}</span> paiement(s) validé(s) ({PERIOD_LABELS[period].toLowerCase()})
          </p>
        </div>

        {/* KPI 2 */}
        <div className="rounded-2xl border border-[#EADBCE] bg-white p-5 shadow-xs dark:border-[#2C2622] dark:bg-[#1A1715]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-stone-500 dark:text-stone-400">
              Restaurants actifs
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FAF6F1] text-brand-600 dark:bg-[#12100E]">
              <Store className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-bold tracking-tight text-stone-900 dark:text-white">
            {activeCount} <span className="text-sm font-normal text-stone-400">/ {totalCount}</span>
          </p>
          <p className="mt-2 text-[11px] text-stone-500 dark:text-stone-400">
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">{activePct}%</span> de la flotte opérationnelle
          </p>
        </div>

        {/* KPI 3 */}
        <div className="rounded-2xl border border-[#EADBCE] bg-white p-5 shadow-xs dark:border-[#2C2622] dark:bg-[#1A1715]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-stone-500 dark:text-stone-400">
              Essais & Échéances
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FAF6F1] text-amber-600 dark:bg-[#12100E]">
              <Clock className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-bold tracking-tight text-stone-900 dark:text-white">
            {trialCount}
          </p>
          <p className="mt-2 text-[11px] text-stone-500 dark:text-stone-400">
            <span className="font-semibold text-brand-600">{expiringSoonList.length}</span> expiration(s) proche(s)
          </p>
        </div>

        {/* KPI 4 */}
        <div className="rounded-2xl border border-[#EADBCE] bg-white p-5 shadow-xs dark:border-[#2C2622] dark:bg-[#1A1715]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-stone-500 dark:text-stone-400">
              Volume Clients SasPay
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FAF6F1] text-stone-700 dark:bg-[#12100E] dark:text-stone-300">
              <Wallet className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-bold tracking-tight text-stone-900 dark:text-white">
            {formatPrice(orderVolume)}
          </p>
          <p className="mt-2 text-[11px] text-stone-500 dark:text-stone-400">
            En file Payout : <span className="font-semibold text-stone-800 dark:text-stone-200">{formatPrice(queuedPayoutTotal)}</span>
          </p>
        </div>
      </div>

      {/* Middle Section: Chart (8 cols) + Calendar & Fleet Health (4 cols) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Revenue Bar Chart */}
        <div className="rounded-2xl border border-[#EADBCE] bg-white p-5 shadow-xs dark:border-[#2C2622] dark:bg-[#1A1715] lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-stone-900 dark:text-white">
                Activité financière ({PERIOD_LABELS[period]})
              </h2>
              <p className="text-[11px] text-stone-500 dark:text-stone-400">
                Comparatif des encaissements SaaS et commandes clients SasPay
              </p>
            </div>
            <div className="flex items-center gap-4 text-[11px] font-medium">
              <span className="flex items-center gap-1.5 text-stone-700 dark:text-stone-300">
                <span className="h-2.5 w-2.5 rounded-full bg-brand-600" />
                Abonnements SaaS
              </span>
              <span className="flex items-center gap-1.5 text-stone-700 dark:text-stone-300">
                <span className="h-2.5 w-2.5 rounded-full bg-[#D6CFC7] dark:bg-stone-600" />
                Commandes Clients
              </span>
              <Link
                to="/master/finances"
                className="flex h-7 w-7 items-center justify-center rounded-full border border-[#EADBCE] text-stone-600 hover:border-brand-600 hover:text-brand-600 dark:border-[#2C2622] dark:text-stone-300"
                title="Voir les finances"
              >
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <div className="mt-6 flex h-52 items-end gap-3 border-b border-[#EADBCE] pb-2 dark:border-[#2C2622]">
            {chartBuckets.map((bucket, idx) => {
              const saasHeight = Math.max(6, Math.round((bucket.saas / maxChartValue) * 100))
              const ordersHeight = Math.max(6, Math.round((bucket.orders / maxChartValue) * 100))
              return (
                <div key={idx} className="group flex flex-1 flex-col items-center gap-2">
                  <div className="flex h-40 w-full items-end justify-center gap-1.5">
                    <div
                      title={`SaaS : ${formatPrice(bucket.saas)}`}
                      style={{ height: `${bucket.saas > 0 ? saasHeight : 4}%` }}
                      className="w-4 rounded-t-lg bg-brand-600 transition-all group-hover:bg-brand-500 sm:w-5"
                    />
                    <div
                      title={`Clients : ${formatPrice(bucket.orders)}`}
                      style={{ height: `${bucket.orders > 0 ? ordersHeight : 4}%` }}
                      className="w-4 rounded-t-lg bg-[#D6CFC7] transition-all group-hover:bg-[#C0B6AA] dark:bg-stone-600 dark:group-hover:bg-stone-500 sm:w-5"
                    />
                  </div>
                  <span className="text-[10px] font-medium text-stone-500 dark:text-stone-400">
                    {bucket.label}
                  </span>
                </div>
              )
            })}
          </div>
        </div>

        {/* Right Column: Calendar Strip + Expirations + Growth Ring */}
        <div className="flex flex-col gap-4 lg:col-span-4">
          <div className="rounded-2xl border border-[#EADBCE] bg-white p-5 shadow-xs dark:border-[#2C2622] dark:bg-[#1A1715]">
            <div className="flex items-center justify-between">
              <button
                onClick={() => setCalendarOffset((v) => v - 1)}
                aria-label="Jours précédents"
                className="rounded-lg p-1 text-stone-500 hover:bg-[#FAF6F1] dark:hover:bg-[#12100E]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-xs font-bold capitalize text-stone-900 dark:text-white">
                {monthTitle}
              </span>
              <button
                onClick={() => setCalendarOffset((v) => v + 1)}
                aria-label="Jours suivants"
                className="rounded-lg p-1 text-stone-500 hover:bg-[#FAF6F1] dark:hover:bg-[#12100E]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-5 gap-1.5 text-center">
              {calendarDays.map((d, i) => (
                <div
                  key={i}
                  className={cn(
                    'flex flex-col items-center rounded-xl py-2 text-xs',
                    d.isToday
                      ? 'bg-brand-600 font-bold text-white shadow-xs'
                      : 'text-stone-600 dark:text-stone-400'
                  )}
                >
                  <span className="text-[10px] opacity-80">{d.label}</span>
                  <span className="mt-1 text-xs font-bold">{d.num}</span>
                </div>
              ))}
            </div>

            <div className="mt-4 border-t border-[#EADBCE] pt-3 dark:border-[#2C2622]">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-semibold text-stone-800 dark:text-stone-200">
                  <Calendar className="h-3.5 w-3.5 text-brand-600" />
                  Échéances J-5 / Sursis
                </span>
                <Link
                  to="/master/subscriptions"
                  className="text-[11px] font-semibold text-brand-600 hover:underline"
                >
                  Gérer
                </Link>
              </div>
              {expiringSoonList.length === 0 ? (
                <p className="mt-2 text-[11px] text-stone-500 dark:text-stone-400">
                  Aucune expiration urgente dans les 5 prochains jours.
                </p>
              ) : (
                <ul className="mt-2 space-y-1.5">
                  {expiringSoonList.slice(0, 3).map((r) => (
                    <li
                      key={r.id}
                      className="flex items-center justify-between rounded-lg bg-[#FAF6F1] px-2.5 py-1.5 text-[11px] dark:bg-[#12100E]"
                    >
                      <span className="truncate font-medium text-stone-800 dark:text-stone-200">
                        {r.name}
                      </span>
                      <span className="shrink-0 font-semibold text-brand-600">
                        {r.subscription_ends_at
                          ? new Date(r.subscription_ends_at).toLocaleDateString('fr-FR', {
                              day: '2-digit',
                              month: 'short',
                            })
                          : 'Expiré'}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Fleet Health Ring */}
          <div className="flex items-center justify-between rounded-2xl border border-[#EADBCE] bg-white p-5 shadow-xs dark:border-[#2C2622] dark:bg-[#1A1715]">
            <div>
              <p className="text-xs font-bold text-stone-900 dark:text-white">
                Santé de la flotte
              </p>
              <p className="mt-1 text-[11px] text-stone-500 dark:text-stone-400">
                {activeCount} actif(s) sur {totalCount} inscrit(s)
              </p>
              <Link
                to="/master/restaurants"
                className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-brand-600 hover:underline"
              >
                Voir les restaurants
                <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="relative flex h-16 w-16 items-center justify-center">
              <svg className="h-16 w-16 -rotate-90" viewBox="0 0 36 36">
                <circle
                  cx="18"
                  cy="18"
                  r="15"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3.5"
                  className="text-[#FAF6F1] dark:text-[#2C2622]"
                />
                <circle
                  cx="18"
                  cy="18"
                  r="15"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3.5"
                  strokeDasharray={`${activePct}, 100`}
                  strokeLinecap="round"
                  className="text-brand-600"
                />
              </svg>
              <span className="absolute text-xs font-bold text-stone-900 dark:text-white">
                {activePct}%
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Table: Recent Transactions */}
      <div className="rounded-2xl border border-[#EADBCE] bg-white shadow-xs dark:border-[#2C2622] dark:bg-[#1A1715]">
        <div className="flex items-center justify-between border-b border-[#EADBCE] px-5 py-4 dark:border-[#2C2622]">
          <div>
            <h2 className="text-sm font-bold text-stone-900 dark:text-white">
              Dernières transactions SasPay
            </h2>
            <p className="text-[11px] text-stone-500 dark:text-stone-400">
              Abonnements restaurants et commandes clients en temps réel
            </p>
          </div>
          <Link
            to="/master/finances"
            className="text-xs font-semibold text-brand-600 hover:underline"
          >
            Tout voir
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#EADBCE] bg-[#FAF6F1]/70 text-[10px] font-semibold uppercase tracking-wider text-stone-500 dark:border-[#2C2622] dark:bg-[#12100E] dark:text-stone-400">
              <tr>
                <th className="px-5 py-3">Restaurant</th>
                <th className="px-5 py-3">Type</th>
                <th className="px-5 py-3">Détail</th>
                <th className="px-5 py-3">Montant</th>
                <th className="px-5 py-3">Statut</th>
                <th className="px-5 py-3">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EADBCE]/60 dark:divide-[#2C2622]">
              {recentTransactions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-stone-500 dark:text-stone-400">
                    Aucune transaction enregistrée pour le moment.
                  </td>
                </tr>
              ) : (
                recentTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-[#FAF6F1]/50 dark:hover:bg-[#12100E]/50">
                    <td className="px-5 py-3 font-semibold text-stone-900 dark:text-white">
                      {tx.restaurantName}
                    </td>
                    <td className="px-5 py-3 text-stone-600 dark:text-stone-300">{tx.type}</td>
                    <td className="px-5 py-3 text-stone-500 dark:text-stone-400">{tx.detail}</td>
                    <td className="px-5 py-3 font-semibold text-stone-900 dark:text-white">
                      {formatPrice(tx.amount)}
                    </td>
                    <td className="px-5 py-3">
                      <span
                        className={cn(
                          'inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-semibold',
                          tx.status === 'SUCCESS'
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                            : tx.status === 'PENDING'
                            ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400'
                            : 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400'
                        )}
                      >
                        {tx.status}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-stone-500 dark:text-stone-400">
                      {new Date(tx.createdAt).toLocaleDateString('fr-FR', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
