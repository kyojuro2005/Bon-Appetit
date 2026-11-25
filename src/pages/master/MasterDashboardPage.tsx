import { useState, useEffect } from 'react'
import {
  Store,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Search,
  RefreshCw,
  Power,
  Trash2,
  Calendar,
  Phone,
  Mail,
  User,
  ShieldAlert,
  ExternalLink,
  Clock,
  CalendarPlus,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import {
  fetchMasterRestaurants,
  createRestaurantByMaster,
  toggleRestaurantActiveStatus,
  deleteRestaurantByMaster,
  extendRestaurantSubscriptionByMaster,
} from '@/services/api'
import type { Restaurant, SubscriptionStatus } from '@/types'
import { SUBSCRIPTION_STATUS_COLORS, SUBSCRIPTION_STATUS_LABELS, SUBSCRIPTION_PLANS_CONFIG } from '@/types'

export function MasterDashboardPage() {
  const [restaurants, setRestaurants] = useState<Restaurant[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended' | 'trial'>('all')

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [isSuspendModalOpen, setIsSuspendModalOpen] = useState(false)
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [isExtendModalOpen, setIsExtendModalOpen] = useState(false)
  const [restaurantToExtend, setRestaurantToExtend] = useState<Restaurant | null>(null)
  const [extendDays, setExtendDays] = useState<number>(30)
  const [extendLoading, setExtendLoading] = useState(false)
  const [selectedRestaurant, setSelectedRestaurant] = useState<Restaurant | null>(null)

  // Form states for Add Restaurant
  const [newRestName, setNewRestName] = useState('')
  const [newOwnerName, setNewOwnerName] = useState('')
  const [newOwnerPhone, setNewOwnerPhone] = useState('')
  const [newOwnerEmail, setNewOwnerEmail] = useState('')
  const [newOwnerPassword, setNewOwnerPassword] = useState('')
  const [newSubStatus, setNewSubStatus] = useState<SubscriptionStatus>('active')
  const [actionLoading, setActionLoading] = useState(false)
  const [actionError, setActionError] = useState('')

  // Mandatory Reason for Suspend / Delete
  const [mandatoryReason, setMandatoryReason] = useState('')

  const loadRestaurants = async () => {
    setLoading(true)
    try {
      const data = await fetchMasterRestaurants()
      setRestaurants(data)
    } catch (err) {
      console.error('Erreur chargement restaurants master:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadRestaurants()
  }, [])

  // Filtered restaurants
  const filteredRestaurants = restaurants.filter((r) => {
    const q = searchQuery.toLowerCase()
    const matchesSearch =
      r.name.toLowerCase().includes(q) ||
      (r.owner_name && r.owner_name.toLowerCase().includes(q)) ||
      (r.owner_email && r.owner_email.toLowerCase().includes(q)) ||
      (r.owner_phone && r.owner_phone.includes(q)) ||
      r.slug.toLowerCase().includes(q)

    if (!matchesSearch) return false

    if (statusFilter === 'active') return r.is_active
    if (statusFilter === 'suspended') return !r.is_active
    if (statusFilter === 'trial') return r.subscription_status === 'trial'

    return true
  })

  // Metrics
  const totalCount = restaurants.length
  const activeCount = restaurants.filter((r) => r.is_active).length
  const suspendedCount = restaurants.filter((r) => !r.is_active).length
  const trialCount = restaurants.filter((r) => r.subscription_status === 'trial').length

  // Handlers
  const handleAddRestaurant = async (e: React.FormEvent) => {
    e.preventDefault()
    setActionError('')
    if (!newRestName.trim()) {
      setActionError('Le nom du restaurant est obligatoire.')
      return
    }

    setActionLoading(true)
    try {
      const { error } = await createRestaurantByMaster({
        name: newRestName.trim(),
        ownerName: newOwnerName.trim(),
        ownerPhone: newOwnerPhone.trim(),
        ownerEmail: newOwnerEmail.trim(),
        password: newOwnerPassword.trim() || undefined,
        subscriptionStatus: newSubStatus,
      })

      if (error) throw error

      setIsAddModalOpen(false)
      setNewRestName('')
      setNewOwnerName('')
      setNewOwnerPhone('')
      setNewOwnerEmail('')
      setNewOwnerPassword('')
      await loadRestaurants()
    } catch (err: any) {
      setActionError(err.message || 'Erreur lors de la création du restaurant.')
    } finally {
      setActionLoading(false)
    }
  }

  const openSuspendModal = (restaurant: Restaurant) => {
    setSelectedRestaurant(restaurant)
    setMandatoryReason(restaurant.suspension_reason || '')
    setActionError('')
    setIsSuspendModalOpen(true)
  }

  const handleToggleStatus = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedRestaurant) return
    setActionError('')

    const willSuspend = selectedRestaurant.is_active
    if (willSuspend && !mandatoryReason.trim()) {
      setActionError('Le motif de suspension est obligatoire pour informer le restaurateur.')
      return
    }

    setActionLoading(true)
    try {
      const { error } = await toggleRestaurantActiveStatus(
        selectedRestaurant.id,
        !selectedRestaurant.is_active,
        mandatoryReason.trim()
      )
      if (error) throw error

      setIsSuspendModalOpen(false)
      setSelectedRestaurant(null)
      setMandatoryReason('')
      await loadRestaurants()
    } catch (err: any) {
      setActionError(err.message || 'Erreur lors de la mise à jour du statut.')
    } finally {
      setActionLoading(false)
    }
  }

  const openDeleteModal = (restaurant: Restaurant) => {
    setSelectedRestaurant(restaurant)
    setMandatoryReason('')
    setActionError('')
    setIsDeleteModalOpen(true)
  }

  const handleOpenExtendModal = (restaurant: Restaurant) => {
    setRestaurantToExtend(restaurant)
    setExtendDays(30)
    setIsExtendModalOpen(true)
  }

  const handleExtendSubscription = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!restaurantToExtend) return
    setExtendLoading(true)
    try {
      await extendRestaurantSubscriptionByMaster(restaurantToExtend.id, extendDays)
      setIsExtendModalOpen(false)
      setRestaurantToExtend(null)
      await loadRestaurants()
    } catch (err: any) {
      console.error('Erreur prolongation master:', err)
    } finally {
      setExtendLoading(false)
    }
  }

  const handleDeleteRestaurant = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedRestaurant) return
    setActionError('')

    if (!mandatoryReason.trim()) {
      setActionError('Veuillez renseigner le motif obligatoire de suppression.')
      return
    }

    setActionLoading(true)
    try {
      const { error } = await deleteRestaurantByMaster(selectedRestaurant.id)
      if (error) throw error

      setIsDeleteModalOpen(false)
      setSelectedRestaurant(null)
      setMandatoryReason('')
      await loadRestaurants()
    } catch (err: any) {
      setActionError(err.message || 'Erreur lors de la suppression.')
    } finally {
      setActionLoading(false)
    }
  }

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-gray-900 dark:text-white">
            Flotte Restaurants
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Supervision, gestion des accès et isolation multi-tenants.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={loadRestaurants}
            disabled={loading}
            className="flex items-center gap-1.5 text-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Actualiser</span>
          </Button>

          <Button
            size="sm"
            onClick={() => {
              setActionError('')
              setIsAddModalOpen(true)
            }}
            className="flex items-center gap-1.5 bg-brand-600 hover:bg-brand-700 text-white text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Nouveau restaurant</span>
          </Button>
        </div>
      </div>

      {/* Metrics Cards - Compact */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-lg border border-gray-200 bg-white p-3.5 dark:border-[#262626] dark:bg-[#141414]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase text-gray-500 dark:text-gray-400">
              Total inscrits
            </span>
            <Store className="h-4 w-4 text-gray-400" />
          </div>
          <p className="mt-1 text-xl font-bold text-gray-900 dark:text-white">{totalCount}</p>
        </div>

        <div className="rounded-lg border border-gray-200 bg-white p-3.5 dark:border-[#262626] dark:bg-[#141414]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase text-gray-500 dark:text-gray-400">
              Actifs
            </span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-1 text-xl font-bold text-emerald-600 dark:text-emerald-400">
            {activeCount}
          </p>
        </div>

        <div className="rounded-lg border border-gray-200 bg-white p-3.5 dark:border-[#262626] dark:bg-[#141414]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase text-gray-500 dark:text-gray-400">
              Suspendus
            </span>
            <AlertTriangle className="h-4 w-4 text-brand-600" />
          </div>
          <p className="mt-1 text-xl font-bold text-brand-600 dark:text-brand-400">
            {suspendedCount}
          </p>
        </div>

        <div className="rounded-lg border border-gray-200 bg-white p-3.5 dark:border-[#262626] dark:bg-[#141414]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase text-gray-500 dark:text-gray-400">
              Période d'essai
            </span>
            <Calendar className="h-4 w-4 text-blue-500" />
          </div>
          <p className="mt-1 text-xl font-bold text-blue-600 dark:text-blue-400">{trialCount}</p>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col gap-2 rounded-lg border border-gray-200 bg-white p-2.5 sm:flex-row sm:items-center sm:justify-between dark:border-[#262626] dark:bg-[#141414]">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Rechercher par nom, gérant, téléphone, email ou slug..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-md border border-gray-200 bg-gray-50 py-1.5 pl-8 pr-3 text-xs text-gray-900 placeholder-gray-400 focus:border-brand-600 focus:bg-white focus:outline-none dark:border-[#262626] dark:bg-[#0d0d0d] dark:text-white dark:placeholder-gray-500 dark:focus:border-brand-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              { key: 'all', label: 'Tous' },
              { key: 'active', label: 'Actifs' },
              { key: 'suspended', label: 'Suspendus' },
              { key: 'trial', label: 'Essai' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              onClick={() => setStatusFilter(tab.key)}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                statusFilter === tab.key
                  ? 'bg-brand-600 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-[#1c1c1c] dark:text-gray-300 dark:hover:bg-[#262626]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Restaurants Table - Compact & Fine */}
      <div className="overflow-hidden rounded-lg border border-gray-200 bg-white dark:border-[#262626] dark:bg-[#141414]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-gray-200 bg-gray-50 text-[11px] font-semibold uppercase text-gray-500 dark:border-[#262626] dark:bg-[#121212] dark:text-gray-400">
              <tr>
                <th className="px-3.5 py-2.5">Restaurant</th>
                <th className="px-3.5 py-2.5">Responsable & Contact</th>
                <th className="px-3.5 py-2.5">Abonnement</th>
                <th className="px-3.5 py-2.5">État</th>
                <th className="px-3.5 py-2.5">Date Inscription</th>
                <th className="px-3.5 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-[#202020]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-3.5 py-8 text-center text-gray-500">
                    <RefreshCw className="mx-auto h-5 w-5 animate-spin text-brand-600" />
                    <p className="mt-1 text-xs">Chargement de la flotte...</p>
                  </td>
                </tr>
              ) : filteredRestaurants.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3.5 py-8 text-center text-gray-500 dark:text-gray-400">
                    <Store className="mx-auto h-6 w-6 text-gray-400" />
                    <p className="mt-1 text-xs font-semibold">Aucun restaurant trouvé</p>
                    <p className="text-[11px] text-gray-400">
                      {searchQuery
                        ? 'Essayez de modifier votre terme de recherche.'
                        : 'Cliquez sur "Nouveau restaurant" pour en ajouter un manuellement.'}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredRestaurants.map((resto) => (
                  <tr
                    key={resto.id}
                    className="hover:bg-gray-50/70 dark:hover:bg-[#1a1a1a]/50 transition-colors"
                  >
                    {/* Restaurant Info */}
                    <td className="px-3.5 py-2.5">
                      <div className="font-semibold text-gray-900 dark:text-white">
                        {resto.name}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1 text-[11px] text-gray-500 dark:text-gray-400">
                        <span className="font-mono bg-gray-100 dark:bg-[#202020] px-1 py-0.2 rounded">
                          /{resto.slug}
                        </span>
                        <a
                          href={`/client/${resto.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:text-brand-600 dark:hover:text-brand-400 inline-flex items-center"
                          title="Voir menu client PWA"
                        >
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </td>

                    {/* Owner Contact */}
                    <td className="px-3.5 py-2.5">
                      <div className="space-y-0.5 text-[11px] text-gray-600 dark:text-gray-300">
                        {resto.owner_name ? (
                          <div className="flex items-center gap-1 font-medium text-gray-900 dark:text-white">
                            <User className="h-3 w-3 text-gray-400" />
                            <span>{resto.owner_name}</span>
                          </div>
                        ) : (
                          <div className="text-gray-400 italic">Non renseigné</div>
                        )}
                        {resto.owner_phone && (
                          <div className="flex items-center gap-1 text-gray-500 dark:text-gray-400">
                            <Phone className="h-3 w-3 text-gray-400" />
                            <span>{resto.owner_phone}</span>
                          </div>
                        )}
                        {resto.owner_email && (
                          <div className="flex items-center gap-1 text-gray-500 dark:text-gray-400">
                            <Mail className="h-3 w-3 text-gray-400" />
                            <span>{resto.owner_email}</span>
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Subscription Status & Expiry */}
                    <td className="px-3.5 py-2.5">
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`inline-flex items-center rounded px-2 py-0.5 text-[10px] font-semibold ${
                              SUBSCRIPTION_STATUS_COLORS[resto.subscription_status] ||
                              'bg-gray-100 text-gray-700'
                            }`}
                          >
                            {resto.subscription_plan
                              ? SUBSCRIPTION_PLANS_CONFIG[resto.subscription_plan]?.name || resto.subscription_plan
                              : SUBSCRIPTION_STATUS_LABELS[resto.subscription_status] || resto.subscription_status}
                          </span>

                          {/* Statut Alerte J-5 / Grâce / Expiré */}
                          {(() => {
                            if (!resto.subscription_ends_at) return null
                            const endsDate = new Date(resto.subscription_ends_at)
                            const now = new Date()
                            const daysLeft = Math.ceil((endsDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))

                            if (daysLeft < -3) {
                              return (
                                <span className="rounded bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300 px-1.5 py-0.2 text-[9px] font-bold">
                                  Bloqué Paywall
                                </span>
                              )
                            } else if (daysLeft <= 0) {
                              return (
                                <span className="rounded bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 px-1.5 py-0.2 text-[9px] font-bold">
                                  Grâce 3j
                                </span>
                              )
                            } else if (daysLeft <= 5) {
                              return (
                                <span className="rounded bg-yellow-100 text-yellow-800 dark:bg-yellow-950/60 dark:text-yellow-300 px-1.5 py-0.2 text-[9px] font-bold">
                                  Alerte J-{daysLeft}
                                </span>
                              )
                            }
                            return null
                          })()}
                        </div>

                        {resto.subscription_ends_at && (
                          <div className="flex items-center gap-1 text-[10px] text-gray-500 dark:text-gray-400">
                            <Clock className="h-2.5 w-2.5" />
                            <span>
                              Fin : {new Date(resto.subscription_ends_at).toLocaleDateString('fr-FR', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </span>
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Active / Suspended State */}
                    <td className="px-3.5 py-2.5">
                      {resto.is_active ? (
                        <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:border-emerald-900/40 dark:bg-emerald-950/40 dark:text-emerald-400">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                          Actif
                        </span>
                      ) : (
                        <div className="space-y-0.5">
                          <span className="inline-flex items-center gap-1 rounded border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-semibold text-red-700 dark:border-red-900/40 dark:bg-red-950/40 dark:text-red-400">
                            <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
                            Suspendu
                          </span>
                          {resto.suspension_reason && (
                            <p className="max-w-xs truncate text-[10px] text-red-600 dark:text-red-400" title={resto.suspension_reason}>
                              Motif: {resto.suspension_reason}
                            </p>
                          )}
                        </div>
                      )}
                    </td>

                    {/* Created Date */}
                    <td className="px-3.5 py-2.5 text-[11px] text-gray-500 dark:text-gray-400 whitespace-nowrap">
                      {new Date(resto.created_at).toLocaleDateString('fr-FR', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>

                    {/* Actions */}
                    <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => handleOpenExtendModal(resto)}
                          className="rounded p-1 text-xs text-brand-600 hover:bg-brand-50 dark:hover:bg-brand-950/30 transition-colors"
                          title="Prolonger l'abonnement (+30j, +90j, +1 an)"
                        >
                          <CalendarPlus className="h-3.5 w-3.5" />
                        </button>

                        <button
                          onClick={() => openSuspendModal(resto)}
                          className={`rounded p-1 text-xs transition-colors ${
                            resto.is_active
                              ? 'text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/30'
                              : 'text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30'
                          }`}
                          title={resto.is_active ? 'Suspendre ce restaurant' : 'Réactiver ce restaurant'}
                        >
                          <Power className="h-3.5 w-3.5" />
                        </button>

                        <button
                          onClick={() => openDeleteModal(resto)}
                          className="rounded p-1 text-xs text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                          title="Supprimer définitivement ce restaurant"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Ajouter un Restaurant */}
      <Modal
        open={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Ajout Manuel d'un Restaurant"
      >
        <form onSubmit={handleAddRestaurant} className="space-y-3">
          <Input
            label="Nom du restaurant *"
            value={newRestName}
            onChange={(e) => setNewRestName(e.target.value)}
            placeholder="Ex: Saveurs de Lomé"
            required
          />

          <Input
            label="Nom complet du responsable"
            value={newOwnerName}
            onChange={(e) => setNewOwnerName(e.target.value)}
            placeholder="Ex: Koffi Mensah"
          />

          <Input
            label="Téléphone du responsable"
            type="tel"
            value={newOwnerPhone}
            onChange={(e) => setNewOwnerPhone(e.target.value)}
            placeholder="Ex: +228 90 12 34 56"
          />

          <Input
            label="Email de connexion du responsable *"
            type="email"
            value={newOwnerEmail}
            onChange={(e) => setNewOwnerEmail(e.target.value)}
            placeholder="Ex: koffi.mensah@gmail.com"
            required
          />

          <Input
            label="Mot de passe initial du responsable *"
            type="password"
            value={newOwnerPassword}
            onChange={(e) => setNewOwnerPassword(e.target.value)}
            placeholder="Minimum 6 caractères"
            minLength={6}
            required
          />

          <div>
            <label className="block text-xs font-semibold uppercase text-gray-700 dark:text-gray-300 mb-1">
              Statut initial de l'abonnement
            </label>
            <select
              value={newSubStatus}
              onChange={(e) => setNewSubStatus(e.target.value as SubscriptionStatus)}
              className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 focus:border-brand-600 focus:outline-none dark:border-[#262626] dark:bg-[#141414] dark:text-white"
            >
              <option value="active">Actif</option>
              <option value="trial">Période d'essai</option>
              <option value="cancelled">Résilié</option>
              <option value="suspended">Suspendu</option>
            </select>
          </div>

          {actionError && (
            <p className="text-xs text-red-600 dark:text-red-400">{actionError}</p>
          )}

          <div className="mt-4 flex justify-end gap-2">
            <Button
              size="sm"
              type="button"
              variant="secondary"
              onClick={() => setIsAddModalOpen(false)}
            >
              Annuler
            </Button>
            <Button size="sm" type="submit" loading={actionLoading} className="bg-brand-600 hover:bg-brand-700 text-white">
              Créer le restaurant
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Suspendre / Réactiver avec MOTIF OBLIGATOIRE */}
      <Modal
        open={isSuspendModalOpen}
        onClose={() => setIsSuspendModalOpen(false)}
        title={selectedRestaurant?.is_active ? 'Suspendre un restaurant' : 'Réactiver un restaurant'}
      >
        <form onSubmit={handleToggleStatus} className="space-y-3">
          {selectedRestaurant?.is_active ? (
            <div>
              <div className="mb-3 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-300">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                <p>
                  Le restaurant <strong>{selectedRestaurant?.name}</strong> sera immédiatement bloqué. Ce motif sera affiché au restaurateur sur son écran d'administration.
                </p>
              </div>

              <label className="block text-xs font-semibold uppercase text-gray-700 dark:text-gray-300 mb-1">
                Motif obligatoire de suspension *
              </label>
              <textarea
                value={mandatoryReason}
                onChange={(e) => setMandatoryReason(e.target.value)}
                placeholder="Ex: Facture d'abonnement impayée pour le mois d'août 2026..."
                rows={3}
                required
                className="w-full rounded-lg border border-gray-200 bg-white p-2.5 text-xs text-gray-900 focus:border-brand-600 focus:outline-none dark:border-[#262626] dark:bg-[#141414] dark:text-white"
              />
            </div>
          ) : (
            <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900 dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <p>
                Confirmez-vous la réactivation immédiate de l'accès pour <strong>{selectedRestaurant?.name}</strong> ?
              </p>
            </div>
          )}

          {actionError && (
            <p className="text-xs text-red-600 dark:text-red-400">{actionError}</p>
          )}

          <div className="mt-4 flex justify-end gap-2">
            <Button
              size="sm"
              type="button"
              variant="secondary"
              onClick={() => setIsSuspendModalOpen(false)}
            >
              Annuler
            </Button>
            <Button
              size="sm"
              type="submit"
              loading={actionLoading}
              className={
                selectedRestaurant?.is_active
                  ? 'bg-amber-600 hover:bg-amber-700 text-white'
                  : 'bg-emerald-600 hover:bg-emerald-700 text-white'
              }
            >
              {selectedRestaurant?.is_active ? 'Confirmer la suspension' : 'Réactiver le restaurant'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Suppression Définitive avec MOTIF OBLIGATOIRE */}
      <Modal
        open={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        title="Suppression Définitive du Restaurant"
      >
        <form onSubmit={handleDeleteRestaurant} className="space-y-3">
          <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-300">
            <ShieldAlert className="h-4 w-4 shrink-0 text-red-600" />
            <div>
              <p className="font-bold">Attention : Action irréversible</p>
              <p className="mt-0.5">
                La suppression de <strong>{selectedRestaurant?.name}</strong> effacera définitivement tous ses menus, commandes, historiques et son compte d'accès.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase text-gray-700 dark:text-gray-300 mb-1">
              Motif obligatoire de suppression *
            </label>
            <textarea
              value={mandatoryReason}
              onChange={(e) => setMandatoryReason(e.target.value)}
              placeholder="Ex: Demande de résiliation définitive effectuée par le gérant..."
              rows={3}
              required
              className="w-full rounded-lg border border-gray-200 bg-white p-2.5 text-xs text-gray-900 focus:border-brand-600 focus:outline-none dark:border-[#262626] dark:bg-[#141414] dark:text-white"
            />
          </div>

          {actionError && (
            <p className="text-xs text-red-600 dark:text-red-400">{actionError}</p>
          )}

          <div className="mt-4 flex justify-end gap-2">
            <Button
              size="sm"
              type="button"
              variant="secondary"
              onClick={() => setIsDeleteModalOpen(false)}
            >
              Annuler
            </Button>
            <Button
              size="sm"
              type="submit"
              loading={actionLoading}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              Supprimer définitivement
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Prolonger l'abonnement par le Master */}
      <Modal
        open={isExtendModalOpen}
        onClose={() => setIsExtendModalOpen(false)}
        title={restaurantToExtend ? `Prolonger l'abonnement : ${restaurantToExtend.name}` : 'Prolonger l\'abonnement'}
      >
        {restaurantToExtend && (
          <form onSubmit={handleExtendSubscription} className="space-y-4">
            <div className="rounded-lg bg-brand-50 p-3 text-xs text-brand-900 dark:bg-brand-950/30 dark:text-brand-300 border border-brand-200 dark:border-brand-900/40">
              <p className="font-bold">Privilège Super-Admin (Master)</p>
              <p className="mt-0.5 text-[11px]">
                Vous pouvez prolonger la période de validité de cet établissement ou lui offrir un délai supplémentaire sans exiger de paiement immédiat.
              </p>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                Choisir la durée de prolongation
              </label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { days: 14, label: '+14 Jours', desc: 'Prolongation essai' },
                  { days: 30, label: '+30 Jours (1 Mois)', desc: '15 000 FCFA' },
                  { days: 90, label: '+90 Jours (Trimestre)', desc: '40 000 FCFA' },
                  { days: 365, label: '+365 Jours (1 An)', desc: '100 000 FCFA' },
                ].map((opt) => (
                  <button
                    key={opt.days}
                    type="button"
                    onClick={() => setExtendDays(opt.days)}
                    className={`rounded-lg border p-2.5 text-left transition-all ${
                      extendDays === opt.days
                        ? 'border-brand-600 bg-brand-50 text-brand-900 dark:border-brand-500 dark:bg-brand-950/40 dark:text-brand-200'
                        : 'border-gray-200 bg-white hover:border-gray-300 dark:border-[#262626] dark:bg-[#161616] dark:text-gray-300'
                    }`}
                  >
                    <p className="text-xs font-bold">{opt.label}</p>
                    <p className="text-[10px] text-gray-500 dark:text-gray-400 mt-0.5">{opt.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100 dark:border-[#202020]">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setIsExtendModalOpen(false)}
              >
                Annuler
              </Button>
              <Button
                type="submit"
                size="sm"
                loading={extendLoading}
                className="bg-brand-600 hover:bg-brand-700 text-white"
              >
                Appliquer la prolongation
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}
