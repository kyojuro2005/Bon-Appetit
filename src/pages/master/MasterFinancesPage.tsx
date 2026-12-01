import { useEffect, useMemo, useState } from 'react'
import {
  Wallet,
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  Search,
  RefreshCw,
  Send,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react'
import {
  fetchMasterOrderPayments,
  fetchMasterSubscriptionPayments,
  type MasterOrderPayment,
  type MasterSubscriptionPayment,
} from '@/services/api'
import { retryPendingOrderPayouts } from '@/services/saspay'
import { cn, formatPrice } from '@/lib/utils'

const MIN_PAYOUT_XOF = 2500

export function MasterFinancesPage() {
  const [orderPayments, setOrderPayments] = useState<MasterOrderPayment[]>([])
  const [subPayments, setSubPayments] = useState<MasterSubscriptionPayment[]>([])
  const [loading, setLoading] = useState(true)
  const [retryingPayouts, setRetryingPayouts] = useState(false)
  const [retryFeedback, setRetryFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null)
  const [activeTab, setActiveTab] = useState<'orders' | 'subscriptions'>('orders')
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')

  const loadFinances = async () => {
    setLoading(true)
    try {
      const [orders, subs] = await Promise.all([
        fetchMasterOrderPayments(),
        fetchMasterSubscriptionPayments(),
      ])
      setOrderPayments(orders)
      setSubPayments(subs)
    } finally {
      setLoading(false)
    }
  }

  const handleRetryPayouts = async () => {
    setRetryingPayouts(true)
    setRetryFeedback(null)
    try {
      const res = await retryPendingOrderPayouts()
      await loadFinances()
      if (res.processedBatches === 0) {
        setRetryFeedback({
          type: 'success',
          message:
            res.skippedBelowThresholdCount > 0
              ? `Aucun lot >= 2 500 FCFA à envoyer (${res.skippedBelowThresholdCount} restaurant(s) encore sous le seuil).`
              : 'Aucun décaissement en attente ou en échec à relancer.',
        })
      } else if (res.failedCount > 0) {
        setRetryFeedback({
          type: 'error',
          message: `${res.successCount} lot(s) viré(s), ${res.failedCount} échec(s)${res.lastError ? ` : ${res.lastError}` : '.'}`,
        })
      } else {
        setRetryFeedback({
          type: 'success',
          message: `${res.successCount} lot(s) cumulé(s) envoyé(s) avec succès via SasPay.`,
        })
      }
    } catch (err: any) {
      setRetryFeedback({
        type: 'error',
        message: err?.message || 'Erreur lors de la relance des décaissements.',
      })
    } finally {
      setRetryingPayouts(false)
    }
  }

  useEffect(() => {
    loadFinances()
  }, [])

  const kpis = useMemo(() => {
    const totalSubs = subPayments
      .filter((p) => p.status === 'SUCCESS')
      .reduce((s, p) => s + (parseFloat(p.amount) || 0), 0)
    const totalOrders = orderPayments
      .filter((p) => p.status === 'SUCCESS')
      .reduce((s, p) => s + (parseFloat(p.amount) || 0), 0)
    const totalPayoutSuccess = orderPayments
      .filter((p) => p.status === 'SUCCESS' && p.payout_status === 'SUCCESS')
      .reduce((s, p) => s + (parseFloat(p.net_amount || p.amount) || 0), 0)
    const totalQueued = orderPayments
      .filter((p) => p.status === 'SUCCESS' && p.payout_status === 'QUEUED')
      .reduce((s, p) => s + (parseFloat(p.net_amount || p.amount) || 0), 0)
    return { totalSubs, totalOrders, totalPayoutSuccess, totalQueued }
  }, [subPayments, orderPayments])

  // Per-restaurant QUEUED accumulation toward 2 500 FCFA
  const queuedByRestaurant = useMemo(() => {
    const map = new Map<string, { name: string; total: number; count: number; phone: string | null }>()
    for (const p of orderPayments) {
      if (p.status !== 'SUCCESS' || p.payout_status !== 'QUEUED') continue
      const existing = map.get(p.restaurant_id) || {
        name: p.restaurants?.name || 'Restaurant',
        total: 0,
        count: 0,
        phone: p.recipient_phone,
      }
      existing.total += parseFloat(p.net_amount || p.amount) || 0
      existing.count += 1
      map.set(p.restaurant_id, existing)
    }
    return Array.from(map.entries()).map(([id, info]) => ({ id, ...info }))
  }, [orderPayments])

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return orderPayments.filter((p) => {
      if (
        q &&
        !(p.restaurants?.name || '').toLowerCase().includes(q) &&
        !(p.recipient_phone || '').toLowerCase().includes(q) &&
        !(p.payout_batch_id || '').toLowerCase().includes(q)
      ) {
        return false
      }
      if (statusFilter !== 'all') {
        return p.payout_status === statusFilter || p.status === statusFilter
      }
      return true
    })
  }, [orderPayments, searchQuery, statusFilter])

  const filteredSubs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return subPayments.filter((p) => {
      if (
        q &&
        !(p.restaurants?.name || '').toLowerCase().includes(q) &&
        !p.plan.toLowerCase().includes(q)
      ) {
        return false
      }
      if (statusFilter !== 'all') return p.status === statusFilter
      return true
    })
  }, [subPayments, searchQuery, statusFilter])

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-white">
            Finances & Décaissements SasPay
          </h1>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Suivi des encaissements SaaS, commandes clients et lots cumulatifs (dès 2 500 FCFA).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleRetryPayouts}
            disabled={retryingPayouts || loading}
            className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-brand-700 disabled:opacity-50"
          >
            <Send className={cn('h-3.5 w-3.5', retryingPayouts && 'animate-pulse')} />
            {retryingPayouts ? 'Envoi en cours...' : 'Relancer les payouts'}
          </button>

          <button
            onClick={loadFinances}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-full border border-[#EADBCE] bg-white px-4 py-2 text-xs font-semibold text-stone-700 transition-colors hover:border-brand-600 hover:text-brand-600 dark:border-[#2C2622] dark:bg-[#1A1715] dark:text-stone-200"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
            Actualiser
          </button>
        </div>
      </div>

      {retryFeedback && (
        <div
          className={cn(
            'flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold',
            retryFeedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-emerald-300'
              : 'border-red-200 bg-red-50 text-red-700 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-300'
          )}
        >
          {retryFeedback.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{retryFeedback.message}</span>
        </div>
      )}

      {/* 4 KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl bg-[#1C1917] p-5 text-white shadow-sm dark:border dark:border-[#2C2622] dark:bg-[#1A1715]">
          <div className="flex items-center justify-between">
            <span className="text-xs text-stone-300">Revenus SaaS encaissés</span>
            <Wallet className="h-4 w-4 text-brand-400" />
          </div>
          <p className="mt-2 text-2xl font-bold">{formatPrice(kpis.totalSubs)}</p>
          <p className="mt-1 text-[11px] text-stone-400">Abonnements validés</p>
        </div>

        <div className="rounded-2xl border border-[#EADBCE] bg-white p-5 dark:border-[#2C2622] dark:bg-[#1A1715]">
          <div className="flex items-center justify-between">
            <span className="text-xs text-stone-500 dark:text-stone-400">Encaissements Clients</span>
            <ArrowDownLeft className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-stone-900 dark:text-white">
            {formatPrice(kpis.totalOrders)}
          </p>
          <p className="mt-1 text-[11px] text-stone-500 dark:text-stone-400">Total payé via SasPay</p>
        </div>

        <div className="rounded-2xl border border-[#EADBCE] bg-white p-5 dark:border-[#2C2622] dark:bg-[#1A1715]">
          <div className="flex items-center justify-between">
            <span className="text-xs text-stone-500 dark:text-stone-400">Payouts reversés</span>
            <ArrowUpRight className="h-4 w-4 text-brand-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-stone-900 dark:text-white">
            {formatPrice(kpis.totalPayoutSuccess)}
          </p>
          <p className="mt-1 text-[11px] text-stone-500 dark:text-stone-400">Transférés aux restaurants</p>
        </div>

        <div className="rounded-2xl border border-[#EADBCE] bg-white p-5 dark:border-[#2C2622] dark:bg-[#1A1715]">
          <div className="flex items-center justify-between">
            <span className="text-xs text-stone-500 dark:text-stone-400">En file (&lt; 2 500 F)</span>
            <Clock className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-600">{formatPrice(kpis.totalQueued)}</p>
          <p className="mt-1 text-[11px] text-stone-500 dark:text-stone-400">
            {queuedByRestaurant.length} restaurant(s) en cumul
          </p>
        </div>
      </div>

      {/* Cumulative Queue Progress per Restaurant */}
      {queuedByRestaurant.length > 0 && (
        <div className="rounded-2xl border border-[#EADBCE] bg-white p-5 dark:border-[#2C2622] dark:bg-[#1A1715]">
          <h2 className="text-sm font-bold text-stone-900 dark:text-white">
            Cumul en attente par restaurant (seuil {formatPrice(MIN_PAYOUT_XOF)})
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {queuedByRestaurant.map((item) => {
              const pct = Math.min(100, Math.round((item.total / MIN_PAYOUT_XOF) * 100))
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-[#EADBCE] bg-[#FAF6F1] p-3.5 dark:border-[#2C2622] dark:bg-[#12100E]"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-stone-900 dark:text-white">{item.name}</span>
                    <span className="font-semibold text-brand-600">{formatPrice(item.total)}</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-stone-500 dark:text-stone-400">
                    {item.count} commande(s) - {item.phone || 'Sans numéro'}
                  </p>
                  <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#EADBCE] dark:bg-[#2C2622]">
                    <div
                      style={{ width: `${pct}%` }}
                      className="h-full rounded-full bg-brand-600 transition-all"
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Tabs + Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#EADBCE] bg-white p-4 dark:border-[#2C2622] dark:bg-[#1A1715] lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setActiveTab('orders')
              setStatusFilter('all')
            }}
            className={cn(
              'rounded-xl px-4 py-2 text-xs font-semibold transition-colors',
              activeTab === 'orders'
                ? 'bg-brand-600 text-white'
                : 'bg-[#FAF6F1] text-stone-600 dark:bg-[#12100E] dark:text-stone-300'
            )}
          >
            Commandes & Payouts ({orderPayments.length})
          </button>
          <button
            onClick={() => {
              setActiveTab('subscriptions')
              setStatusFilter('all')
            }}
            className={cn(
              'rounded-xl px-4 py-2 text-xs font-semibold transition-colors',
              activeTab === 'subscriptions'
                ? 'bg-brand-600 text-white'
                : 'bg-[#FAF6F1] text-stone-600 dark:bg-[#12100E] dark:text-stone-300'
            )}
          >
            Abonnements SaaS ({subPayments.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-56 sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Restaurant, téléphone, lot..."
              className="w-full rounded-xl border border-[#EADBCE] bg-[#FAF6F1] py-2 pl-9 pr-3 text-xs text-stone-800 placeholder:text-stone-400 focus:border-brand-600 focus:outline-none dark:border-[#2C2622] dark:bg-[#12100E] dark:text-stone-100"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-[#EADBCE] bg-[#FAF6F1] px-3 py-2 text-xs font-semibold text-stone-700 focus:border-brand-600 focus:outline-none dark:border-[#2C2622] dark:bg-[#12100E] dark:text-stone-200"
          >
            <option value="all">Tous statuts</option>
            <option value="SUCCESS">SUCCESS</option>
            {activeTab === 'orders' && <option value="QUEUED">QUEUED</option>}
            <option value="PENDING">PENDING</option>
            <option value="FAILED">FAILED</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-[#EADBCE] bg-white dark:border-[#2C2622] dark:bg-[#1A1715]">
        <div className="overflow-x-auto">
          {activeTab === 'orders' ? (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#EADBCE] bg-[#FAF6F1]/70 text-[10px] font-semibold uppercase tracking-wider text-stone-500 dark:border-[#2C2622] dark:bg-[#12100E] dark:text-stone-400">
                <tr>
                  <th className="px-5 py-3.5">Restaurant</th>
                  <th className="px-5 py-3.5">Destinataire</th>
                  <th className="px-5 py-3.5">Montant</th>
                  <th className="px-5 py-3.5">Encaissement</th>
                  <th className="px-5 py-3.5">Payout</th>
                  <th className="px-5 py-3.5">Lot / Note</th>
                  <th className="px-5 py-3.5">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EADBCE]/60 dark:divide-[#2C2622]">
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-8 text-center text-stone-500">
                      Aucune transaction commande trouvée.
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((p) => (
                    <tr key={p.id} className="hover:bg-[#FAF6F1]/50 dark:hover:bg-[#12100E]/40">
                      <td className="px-5 py-3.5 font-semibold text-stone-900 dark:text-white">
                        {p.restaurants?.name || 'Restaurant'}
                      </td>
                      <td className="px-5 py-3.5 text-stone-600 dark:text-stone-300">
                        {p.recipient_phone || '-'}
                        {p.recipient_method ? (
                          <span className="ml-1.5 text-[10px] text-stone-400">
                            ({p.recipient_method})
                          </span>
                        ) : null}
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-stone-900 dark:text-white">
                        {formatPrice(parseFloat(p.amount) || 0)}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={cn(
                            'inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-semibold',
                            p.status === 'SUCCESS'
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                              : p.status === 'PENDING'
                              ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400'
                              : 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400'
                          )}
                        >
                          {p.status}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={cn(
                            'inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-semibold',
                            p.payout_status === 'SUCCESS'
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                              : p.payout_status === 'QUEUED'
                              ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400'
                              : p.payout_status === 'PROCESSING'
                              ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400'
                              : p.payout_status === 'FAILED'
                              ? 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400'
                              : 'bg-stone-100 text-stone-600 dark:bg-[#2C2622] dark:text-stone-300'
                          )}
                        >
                          {p.payout_status}
                        </span>
                      </td>
                      <td className="max-w-[200px] truncate px-5 py-3.5 text-[11px] text-stone-500 dark:text-stone-400">
                        {p.payout_error
                          ? p.payout_error
                          : p.payout_batch_id
                          ? `Lot ${p.payout_batch_id.slice(0, 8)}`
                          : '-'}
                      </td>
                      <td className="px-5 py-3.5 text-stone-500 dark:text-stone-400">
                        {new Date(p.created_at).toLocaleDateString('fr-FR', {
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
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#EADBCE] bg-[#FAF6F1]/70 text-[10px] font-semibold uppercase tracking-wider text-stone-500 dark:border-[#2C2622] dark:bg-[#12100E] dark:text-stone-400">
                <tr>
                  <th className="px-5 py-3.5">Restaurant</th>
                  <th className="px-5 py-3.5">Formule</th>
                  <th className="px-5 py-3.5">Réseau</th>
                  <th className="px-5 py-3.5">Montant</th>
                  <th className="px-5 py-3.5">Statut</th>
                  <th className="px-5 py-3.5">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EADBCE]/60 dark:divide-[#2C2622]">
                {filteredSubs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-stone-500">
                      Aucun paiement d'abonnement trouvé.
                    </td>
                  </tr>
                ) : (
                  filteredSubs.map((p) => (
                    <tr key={p.id} className="hover:bg-[#FAF6F1]/50 dark:hover:bg-[#12100E]/40">
                      <td className="px-5 py-3.5 font-semibold text-stone-900 dark:text-white">
                        {p.restaurants?.name || 'Restaurant'}
                      </td>
                      <td className="px-5 py-3.5 capitalize text-stone-700 dark:text-stone-300">
                        {p.plan === 'monthly'
                          ? 'Mensuel'
                          : p.plan === 'quarterly'
                          ? 'Trimestriel'
                          : 'Annuel'}
                      </td>
                      <td className="px-5 py-3.5 text-stone-500 dark:text-stone-400">
                        {p.network || p.flow}
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-stone-900 dark:text-white">
                        {formatPrice(parseFloat(p.amount) || 0)}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={cn(
                            'inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-semibold',
                            p.status === 'SUCCESS'
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                              : p.status === 'PENDING'
                              ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400'
                              : 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400'
                          )}
                        >
                          {p.status}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-stone-500 dark:text-stone-400">
                        {new Date(p.created_at).toLocaleDateString('fr-FR', {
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
          )}
        </div>
      </div>
    </div>
  )
}
