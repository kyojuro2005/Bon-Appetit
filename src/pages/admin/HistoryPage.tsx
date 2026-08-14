import { useEffect, useState } from 'react'
import { AdminPageHeader } from '@/components/layout/AdminLayout'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { useAuthStore } from '@/stores/authStore'
import { fetchOrders } from '@/services/api'
import { formatDateTime, formatPrice, exportOrdersToCSV } from '@/lib/utils'
import { StatusBadge } from '@/components/ui/StatusBadge'
import type { Order, OrderStatus } from '@/types'
import {
  ShoppingBag,
  TrendingUp,
  Calendar,
  Download,
  Search,
  Filter,
} from 'lucide-react'

type DateFilter = 'today' | '7days' | '30days' | 'all'

function isInRange(dateStr: string, filter: DateFilter): boolean {
  const date = new Date(dateStr)
  const now = new Date()

  if (filter === 'today') {
    return (
      date.getDate() === now.getDate() &&
      date.getMonth() === now.getMonth() &&
      date.getFullYear() === now.getFullYear()
    )
  }
  if (filter === '7days') {
    const cutoff = new Date(now)
    cutoff.setDate(cutoff.getDate() - 7)
    return date >= cutoff
  }
  if (filter === '30days') {
    const cutoff = new Date(now)
    cutoff.setDate(cutoff.getDate() - 30)
    return date >= cutoff
  }
  return true
}

export function HistoryPage() {
  const restaurant = useAuthStore((s) => s.restaurant)
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(false)
  const [dateFilter, setDateFilter] = useState<DateFilter>('7days')
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'all'>('all')
  const [searchQuery, setSearchQuery] = useState('')

  const loadOrders = async () => {
    if (!restaurant) return
    setLoading(true)
    const data = await fetchOrders(restaurant.id)
    setOrders(data)
    setLoading(false)
  }

  useEffect(() => {
    loadOrders()
  }, [restaurant])

  // Filtrage
  const filtered = orders.filter((order) => {
    const matchesDate = isInRange(order.created_at, dateFilter)
    const matchesStatus = statusFilter === 'all' || order.status === statusFilter
    const matchesSearch =
      !searchQuery ||
      order.customer_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      order.id.toLowerCase().includes(searchQuery.toLowerCase())
    return matchesDate && matchesStatus && matchesSearch
  })

  // Stats sur la période
  const totalRevenue = filtered
    .filter((o) => o.status === 'validated' || o.status === 'served')
    .reduce((sum, o) => sum + o.total_amount, 0)
  const avgOrder = filtered.length > 0 ? Math.round(totalRevenue / (filtered.filter(o => o.status === 'validated' || o.status === 'served').length || 1)) : 0

  const dateFilterOptions: { key: DateFilter; label: string }[] = [
    { key: 'today', label: "Aujourd'hui" },
    { key: '7days', label: '7 derniers jours' },
    { key: '30days', label: '30 derniers jours' },
    { key: 'all', label: 'Tout afficher' },
  ]

  const statusOptions: { key: OrderStatus | 'all'; label: string }[] = [
    { key: 'all', label: 'Tous statuts' },
    { key: 'pending', label: 'En attente' },
    { key: 'preparing', label: 'En préparation' },
    { key: 'ready', label: 'Prête' },
    { key: 'served', label: 'Servie' },
    { key: 'validated', label: 'Validée' },
    { key: 'reported', label: 'Signalée' },
  ]

  const handleExportCSV = () => {
    if (!restaurant) return
    exportOrdersToCSV(filtered, restaurant.name)
  }

  return (
    <div>
      <AdminPageHeader
        title="Historique des Commandes"
        subtitle="Consultez, recherchez et exportez vos commandes passées"
      />

      <div className="p-4 lg:p-8 space-y-6">
        {/* Cartes de statistiques rapides */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Card className="flex items-center gap-3">
            <div className="rounded-lg bg-brand-50 p-2 dark:bg-brand-950/30">
              <ShoppingBag className="h-5 w-5 text-brand-600 dark:text-brand-400" />
            </div>
            <div>
              <p className="text-xs text-gray-500">Total commandes</p>
              <p className="text-lg font-bold">{filtered.length}</p>
            </div>
          </Card>
          <Card className="flex items-center gap-3">
            <div className="rounded-lg bg-emerald-50 p-2 dark:bg-emerald-950/30">
              <TrendingUp className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div>
              <p className="text-xs text-gray-500">Revenus</p>
              <p className="text-sm font-bold">{formatPrice(totalRevenue)}</p>
            </div>
          </Card>
          <Card className="flex items-center gap-3 col-span-2 sm:col-span-1">
            <div className="rounded-lg bg-indigo-50 p-2 dark:bg-indigo-950/30">
              <Calendar className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
            </div>
            <div>
              <p className="text-xs text-gray-500">Panier moyen</p>
              <p className="text-sm font-bold">{formatPrice(avgOrder)}</p>
            </div>
          </Card>
        </div>

        {/* Filtres */}
        <div className="space-y-3">
          {/* Filtre période */}
          <div className="flex flex-wrap gap-2">
            {dateFilterOptions.map(({ key, label }) => (
              <button
                key={key}
                onClick={() => setDateFilter(key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  dateFilter === key
                    ? 'bg-brand-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-[#1c1c1c] dark:text-gray-300 dark:hover:bg-[#262626]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Recherche + filtre statut + export */}
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Rechercher par client ou ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-lg border border-gray-200 bg-white py-2 pl-9 pr-4 text-sm focus:border-brand-600 focus:outline-none dark:border-[#262626] dark:bg-[#141414] dark:text-white placeholder:text-gray-400"
              />
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <Filter className="h-4 w-4 text-gray-400 shrink-0" />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as OrderStatus | 'all')}
                className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 focus:border-brand-600 focus:outline-none dark:border-[#262626] dark:bg-[#141414] dark:text-white"
              >
                {statusOptions.map(({ key, label }) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <Button
              variant="secondary"
              onClick={handleExportCSV}
              disabled={filtered.length === 0}
              className="flex items-center gap-2 shrink-0"
            >
              <Download className="h-4 w-4" />
              <span>Export CSV</span>
            </Button>
          </div>
        </div>

        {/* Tableau des commandes */}
        {loading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-14 animate-pulse rounded-xl bg-gray-100 dark:bg-[#1c1c1c]" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-200 p-10 text-center dark:border-[#333]">
            <ShoppingBag className="mx-auto h-8 w-8 text-gray-400" />
            <p className="mt-2 text-sm font-medium text-gray-900 dark:text-white">
              Aucune commande trouvée
            </p>
            <p className="mt-1 text-xs text-gray-500">
              Essayez de modifier vos filtres ou d'élargir la période.
            </p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-gray-200 dark:border-[#262626]">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 dark:divide-[#262626]">
                <thead className="bg-gray-50 dark:bg-[#141414]">
                  <tr>
                    {['ID', 'Date & heure', 'Client', 'Plats', 'Montant', 'Statut'].map((h) => (
                      <th
                        key={h}
                        className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500 dark:text-gray-400"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white dark:divide-[#1c1c1c] dark:bg-[#0d0d0d]">
                  {filtered.map((order) => (
                    <tr key={order.id} className="hover:bg-gray-50 dark:hover:bg-[#141414] transition-colors">
                      <td className="px-4 py-3">
                        <span className="font-mono text-xs font-bold text-gray-500 bg-gray-100 dark:bg-[#202020] px-2 py-0.5 rounded">
                          #{order.id.slice(0, 6).toUpperCase()}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-700 dark:text-gray-300 whitespace-nowrap">
                        {formatDateTime(order.created_at)}
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-gray-900 dark:text-white">
                        {order.customer_name || <span className="text-gray-400 italic">Sur place</span>}
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-600 dark:text-gray-400">
                        {order.order_items?.length ?? 0} article{(order.order_items?.length ?? 0) > 1 ? 's' : ''}
                      </td>
                      <td className="px-4 py-3 text-xs font-bold text-brand-600 dark:text-brand-400 whitespace-nowrap">
                        {formatPrice(order.total_amount)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={order.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="border-t border-gray-200 bg-gray-50 px-4 py-2.5 text-xs text-gray-500 dark:border-[#262626] dark:bg-[#141414]">
              {filtered.length} commande{filtered.length > 1 ? 's' : ''} affichée{filtered.length > 1 ? 's' : ''}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
