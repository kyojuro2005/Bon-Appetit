import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import {
  Sun,
  Moon,
  Lock,
  QrCode,
  Download,
  Printer,
  Building2,
  Upload,
  X,
  Save,
  Phone,
  ArrowLeft,
  CheckCircle2,
  MapPin,
  Navigation,
  ExternalLink,
  Compass,
  ShieldCheck,
  Smartphone,
  Plus,
  AlertTriangle,
  Trash2,
  CreditCard,
  Info,
  User,
  LogOut,
  Mail,
  Layers,
  Check,
  Calendar,
} from 'lucide-react'
import { AdminPageHeader } from '@/components/layout/AdminLayout'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { useAuthStore } from '@/stores/authStore'
import { useThemeStore } from '@/stores/themeStore'
import { updateRestaurant, logActivity, uploadRestaurantLogo, fetchRestaurantByOwner, signOut } from '@/services/api'
import { getClientUrl, hashPassword, formatPrice, escapeHtml, maskCardNumber } from '@/lib/utils'
import { SUBSCRIPTION_PLANS_CONFIG, type SubscriptionPlan } from '@/types'
import { PaymentModal } from '@/components/payment/PaymentModal'

type SettingSection =
  | 'account'
  | 'subscription'
  | 'payment_reception'
  | 'info'
  | 'location'
  | 'logo'
  | 'theme'
  | 'lock'
  | 'qr'
  | null

export function SettingsPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const sectionParam = searchParams.get('section') as SettingSection

  const { user, restaurant, setRestaurant, setLocked, logout } = useAuthStore()
  const { theme, setTheme } = useThemeStore()

  // Navigation interne entre les sous-pages de paramètres
  const [activeSection, setActiveSectionState] = useState<SettingSection>(sectionParam || null)

  const setActiveSection = (section: SettingSection) => {
    setActiveSectionState(section)
    if (section) {
      setSearchParams({ section })
    } else {
      setSearchParams({})
    }
  }

  const handleLogout = async () => {
    await signOut()
    logout()
    navigate('/login')
  }

  // Infos restaurant
  const [restaurantName, setRestaurantName] = useState(restaurant?.name || '')
  const [ownerName, setOwnerName] = useState(restaurant?.owner_name || '')
  const [ownerPhone, setOwnerPhone] = useState(restaurant?.owner_phone || '')
  const [savingInfo, setSavingInfo] = useState(false)
  const [infoSaved, setInfoSaved] = useState(false)

  // Localisation & GPS
  const [city, setCity] = useState(restaurant?.city || 'Lomé')
  const [district, setDistrict] = useState(restaurant?.district || '')
  const [landmark, setLandmark] = useState(restaurant?.landmark || '')
  const [latitude, setLatitude] = useState<number | null>(restaurant?.latitude ?? null)
  const [longitude, setLongitude] = useState<number | null>(restaurant?.longitude ?? null)
  const [detectingGps, setDetectingGps] = useState(false)
  const [gpsError, setGpsError] = useState<string | null>(null)
  const [savingLocation, setSavingLocation] = useState(false)
  const [locationSaved, setLocationSaved] = useState(false)

  // Logo
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [logoPreview, setLogoPreview] = useState<string | null>(restaurant?.logo_url || null)
  const [savingLogo, setSavingLogo] = useState(false)
  const [logoSaved, setLogoSaved] = useState(false)

  // Verrouillage
  const [lockPassword, setLockPassword] = useState('')
  const [removeLock, setRemoveLock] = useState(false)
  const [savingLock, setSavingLock] = useState(false)
  const [lockSaved, setLockSaved] = useState(false)

  // Réception Paiements Mobile Money (Mixx by Yas / Flooz / Carte)
  const [primaryOperator, setPrimaryOperator] = useState<'mixx' | 'flooz' | 'card'>(
    (restaurant?.payment_operator_primary as 'mixx' | 'flooz' | 'card') || 'mixx'
  )
  const [primaryPhone, setPrimaryPhone] = useState(restaurant?.payment_phone_primary || '')
  const [primaryCardNumber, setPrimaryCardNumber] = useState(restaurant?.payment_card_number || '')
  const [primaryCardExpiry, setPrimaryCardExpiry] = useState(restaurant?.payment_card_expiry || '')
  const [primaryCardHolder, setPrimaryCardHolder] = useState(restaurant?.payment_card_holder || '')

  interface AdditionalPaymentItem {
    id: string
    operator: 'mixx' | 'flooz' | 'card'
    phone: string
    cardHolder?: string
    cardNumber?: string
    cardExpiry?: string
  }

  const [additionalSettingsPayments, setAdditionalSettingsPayments] = useState<AdditionalPaymentItem[]>(() => {
    const raw = restaurant?.payment_phone_secondary || ''
    if (!raw.trim()) return []
    if (raw.includes('|')) {
      return raw.split('|').map((part, idx) => {
        const trimmed = part.trim()
        let op: 'mixx' | 'flooz' | 'card' = 'flooz'
        let ph = trimmed
        if (trimmed.startsWith('Mixx:')) {
          op = 'mixx'
          ph = trimmed.replace('Mixx:', '').trim()
        } else if (trimmed.startsWith('Flooz:')) {
          op = 'flooz'
          ph = trimmed.replace('Flooz:', '').trim()
        }
        return { id: String(idx + 1), operator: op, phone: ph }
      })
    }
    return [
      {
        id: '1',
        operator: (restaurant?.payment_operator_secondary as 'mixx' | 'flooz' | 'card') || 'flooz',
        phone: raw.trim(),
      },
    ]
  })

  const handleAddSettingsPayment = () => {
    if (additionalSettingsPayments.length >= 4) return
    const usedOps = [primaryOperator, ...additionalSettingsPayments.map((p) => p.operator)]
    const nextOp: 'mixx' | 'flooz' | 'card' = !usedOps.includes('flooz')
      ? 'flooz'
      : !usedOps.includes('card')
      ? 'card'
      : !usedOps.includes('mixx')
      ? 'mixx'
      : 'flooz'
    setAdditionalSettingsPayments((prev) => [
      ...prev,
      {
        id: Math.random().toString(36).substring(2, 9),
        operator: nextOp,
        phone: '',
        cardHolder: primaryCardHolder,
        cardNumber: primaryCardNumber,
        cardExpiry: primaryCardExpiry,
      },
    ])
  }

  const handleUpdateSettingsPayment = (id: string, updates: Partial<AdditionalPaymentItem>) => {
    setAdditionalSettingsPayments((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...updates } : item))
    )
  }

  const handleRemoveSettingsPayment = (id: string) => {
    setAdditionalSettingsPayments((prev) => prev.filter((item) => item.id !== id))
  }
  const [savingPayment, setSavingPayment] = useState(false)
  const [paymentSaved, setPaymentSaved] = useState(false)

  // Abonnement SaaS & Renouvellement
  const [selectedRenewalPlan, setSelectedRenewalPlan] = useState<SubscriptionPlan>('monthly')
  const [isRenewModalOpen, setIsRenewModalOpen] = useState(false)
  const [renewSuccess, setRenewSuccess] = useState(false)

  const clientUrl = restaurant ? getClientUrl(restaurant.slug) : ''

  // ── Sauvegarde des informations ──
  const handleSaveInfo = async () => {
    if (!restaurant) return
    setSavingInfo(true)
    const { data } = await updateRestaurant(restaurant.id, {
      name: restaurantName,
      owner_name: ownerName,
      owner_phone: ownerPhone,
    })
    if (data) {
      setRestaurant(data)
      await logActivity(restaurant.id, 'settings', 'Informations du restaurant mises à jour')
      setInfoSaved(true)
      setTimeout(() => setInfoSaved(false), 2500)
    }
    setSavingInfo(false)
  }

  // ── Détection et sauvegarde de la localisation ──
  const handleDetectGps = () => {
    if (!navigator.geolocation) {
      setGpsError('La géolocalisation n\'est pas supportée par votre navigateur.')
      return
    }
    setDetectingGps(true)
    setGpsError(null)

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLatitude(Number(position.coords.latitude.toFixed(6)))
        setLongitude(Number(position.coords.longitude.toFixed(6)))
        setDetectingGps(false)
      },
      (err) => {
        setDetectingGps(false)
        if (err.code === err.PERMISSION_DENIED) {
          setGpsError('Accès GPS refusé. Veuillez autoriser la localisation dans les réglages de votre navigateur.')
        } else {
          setGpsError('Impossible d\'obtenir les coordonnées GPS. Veuillez vérifier votre connexion ou saisir manuellement.')
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    )
  }

  const handleSaveLocation = async () => {
    if (!restaurant) return
    setSavingLocation(true)
    const { data } = await updateRestaurant(restaurant.id, {
      city: city.trim() || 'Lomé',
      district: district.trim() || null,
      landmark: landmark.trim() || null,
      latitude,
      longitude,
    })
    if (data) {
      setRestaurant(data)
      await logActivity(restaurant.id, 'settings', 'Coordonnées de localisation mises à jour')
      setLocationSaved(true)
      setTimeout(() => setLocationSaved(false), 2500)
    }
    setSavingLocation(false)
  }

  // ── Upload du logo ──
  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setLogoFile(file)
    setLogoPreview(URL.createObjectURL(file))
  }

  const handleSaveLogo = async () => {
    if (!restaurant || !logoFile) return
    setSavingLogo(true)
    const url = await uploadRestaurantLogo(logoFile, restaurant.id)
    if (url) {
      const { data } = await updateRestaurant(restaurant.id, { logo_url: url } as never)
      if (data) setRestaurant(data)
      await logActivity(restaurant.id, 'settings', 'Logo du restaurant mis à jour')
      setLogoSaved(true)
      setTimeout(() => setLogoSaved(false), 2500)
    }
    setLogoFile(null)
    setSavingLogo(false)
  }

  const handleRemoveLogo = () => {
    setLogoFile(null)
    setLogoPreview(null)
  }

  // ── Verrouillage ──
  const handleSaveLock = async () => {
    if (!restaurant) return
    setSavingLock(true)
    const passwordHash = removeLock
      ? null
      : lockPassword
      ? await hashPassword(lockPassword)
      : restaurant.app_lock_password

    const { data } = await updateRestaurant(restaurant.id, {
      app_lock_password: passwordHash,
    })
    if (data) {
      setRestaurant(data)
      setLockPassword('')
      setRemoveLock(false)
      await logActivity(
        restaurant.id,
        'settings',
        removeLock ? 'Verrouillage désactivé' : 'Mot de passe de verrouillage défini'
      )
      setLockSaved(true)
      setTimeout(() => setLockSaved(false), 2500)
    }
    setSavingLock(false)
  }

  // ── QR Code Téléchargement & Impression ──
  const downloadQR = () => {
    const svg = document.getElementById('restaurant-qr')
    if (!svg) return
    const svgData = new XMLSerializer().serializeToString(svg)
    const canvas = document.createElement('canvas')
    const size = 400
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')
    const img = new Image()
    img.onload = () => {
      ctx?.drawImage(img, 0, 0, size, size)
      const link = document.createElement('a')
      link.download = `qr-${restaurant?.slug || 'restaurant'}.png`
      link.href = canvas.toDataURL('image/png')
      link.click()
    }
    img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)))
  }

  const printQR = () => {
    const svg = document.getElementById('restaurant-qr')
    if (!svg || !restaurant) return
    const svgData = new XMLSerializer().serializeToString(svg)
    const printWindow = window.open('', '_blank')
    if (!printWindow) return
    const safeName = escapeHtml(restaurant.name)
    const safeUrl = escapeHtml(clientUrl)
    printWindow.document.write(`
      <html><head><title>QR Code : ${safeName}</title>
      <style>
        body { margin: 0; display: flex; align-items: center; justify-content: center; min-height: 100vh; font-family: sans-serif; background: white; }
        .card { text-align: center; padding: 24px; border: 2px solid #dc2626; border-radius: 12px; max-width: 280px; }
        h1 { font-size: 18px; font-weight: 800; margin: 0 0 4px; color: #111; }
        p { font-size: 11px; color: #555; margin: 0 0 12px; }
        img { width: 180px; height: 180px; }
        .url { font-size: 8px; color: #888; margin-top: 10px; word-break: break-all; }
        .cta { font-size: 10px; font-weight: 700; color: #dc2626; margin-top: 6px; letter-spacing: 0.5px; }
      </style></head><body>
      <div class="card">
        <h1>${safeName}</h1>
        <p>Scannez ce QR code pour consulter notre menu et passer commande.</p>
        <img src="data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svgData)))}" alt="QR Code" />
        <p class="url">${safeUrl}</p>
        <p class="cta">BON APPÉTIT !</p>
      </div>
      </body></html>
    `)
    printWindow.document.close()
    printWindow.focus()
    setTimeout(() => printWindow.print(), 500)
  }

  // ── Sauvegarde des numéros de paiement ──
  const handleSavePayment = async () => {
    if (!restaurant) return
    setSavingPayment(true)

    // Extraire les infos carte (masquage strict PCI : seuls les 4 derniers chiffres sont conservés)
    const cardInAdditionals = additionalSettingsPayments.find((p) => p.operator === 'card')
    const finalCardHolder = primaryOperator === 'card'
      ? primaryCardHolder.trim()
      : cardInAdditionals?.cardHolder?.trim()
    const rawCardNumber = primaryOperator === 'card'
      ? primaryCardNumber.trim()
      : cardInAdditionals?.cardNumber?.trim()
    const finalCardNumber = maskCardNumber(rawCardNumber)

    // Regrouper les secondaires mobiles
    const secondaryMobiles = additionalSettingsPayments
      .filter((p) => p.operator !== 'card' && p.phone.trim())
      .map((p) => `${p.operator === 'mixx' ? 'Mixx' : 'Flooz'}: ${p.phone.trim()}`)

    const firstAdditional = additionalSettingsPayments[0]

    const { data } = await updateRestaurant(restaurant.id, {
      payment_operator_primary: primaryOperator,
      payment_phone_primary: primaryOperator === 'card' ? (finalCardNumber || 'Carte activée') : primaryPhone.trim(),
      payment_card_number: finalCardNumber || null,
      payment_card_expiry: null,
      payment_card_holder: finalCardHolder || null,
      payment_operator_secondary: firstAdditional?.operator || null,
      payment_phone_secondary: secondaryMobiles.length > 0 ? secondaryMobiles.join(' | ') : (firstAdditional?.phone?.trim() || null),
    })
    if (data) {
      setRestaurant(data)
      await logActivity(restaurant.id, 'settings', 'Coordonnées de réception Mobile Money & Carte mises à jour')
      setPaymentSaved(true)
      setTimeout(() => setPaymentSaved(false), 2500)
    }
    setSavingPayment(false)
  }

  // ── Renouvellement d'abonnement ──
  const handleRenewSuccess = async () => {
    if (!restaurant) return
    const data = await fetchRestaurantByOwner(restaurant.owner_id)
    if (data) {
      setRestaurant(data)
      setIsRenewModalOpen(false)
      setRenewSuccess(true)
      setTimeout(() => setRenewSuccess(false), 4000)
    }
  }

  // Liste des sections de réglages
  const menuItems = [
    {
      id: 'account' as const,
      title: 'Mon Compte & Identifiants',
      desc: `${user?.email || 'Gérant'} : Profil administrateur et sécurité de session`,
      icon: User,
    },
    {
      id: 'subscription' as const,
      title: 'Abonnement & Facturation SaaS',
      desc: restaurant?.subscription_plan
        ? `Formule ${SUBSCRIPTION_PLANS_CONFIG[restaurant.subscription_plan]?.name || restaurant.subscription_plan} (Échéance : ${
            restaurant.subscription_ends_at
              ? new Date(restaurant.subscription_ends_at).toLocaleDateString('fr-FR')
              : 'Non définie'
          })`
        : 'Formules, échéance et renouvellement en ligne',
      icon: ShieldCheck,
    },
    {
      id: 'payment_reception' as const,
      title: 'Réception Paiements Mobile Money (Clients)',
      desc: restaurant?.payment_phone_primary
        ? `${restaurant.payment_operator_primary === 'mixx' ? 'Mixx by Yas' : restaurant.payment_operator_primary === 'flooz' ? 'Flooz' : 'Carte'} : ${restaurant.payment_phone_primary}`
        : 'Vos numéros Mixx by Yas & Flooz pour encaisser vos commandes clients',
      icon: Smartphone,
    },
    {
      id: 'info' as const,
      title: 'Informations du restaurant',
      desc: restaurant?.name || 'Nom, responsable et téléphone',
      icon: Building2,
    },
    {
      id: 'location' as const,
      title: 'Localisation & Coordonnées GPS',
      desc: restaurant?.district
        ? `${restaurant.district}, ${restaurant.city || 'Lomé'}`
        : 'Quartier, repère et position GPS Google Maps',
      icon: MapPin,
    },
    {
      id: 'logo' as const,
      title: 'Logo du restaurant',
      desc: restaurant?.logo_url ? 'Logo configuré' : 'Aucun logo téléversé',
      icon: Upload,
    },
    {
      id: 'theme' as const,
      title: "Thème d'affichage",
      desc: theme === 'dark' ? 'Sombre (Terracotta & Nuit feutrée)' : 'Clair (Terracotta & Écru)',
      icon: theme === 'dark' ? Moon : Sun,
    },
    {
      id: 'lock' as const,
      title: "Verrouillage de l'application",
      desc: restaurant?.app_lock_password ? 'Verrouillage activé' : 'Désactivé',
      icon: Lock,
    },
    {
      id: 'qr' as const,
      title: 'QR Code : Accès client',
      desc: 'Téléchargement & impression chevalet',
      icon: QrCode,
    },
  ]

  return (
    <div className="min-h-screen bg-white dark:bg-[#12100E]">
      <AdminPageHeader
        title="Paramètres"
        subtitle={
          activeSection
            ? menuItems.find((m) => m.id === activeSection)?.title
            : 'Gérez et personnalisez votre établissement'
        }
      />

      <div className="p-4 lg:p-8 w-full space-y-6">
        {/* ========================================================================= */}
        {/* VUE 1 : LISTE DES PARAMÈTRES (FOND BLANC, SANS LIGNES, SANS BORDS D'ICÔNES)*/}
        {/* ========================================================================= */}
        {!activeSection && (
          <div className="w-full space-y-1">
            {menuItems.map(({ id, title, desc, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setActiveSection(id)}
                className="flex w-full items-center py-3.5 px-3 text-left transition-colors hover:bg-stone-50 dark:hover:bg-[#1c1c1c] rounded-xl group"
              >
                <div className="flex items-center gap-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center text-brand-600 dark:text-brand-400">
                    <Icon className="h-5.5 w-5.5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-gray-900 dark:text-white group-hover:text-brand-600 dark:group-hover:text-brand-400 transition-colors">
                      {title}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                      {desc}
                    </p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}

        {/* ========================================================================= */}
        {/* VUE 2 : SOUS-PAGE DÉDIÉE (PLEIN ÉCRAN, ALIGNÉE À GAUCHE)                   */}
        {/* ========================================================================= */}
        {activeSection && (
          <div className="w-full space-y-4">
            {/* Bouton Retour élégant */}
            <button
              onClick={() => setActiveSection(null)}
              className="inline-flex items-center gap-2 text-xs font-bold text-stone-700 hover:text-stone-900 dark:text-stone-300 dark:hover:text-white bg-white dark:bg-[#1A1715] px-3.5 py-2 rounded-xl border border-[#EADBCE] dark:border-[#2C2622] shadow-xs hover:border-brand-400 transition-all"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Retour aux paramètres</span>
            </button>

            {/* Contenu : Mon Compte & Identifiants */}
            {activeSection === 'account' && (
              <div className="space-y-4">
                <div className="rounded-xl border border-gray-200 bg-white p-5 dark:border-[#262626] dark:bg-[#141414] shadow-xs space-y-4">
                  <div className="border-b border-gray-100 pb-3 dark:border-[#202020] flex items-center justify-between">
                    <div>
                      <h2 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
                        <User className="h-4 w-4 text-brand-600" />
                        Profil & Identifiants Administrateur
                      </h2>
                      <p className="text-[11px] text-gray-500">
                        Informations du représentant et compte d'accès à l'espace de gestion.
                      </p>
                    </div>
                    <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                      Session Connectée
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                    <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-[#1c1c1c] border border-gray-100 dark:border-[#262626]">
                      <span className="text-[10px] uppercase font-bold text-gray-400">Gérant / Responsable</span>
                      <p className="text-sm font-bold text-gray-900 dark:text-white mt-1 flex items-center gap-2">
                        <User className="h-4 w-4 text-brand-600" />
                        {restaurant?.owner_name || 'Gérant'}
                      </p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-[#1c1c1c] border border-gray-100 dark:border-[#262626]">
                      <span className="text-[10px] uppercase font-bold text-gray-400">Email de connexion</span>
                      <p className="text-sm font-bold text-gray-900 dark:text-white mt-1 flex items-center gap-2">
                        <Mail className="h-4 w-4 text-brand-600" />
                        {user?.email || 'Non renseigné'}
                      </p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-[#1c1c1c] border border-gray-100 dark:border-[#262626]">
                      <span className="text-[10px] uppercase font-bold text-gray-400">Établissement rattaché</span>
                      <p className="text-sm font-bold text-gray-900 dark:text-white mt-1 flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-brand-600" />
                        {restaurant?.name || 'Mon Restaurant'}
                      </p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-[#1c1c1c] border border-gray-100 dark:border-[#262626]">
                      <span className="text-[10px] uppercase font-bold text-gray-400">Rôle sur la plateforme</span>
                      <p className="text-sm font-bold text-gray-900 dark:text-white mt-1">
                        Propriétaire de l'établissement (Tenant)
                      </p>
                    </div>
                  </div>
                </div>

                {/* Section déconnexion sécurisée */}
                <div className="rounded-xl border border-red-200 bg-red-50/40 p-5 dark:border-red-950/60 dark:bg-red-950/10 space-y-3">
                  <div>
                    <h3 className="text-sm font-bold text-red-900 dark:text-red-300 flex items-center gap-2">
                      <LogOut className="h-4 w-4 text-red-600" />
                      Fermeture de Session
                    </h3>
                    <p className="text-xs text-red-700 dark:text-red-400 mt-0.5">
                      Fermez votre session d’administration en toute sécurité. Toutes vos données restent conservées.
                    </p>
                  </div>

                  <Button
                    variant="danger"
                    size="sm"
                    onClick={handleLogout}
                    className="flex items-center gap-2 font-bold"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Se déconnecter</span>
                  </Button>
                </div>
              </div>
            )}

            {/* Contenu : Informations du restaurant */}
            {activeSection === 'info' && (
              <div className="rounded-xl border border-gray-200 bg-white p-5 dark:border-[#262626] dark:bg-[#141414] space-y-4">
                <div className="border-b border-gray-100 pb-3 dark:border-[#202020]">
                  <h2 className="text-sm font-bold text-gray-900 dark:text-white">
                    Informations du restaurant
                  </h2>
                  <p className="text-[11px] text-gray-500">
                    Modifiez le nom et les coordonnées de contact de votre établissement.
                  </p>
                </div>

                <div className="space-y-3">
                  <Input
                    label="Nom du restaurant"
                    value={restaurantName}
                    onChange={(e) => setRestaurantName(e.target.value)}
                    placeholder="Ex: Saveurs de Lomé"
                  />
                  <Input
                    label="Nom du responsable"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="Ex: Koffi Mensah"
                  />
                  <div>
                    <Input
                      label="Téléphone (format togolais)"
                      type="tel"
                      value={ownerPhone}
                      onChange={(e) => setOwnerPhone(e.target.value)}
                      placeholder="+228 90 12 34 56"
                    />
                    <p className="mt-1 flex items-center gap-1 text-[10px] text-gray-400">
                      <Phone className="h-3 w-3" /> Format : +228 suivi de 8 chiffres
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <Button
                    size="sm"
                    onClick={handleSaveInfo}
                    loading={savingInfo}
                    className="bg-brand-600 hover:bg-brand-700 text-white flex items-center gap-1.5"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>Enregistrer</span>
                  </Button>
                  {infoSaved && (
                    <span className="flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Enregistré avec succès
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Contenu : Localisation & Coordonnées GPS */}
            {activeSection === 'location' && (
              <div className="rounded-xl border border-[#EADBCE] bg-white p-5 dark:border-[#2C2622] dark:bg-[#1A1715] space-y-4">
                <div className="border-b border-[#EADBCE]/60 pb-3 dark:border-[#2C2622]">
                  <h2 className="text-sm font-bold text-stone-900 dark:text-white flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-brand-600" />
                    <span>Localisation & Coordonnées Géographiques</span>
                  </h2>
                  <p className="text-[11px] text-stone-500">
                    Permettez à vos clients de trouver votre restaurant en un clic via Google Maps.
                  </p>
                </div>

                <div className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Input
                      label="Ville"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Ex: Lomé"
                      required
                    />
                    <Input
                      label="Quartier *"
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      placeholder="Ex: Tokoin Doumasséssé, Agoè, Bè..."
                      required
                    />
                  </div>

                  <Input
                    label="Point de repère visuel connu"
                    value={landmark}
                    onChange={(e) => setLandmark(e.target.value)}
                    placeholder="Ex: En face de la pharmacie, à 50m de la station Total"
                  />
                  <p className="text-[10px] text-stone-500">
                    Indispensable au Togo : aide les clients et livreurs à vous situer immédiatement.
                  </p>

                  {/* Coordonnées GPS */}
                  <div className="rounded-xl border border-gray-200 bg-gray-50/60 p-3.5 dark:border-[#2C2622] dark:bg-[#141210] space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-bold text-stone-900 dark:text-white flex items-center gap-1.5">
                          <Compass className="h-3.5 w-3.5 text-brand-600" />
                          <span>Position GPS exacte</span>
                        </p>
                        <p className="text-[10px] text-stone-500">
                          Utilisé pour déclencher l'itinéraire routier Google Maps en un clic.
                        </p>
                      </div>

                      <Button
                        type="button"
                        size="sm"
                        onClick={handleDetectGps}
                        loading={detectingGps}
                        className="bg-brand-600 hover:bg-brand-700 text-white text-[11px] px-2.5 py-1.5 flex items-center gap-1.5"
                      >
                        <Navigation className="h-3 w-3" />
                        <span>Détecter ma position</span>
                      </Button>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="text-[10px] font-semibold text-stone-600 dark:text-stone-400">
                          Latitude
                        </label>
                        <input
                          type="number"
                          step="any"
                          value={latitude ?? ''}
                          onChange={(e) => setLatitude(e.target.value ? parseFloat(e.target.value) : null)}
                          placeholder="Ex: 6.1372"
                          className="w-full mt-0.5 rounded-lg border border-[#EADBCE] bg-white px-2.5 py-1.5 text-xs text-stone-900 focus:border-brand-600 focus:outline-none dark:border-[#2C2622] dark:bg-[#1A1715] dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-semibold text-stone-600 dark:text-stone-400">
                          Longitude
                        </label>
                        <input
                          type="number"
                          step="any"
                          value={longitude ?? ''}
                          onChange={(e) => setLongitude(e.target.value ? parseFloat(e.target.value) : null)}
                          placeholder="Ex: 1.2125"
                          className="w-full mt-0.5 rounded-lg border border-[#EADBCE] bg-white px-2.5 py-1.5 text-xs text-stone-900 focus:border-brand-600 focus:outline-none dark:border-[#2C2622] dark:bg-[#1A1715] dark:text-white"
                        />
                      </div>
                    </div>

                    {gpsError && (
                      <p className="text-[10px] text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30 p-2 rounded-md">
                        {gpsError}
                      </p>
                    )}

                    {latitude && longitude && (
                      <div className="pt-1">
                        <a
                          href={`https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-[11px] font-bold text-brand-600 dark:text-brand-400 hover:underline"
                        >
                          <ExternalLink className="h-3 w-3" />
                          <span>Prévisualiser cette position sur Google Maps</span>
                        </a>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <Button
                    size="sm"
                    onClick={handleSaveLocation}
                    loading={savingLocation}
                    className="bg-brand-600 hover:bg-brand-700 text-white flex items-center gap-1.5"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>Enregistrer la localisation</span>
                  </Button>
                  {locationSaved && (
                    <span className="flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Localisation enregistrée avec succès
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Contenu : Logo du restaurant */}
            {activeSection === 'logo' && (
              <div className="rounded-xl border border-gray-200 bg-white p-5 dark:border-[#262626] dark:bg-[#141414] space-y-4">
                <div className="border-b border-gray-100 pb-3 dark:border-[#202020]">
                  <h2 className="text-sm font-bold text-gray-900 dark:text-white">
                    Logo du restaurant
                  </h2>
                  <p className="text-[11px] text-gray-500">
                    Téléversez le logo officiel de votre établissement (fichier image réel, aucune IA).
                  </p>
                </div>

                <div className="flex items-start gap-4 pt-1">
                  {logoPreview ? (
                    <div className="relative">
                      <img
                        src={logoPreview}
                        alt="Logo"
                        className="h-20 w-20 rounded-lg object-cover border border-gray-200 dark:border-[#333]"
                      />
                      <button
                        type="button"
                        onClick={handleRemoveLogo}
                        className="absolute -right-2 -top-2 rounded-full bg-red-600 p-1 text-white hover:bg-red-700"
                        title="Retirer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ) : (
                    <label className="flex h-20 w-20 cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-gray-300 text-gray-400 hover:bg-gray-50 dark:border-[#333] dark:hover:bg-[#1c1c1c] transition-colors">
                      <Upload className="h-5 w-5" />
                      <span className="mt-1 text-[9px] font-medium text-center">Choisir</span>
                      <input type="file" accept="image/*" onChange={handleLogoChange} className="hidden" />
                    </label>
                  )}

                  <div className="flex flex-col justify-between h-20 py-0.5">
                    <p className="text-[11px] text-gray-400 max-w-xs">
                      Formats acceptés : PNG, JPG, WebP. Taille maximale recommandée : 2 Mo.
                    </p>
                    {logoFile && (
                      <Button
                        size="sm"
                        onClick={handleSaveLogo}
                        loading={savingLogo}
                        className="bg-brand-600 hover:bg-brand-700 text-white w-fit text-xs"
                      >
                        Téléverser le logo
                      </Button>
                    )}
                    {logoSaved && (
                      <span className="flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Logo enregistré
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Contenu : Thème d'affichage */}
            {activeSection === 'theme' && (
              <div className="rounded-xl border border-gray-200 bg-white p-5 dark:border-[#262626] dark:bg-[#141414] space-y-4">
                <div className="border-b border-gray-100 pb-3 dark:border-[#202020]">
                  <h2 className="text-sm font-bold text-gray-900 dark:text-white">
                    Thème d'affichage
                  </h2>
                  <p className="text-[11px] text-gray-500">
                    Basculez entre le mode clair et le mode sombre selon votre convenance.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <button
                    onClick={() => setTheme('light')}
                    className={`flex flex-col items-center justify-center p-3.5 rounded-lg border text-xs font-semibold transition-all ${
                      theme === 'light'
                        ? 'border-brand-600 bg-white text-brand-600 shadow-sm ring-1 ring-brand-600'
                        : 'border-gray-200 bg-gray-50 text-gray-600 hover:bg-white dark:border-[#262626] dark:bg-[#1c1c1c] dark:text-gray-400'
                    }`}
                  >
                    <Sun className="h-5 w-5 mb-1.5 text-amber-500" />
                    <span>Mode Clair</span>
                    <span className="text-[10px] text-gray-400 font-normal mt-0.5">Fond blanc épuré</span>
                  </button>

                  <button
                    onClick={() => setTheme('dark')}
                    className={`flex flex-col items-center justify-center p-3.5 rounded-lg border text-xs font-semibold transition-all ${
                      theme === 'dark'
                        ? 'border-brand-600 bg-[#0d0d0d] text-brand-400 shadow-sm ring-1 ring-brand-600'
                        : 'border-gray-200 bg-gray-50 text-gray-600 hover:bg-white dark:border-[#262626] dark:bg-[#1c1c1c] dark:text-gray-400'
                    }`}
                  >
                    <Moon className="h-5 w-5 mb-1.5 text-brand-500" />
                    <span>Mode Sombre</span>
                    <span className="text-[10px] text-gray-400 font-normal mt-0.5">Noir #0D0D0D & Rouge</span>
                  </button>
                </div>
              </div>
            )}

            {/* Contenu : Verrouillage de l'application */}
            {activeSection === 'lock' && (
              <div className="rounded-xl border border-gray-200 bg-white p-5 dark:border-[#262626] dark:bg-[#141414] space-y-4">
                <div className="border-b border-gray-100 pb-3 dark:border-[#202020]">
                  <h2 className="text-sm font-bold text-gray-900 dark:text-white">
                    Verrouillage de l'application
                  </h2>
                  <p className="text-[11px] text-gray-500">
                    Protégez l'accès au tableau de bord par un code PIN / mot de passe de caisse.
                  </p>
                </div>

                <div className="space-y-3 pt-1">
                  <Input
                    label="Code de verrouillage"
                    type="password"
                    value={lockPassword}
                    onChange={(e) => setLockPassword(e.target.value)}
                    placeholder={restaurant?.app_lock_password ? 'Nouveau code (optionnel)' : 'Définir un code'}
                  />

                  {restaurant?.app_lock_password && (
                    <label className="flex items-center gap-2 text-xs text-gray-700 dark:text-gray-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={removeLock}
                        onChange={(e) => setRemoveLock(e.target.checked)}
                        className="rounded border-gray-300"
                      />
                      <span>Supprimer le mot de passe de verrouillage</span>
                    </label>
                  )}

                  <div className="flex items-center gap-2 pt-2">
                    <Button
                      size="sm"
                      onClick={handleSaveLock}
                      loading={savingLock}
                      className="bg-brand-600 hover:bg-brand-700 text-white"
                    >
                      Enregistrer
                    </Button>
                    {restaurant?.app_lock_password && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setLocked(true)}
                      >
                        Verrouiller maintenant
                      </Button>
                    )}
                    {lockSaved && (
                      <span className="flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 ml-2">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Code mis à jour
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Contenu : QR Code : Accès client */}
            {activeSection === 'qr' && (
              <div className="rounded-xl border border-gray-200 bg-white p-5 dark:border-[#262626] dark:bg-[#141414] space-y-4">
                <div className="border-b border-gray-100 pb-3 dark:border-[#202020]">
                  <h2 className="text-sm font-bold text-gray-900 dark:text-white">
                    QR Code : Accès client
                  </h2>
                  <p className="text-[11px] text-gray-500">
                    Vos clients scannent ce code pour accéder à votre menu et commander directement.
                  </p>
                </div>

                {restaurant && (
                  <div className="flex flex-col sm:flex-row items-center gap-5 pt-1">
                    <div className="rounded-xl bg-white p-3 shadow-sm border border-gray-200">
                      <QRCodeSVG
                        id="restaurant-qr"
                        value={clientUrl}
                        size={150}
                        level="H"
                        includeMargin={false}
                        fgColor="#111111"
                        bgColor="#FFFFFF"
                      />
                    </div>

                    <div className="flex flex-col gap-2.5 flex-1 w-full text-center sm:text-left">
                      <p className="rounded-md bg-gray-50 dark:bg-[#1c1c1c] px-2.5 py-1.5 font-mono text-[10px] text-gray-600 dark:text-gray-400 break-all border border-gray-200 dark:border-[#262626]">
                        {clientUrl}
                      </p>

                      <div className="flex flex-wrap gap-2 justify-center sm:justify-start">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={downloadQR}
                          className="flex items-center gap-1.5 text-xs"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Télécharger PNG</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={printQR}
                          className="flex items-center gap-1.5 text-xs"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          <span>Imprimer chevalet</span>
                        </Button>
                      </div>

                      <p className="text-[10px] text-gray-400">
                        Format chevalet de table prêt à découper et poser en salle.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Contenu : Abonnement & Facturation SaaS */}
            {activeSection === 'subscription' && (
              <div className="space-y-4">
                {renewSuccess && (
                  <div className="flex items-center gap-2 p-3 rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 text-xs font-semibold">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span>Félicitations ! Votre abonnement a été renouvelé avec succès.</span>
                  </div>
                )}

                {/* État actuel de l'abonnement */}
                <div className="rounded-xl border border-gray-200 bg-white p-5 dark:border-[#262626] dark:bg-[#141414] space-y-4">
                  <div className="flex items-center justify-between border-b border-gray-100 pb-3 dark:border-[#202020]">
                    <div>
                      <h2 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4 text-brand-600" />
                        Formule Active : {restaurant?.subscription_plan ? SUBSCRIPTION_PLANS_CONFIG[restaurant.subscription_plan]?.name : 'Essai 14 jours'}
                      </h2>
                      <p className="text-[11px] text-gray-500">
                        État de votre contrat SaaS et date d'échéance.
                      </p>
                    </div>

                    <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700 dark:bg-brand-950/40 dark:text-brand-300 border border-brand-200 dark:border-brand-900/50">
                      {restaurant?.subscription_status === 'active' ? 'Actif' : restaurant?.subscription_status === 'trial' ? 'Essai Gratuit' : 'À renouveler'}
                    </span>
                  </div>

                  {(() => {
                    const endsDate = restaurant?.subscription_ends_at ? new Date(restaurant.subscription_ends_at) : null
                    const now = new Date()
                    const daysLeft = endsDate ? Math.ceil((endsDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)) : 0

                    return (
                      <div className="space-y-3">
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                          <div className="p-3 rounded-lg bg-gray-50 dark:bg-[#1c1c1c] border border-gray-100 dark:border-[#262626]">
                            <p className="text-[10px] font-semibold uppercase text-gray-400">Date début</p>
                            <p className="text-xs font-bold text-gray-800 dark:text-gray-200 mt-0.5">
                              {restaurant?.subscription_started_at ? new Date(restaurant.subscription_started_at).toLocaleDateString('fr-FR') : 'À la création'}
                            </p>
                          </div>
                          <div className="p-3 rounded-lg bg-gray-50 dark:bg-[#1c1c1c] border border-gray-100 dark:border-[#262626]">
                            <p className="text-[10px] font-semibold uppercase text-gray-400">Date d'échéance</p>
                            <p className="text-xs font-bold text-gray-800 dark:text-gray-200 mt-0.5">
                              {endsDate ? endsDate.toLocaleDateString('fr-FR') : 'Non renseignée'}
                            </p>
                          </div>
                          <div className="col-span-2 sm:col-span-1 p-3 rounded-lg bg-gray-50 dark:bg-[#1c1c1c] border border-gray-100 dark:border-[#262626]">
                            <p className="text-[10px] font-semibold uppercase text-gray-400">Jours restants</p>
                            <p className={`text-xs font-extrabold mt-0.5 ${daysLeft <= 0 ? 'text-red-600' : daysLeft <= 5 ? 'text-amber-600' : 'text-emerald-600'}`}>
                              {daysLeft <= 0 ? 'Échu (Grâce 3j)' : `${daysLeft} jour${daysLeft > 1 ? 's' : ''}`}
                            </p>
                          </div>
                        </div>

                        {daysLeft <= 5 && (
                          <div className={`p-3 rounded-lg border text-xs flex items-start gap-2.5 ${
                            daysLeft <= 0
                              ? 'bg-red-50 border-red-300 text-red-900 dark:bg-red-950/40 dark:border-red-800 dark:text-red-200'
                              : 'bg-amber-50 border-amber-300 text-amber-900 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-200'
                          }`}>
                            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                            <div>
                              <p className="font-bold">
                                {daysLeft <= 0
                                  ? 'Période de grâce active'
                                  : `Échéance proche : plus que ${daysLeft} jour${daysLeft > 1 ? 's' : ''}`}
                              </p>
                              <p className="text-[11px] mt-0.5">
                                {daysLeft <= 0
                                  ? 'Votre abonnement est arrivé à terme. Vous disposez de 3 jours de grâce pour réactiver sans interruption.'
                                  : 'Renouvelez votre abonnement dès maintenant afin d’éviter toute coupure automatique de l’accès.'}
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  })()}
                </div>

                {/* Choix et Renouvellement */}
                <div className="rounded-xl border border-gray-200 bg-white p-5 dark:border-[#262626] dark:bg-[#141414] space-y-4">
                  <div className="border-b border-gray-100 pb-2 dark:border-[#202020]">
                    <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                      Choisir une formule de renouvellement
                    </h3>
                    <p className="text-[11px] text-gray-500">
                      Paiement instantané sécurisé par Mixx by Yas (Togocom), Moov Flooz ou Carte bancaire.
                    </p>
                  </div>

                  <div className="grid gap-3.5 md:grid-cols-3 items-stretch pt-2">
                    {(['monthly', 'quarterly', 'yearly'] as SubscriptionPlan[]).map((planKey) => {
                      const plan = SUBSCRIPTION_PLANS_CONFIG[planKey]
                      const isSelected = selectedRenewalPlan === planKey
                      const isRecommended = plan.recommended

                      return (
                        <div
                          key={planKey}
                          onClick={() => setSelectedRenewalPlan(planKey)}
                          className={`relative cursor-pointer rounded-xl border p-4 transition-all text-left flex flex-col justify-between ${
                            isSelected
                              ? isRecommended
                                ? 'border-brand-600 bg-brand-50/70 shadow-md ring-2 ring-brand-600 dark:border-brand-500 dark:bg-brand-950/40'
                                : 'border-emerald-600 bg-emerald-50/60 shadow-sm ring-2 ring-emerald-600/40 dark:border-emerald-600 dark:bg-emerald-950/30'
                              : isRecommended
                              ? 'border-brand-300 bg-white hover:border-brand-500 hover:bg-brand-50/20 dark:border-brand-900/60 dark:bg-[#161616]'
                              : 'border-gray-200 bg-white hover:border-gray-300 dark:border-[#262626] dark:bg-[#161616]'
                          }`}
                        >
                          {/* Badge Recommandé ou Économie */}
                          {isRecommended ? (
                            <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-brand-600 px-3 py-0.5 text-[9px] font-black uppercase tracking-wider text-white shadow-xs">
                              Recommandé
                            </span>
                          ) : plan.savingsBadge ? (
                            <span className="absolute -top-2.5 right-2 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[9px] font-bold text-white shadow-xs">
                              {plan.savingsBadge}
                            </span>
                          ) : null}

                          <div>
                            <div className="flex items-center justify-between gap-1 mt-0.5">
                              <span className="text-xs font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                                {planKey === 'monthly' && <Calendar className="h-3.5 w-3.5 text-brand-600" />}
                                {planKey === 'quarterly' && <Layers className="h-3.5 w-3.5 text-brand-600" />}
                                {planKey === 'yearly' && <Building2 className="h-3.5 w-3.5 text-emerald-600" />}
                                <span>{plan.name}</span>
                              </span>
                              <div
                                className={`h-4 w-4 shrink-0 rounded-full border flex items-center justify-center transition-colors ${
                                  isSelected
                                    ? isRecommended
                                      ? 'border-brand-600 bg-brand-600 text-white'
                                      : 'border-emerald-600 bg-emerald-600 text-white'
                                    : 'border-gray-300 dark:border-gray-600'
                                }`}
                              >
                                {isSelected && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                              </div>
                            </div>

                            <p className="mt-2 text-base font-black text-brand-600 dark:text-brand-400">
                              {formatPrice(plan.price)}
                              <span className="text-[11px] font-normal text-gray-500 dark:text-gray-400 ml-1">
                                {plan.period}
                              </span>
                            </p>

                            <p className="mt-1 text-[11px] text-gray-600 dark:text-gray-400 line-clamp-2 min-h-[30px]">
                              {plan.description}
                            </p>

                            <div className="my-2.5 border-t border-gray-100 dark:border-[#262626]" />

                            <ul className="space-y-1.5 text-[11px] text-gray-600 dark:text-gray-400">
                              {plan.features.map((feature, idx) => (
                                <li key={idx} className="flex items-start gap-1.5 leading-snug">
                                  <Check className="h-3 w-3 text-emerald-600 shrink-0 mt-0.5" />
                                  <span>{feature}</span>
                                </li>
                              ))}
                            </ul>
                          </div>

                          <div className="mt-4 pt-2 border-t border-gray-100 dark:border-[#222]">
                            <span
                              className={`block text-center text-xs font-bold py-1.5 px-2 rounded-lg transition-colors ${
                                isSelected
                                  ? isRecommended
                                    ? 'bg-brand-600 text-white'
                                    : 'bg-emerald-600 text-white'
                                  : 'bg-gray-100 text-gray-700 dark:bg-[#222] dark:text-gray-300'
                              }`}
                            >
                              {isSelected ? 'Sélectionné' : 'Choisir cette formule'}
                            </span>
                          </div>
                        </div>
                      )
                    })}
                  </div>

                  <div className="pt-2">
                    <Button
                      onClick={() => setIsRenewModalOpen(true)}
                      className="w-full bg-brand-600 hover:bg-brand-700 text-white flex items-center justify-center gap-2 py-2.5"
                    >
                      <ShieldCheck className="h-4 w-4" />
                      <span>Renouveler : {SUBSCRIPTION_PLANS_CONFIG[selectedRenewalPlan]?.name} ({formatPrice(SUBSCRIPTION_PLANS_CONFIG[selectedRenewalPlan]?.price)})</span>
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* Contenu : Réception Mobile Money */}
            {activeSection === 'payment_reception' && (
              <div className="rounded-xl border border-gray-200 bg-white p-5 dark:border-[#262626] dark:bg-[#141414] space-y-4">
                <div className="border-b border-gray-100 pb-3 dark:border-[#202020]">
                  <h2 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
                    <Smartphone className="h-4 w-4 text-brand-600" />
                    Numéros de Réception Mobile Money
                  </h2>
                  <p className="text-[11px] text-gray-500">
                    Indiquez vos numéros marchands sur lesquels vos clients vous payeront directement via Mixx by Yas ou Flooz.
                  </p>
                </div>

                <div className="rounded-lg bg-brand-50/50 p-3 border border-brand-200/60 dark:bg-brand-950/20 dark:border-brand-900/40 text-xs text-brand-900 dark:text-brand-200">
                  <p className="font-semibold flex items-center gap-1.5">
                    <Info className="h-4 w-4 text-brand-600 shrink-0" />
                    <span>Comment ça marche pour vos clients au Togo ?</span>
                  </p>
                  <p className="text-[11px] mt-1 text-brand-800 dark:text-brand-300">
                    Lorsqu'un client passe commande ou réserve en ligne depuis son téléphone, il effectue le transfert Mobile Money ou son paiement par carte directement vers ces coordonnées pour confirmer son règlement.
                  </p>
                </div>

                <div className="space-y-4 pt-1">
                  {/* Moyen Principal */}
                  <div className="space-y-2 p-3 rounded-lg border border-gray-200 dark:border-[#262626] bg-gray-50/50 dark:bg-[#1a1a1a]/50">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                        {primaryOperator === 'card' ? (
                          <CreditCard className="h-3.5 w-3.5 text-blue-500" />
                        ) : (
                          <Smartphone className="h-3.5 w-3.5 text-brand-600" />
                        )}
                        <span>Moyen de Réception Principal (Recommandé)</span>
                      </span>
                      <span className="text-[10px] bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 px-2 py-0.5 rounded font-semibold">
                        Par défaut
                      </span>
                    </div>

                    {primaryOperator === 'card' ? (
                      <div className="space-y-2 pt-1">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div>
                            <label className="text-[11px] font-medium text-gray-600 dark:text-gray-400">Opérateur</label>
                            <select
                              value={primaryOperator}
                              onChange={(e) => setPrimaryOperator(e.target.value as 'mixx' | 'flooz' | 'card')}
                              className="w-full mt-1 rounded-md border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 focus:border-brand-600 focus:outline-none dark:border-[#262626] dark:bg-[#141414] dark:text-white"
                            >
                              <option value="mixx">Mixx by Yas (Togocom)</option>
                              <option value="flooz">Moov Money (Flooz)</option>
                              <option value="card">Carte Bancaire / Visa</option>
                            </select>
                          </div>
                          <div>
                            <label className="text-[11px] font-medium text-gray-600 dark:text-gray-400">Nom du titulaire de la carte</label>
                            <input
                              type="text"
                              value={primaryCardHolder}
                              onChange={(e) => setPrimaryCardHolder(e.target.value)}
                              placeholder="Ex: KOFFI MENSAH"
                              className="w-full mt-1 rounded-md border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 placeholder-gray-400 focus:border-brand-600 focus:outline-none dark:border-[#262626] dark:bg-[#141414] dark:text-white"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <div className="sm:col-span-2">
                            <label className="text-[11px] font-medium text-gray-600 dark:text-gray-400">Numéro de carte (16 chiffres)</label>
                            <input
                              type="text"
                              value={primaryCardNumber}
                              onChange={(e) => {
                                const raw = e.target.value.replace(/\D/g, '').slice(0, 16)
                                const formatted = raw.replace(/(\d{4})(?=\d)/g, '$1 ')
                                setPrimaryCardNumber(formatted)
                              }}
                              placeholder="4000 1234 5678 9010"
                              className="w-full mt-1 rounded-md border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 placeholder-gray-400 focus:border-brand-600 focus:outline-none dark:border-[#262626] dark:bg-[#141414] dark:text-white"
                            />
                          </div>
                          <div>
                            <label className="text-[11px] font-medium text-gray-600 dark:text-gray-400">Date d'expiration</label>
                            <input
                              type="text"
                              value={primaryCardExpiry}
                              onChange={(e) => {
                                let raw = e.target.value.replace(/\D/g, '').slice(0, 4)
                                if (raw.length >= 3) raw = `${raw.slice(0, 2)}/${raw.slice(2)}`
                                setPrimaryCardExpiry(raw)
                              }}
                              placeholder="MM/AA"
                              className="w-full mt-1 rounded-md border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 placeholder-gray-400 focus:border-brand-600 focus:outline-none dark:border-[#262626] dark:bg-[#141414] dark:text-white"
                            />
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label className="text-[11px] font-medium text-gray-600 dark:text-gray-400">Opérateur</label>
                          <select
                            value={primaryOperator}
                            onChange={(e) => setPrimaryOperator(e.target.value as 'mixx' | 'flooz' | 'card')}
                            className="w-full mt-1 rounded-md border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 focus:border-brand-600 focus:outline-none dark:border-[#262626] dark:bg-[#141414] dark:text-white"
                          >
                            <option value="mixx">Mixx by Yas (Togocom)</option>
                            <option value="flooz">Moov Money (Flooz)</option>
                            <option value="card">Carte Bancaire / Visa</option>
                          </select>
                        </div>

                        <div>
                          <label className="text-[11px] font-medium text-gray-600 dark:text-gray-400">Numéro de téléphone (+228)</label>
                          <input
                            type="tel"
                            value={primaryPhone}
                            onChange={(e) => setPrimaryPhone(e.target.value)}
                            placeholder="Ex: +228 90 12 34 56"
                            className="w-full mt-1 rounded-md border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 placeholder-gray-400 focus:border-brand-600 focus:outline-none dark:border-[#262626] dark:bg-[#141414] dark:text-white"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Coordonnées additionnelles de secours (2e, 3e, 4e moyens) */}
                  {additionalSettingsPayments.map((item, index) => {
                    const countLabel =
                      index === 0
                        ? 'Second numéro de secours'
                        : index === 1
                        ? '3ᵉ numéro de secours'
                        : index === 2
                        ? '4ᵉ numéro de secours'
                        : `${index + 2}ᵉ moyen de secours`

                    return (
                      <div
                        key={item.id}
                        className="space-y-2.5 p-3 rounded-lg border border-gray-200 dark:border-[#262626] bg-gray-50/50 dark:bg-[#1a1a1a]/50 animate-in fade-in"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-gray-900 dark:text-white">
                            {countLabel}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveSettingsPayment(item.id)}
                            className="text-[11px] text-red-500 hover:text-red-700 flex items-center gap-1 font-medium transition-colors"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>Supprimer</span>
                          </button>
                        </div>

                        {item.operator === 'card' ? (
                          <div className="space-y-2 pt-1">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <div>
                                <label className="text-[11px] font-medium text-gray-600 dark:text-gray-400">Opérateur</label>
                                <select
                                  value={item.operator}
                                  onChange={(e) => handleUpdateSettingsPayment(item.id, { operator: e.target.value as 'mixx' | 'flooz' | 'card' })}
                                  className="w-full mt-1 rounded-md border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 focus:border-brand-600 focus:outline-none dark:border-[#262626] dark:bg-[#141414] dark:text-white"
                                >
                                  <option value="card">Carte Bancaire / Visa</option>
                                  <option value="mixx">Mixx by Yas (Togocom)</option>
                                  <option value="flooz">Moov Money (Flooz)</option>
                                </select>
                              </div>
                              <div>
                                <label className="text-[11px] font-medium text-gray-600 dark:text-gray-400">Nom du titulaire de la carte</label>
                                <input
                                  type="text"
                                  value={item.cardHolder || ''}
                                  onChange={(e) => handleUpdateSettingsPayment(item.id, { cardHolder: e.target.value })}
                                  placeholder="Ex: KOFFI MENSAH"
                                  className="w-full mt-1 rounded-md border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 placeholder-gray-400 focus:border-brand-600 focus:outline-none dark:border-[#262626] dark:bg-[#141414] dark:text-white"
                                />
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <div className="sm:col-span-2">
                                <label className="text-[11px] font-medium text-gray-600 dark:text-gray-400">Numéro de carte (16 chiffres)</label>
                                <input
                                  type="text"
                                  value={item.cardNumber || ''}
                                  onChange={(e) => {
                                    const raw = e.target.value.replace(/\D/g, '').slice(0, 16)
                                    const formatted = raw.replace(/(\d{4})(?=\d)/g, '$1 ')
                                    handleUpdateSettingsPayment(item.id, { cardNumber: formatted })
                                  }}
                                  placeholder="4000 1234 5678 9010"
                                  className="w-full mt-1 rounded-md border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 placeholder-gray-400 focus:border-brand-600 focus:outline-none dark:border-[#262626] dark:bg-[#141414] dark:text-white"
                                />
                              </div>
                              <div>
                                <label className="text-[11px] font-medium text-gray-600 dark:text-gray-400">Date d'expiration</label>
                                <input
                                  type="text"
                                  value={item.cardExpiry || ''}
                                  onChange={(e) => {
                                    let raw = e.target.value.replace(/\D/g, '').slice(0, 4)
                                    if (raw.length >= 3) raw = `${raw.slice(0, 2)}/${raw.slice(2)}`
                                    handleUpdateSettingsPayment(item.id, { cardExpiry: raw })
                                  }}
                                  placeholder="MM/AA"
                                  className="w-full mt-1 rounded-md border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 placeholder-gray-400 focus:border-brand-600 focus:outline-none dark:border-[#262626] dark:bg-[#141414] dark:text-white"
                                />
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <div>
                              <label className="text-[11px] font-medium text-gray-600 dark:text-gray-400">Opérateur</label>
                              <select
                                value={item.operator}
                                onChange={(e) => handleUpdateSettingsPayment(item.id, { operator: e.target.value as 'mixx' | 'flooz' | 'card' })}
                                className="w-full mt-1 rounded-md border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 focus:border-brand-600 focus:outline-none dark:border-[#262626] dark:bg-[#141414] dark:text-white"
                              >
                                <option value="flooz">Moov Money (Flooz)</option>
                                <option value="mixx">Mixx by Yas (Togocom)</option>
                                <option value="card">Carte Bancaire / Visa</option>
                              </select>
                            </div>

                            <div>
                              <label className="text-[11px] font-medium text-gray-600 dark:text-gray-400">Numéro de téléphone (+228)</label>
                              <input
                                type="tel"
                                value={item.phone}
                                onChange={(e) => handleUpdateSettingsPayment(item.id, { phone: e.target.value })}
                                placeholder="Ex: +228 98 76 54 32"
                                className="w-full mt-1 rounded-md border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 placeholder-gray-400 focus:border-brand-600 focus:outline-none dark:border-[#262626] dark:bg-[#141414] dark:text-white"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  })}

                  {additionalSettingsPayments.length < 4 && (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={handleAddSettingsPayment}
                      className="w-full border-dashed flex items-center justify-center gap-1.5 text-xs py-2"
                    >
                      <Plus className="h-3.5 w-3.5 text-brand-600" />
                      <span>
                        {additionalSettingsPayments.length === 0
                          ? 'Ajouter un second moyen de réception (Mixx, Flooz ou Carte)'
                          : additionalSettingsPayments.length === 1
                          ? 'Ajouter un 3ᵉ moyen de réception (Mixx, Flooz ou Carte)'
                          : additionalSettingsPayments.length === 2
                          ? 'Ajouter un 4ᵉ moyen de réception (Mixx, Flooz ou Carte)'
                          : 'Ajouter un autre moyen de réception'}
                      </span>
                    </Button>
                  )}

                  <div className="flex items-center gap-2 pt-2">
                    <Button
                      size="sm"
                      onClick={handleSavePayment}
                      loading={savingPayment}
                      className="bg-brand-600 hover:bg-brand-700 text-white"
                    >
                      Enregistrer les numéros
                    </Button>

                    {paymentSaved && (
                      <span className="flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 ml-2">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Coordonnées enregistrées
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modale de Paiement & Renouvellement */}
      <PaymentModal
        open={isRenewModalOpen}
        onClose={() => setIsRenewModalOpen(false)}
        totalAmount={SUBSCRIPTION_PLANS_CONFIG[selectedRenewalPlan]?.price || 15000}
        restaurantName={`Abonnement SaaS ${SUBSCRIPTION_PLANS_CONFIG[selectedRenewalPlan]?.name}`}
        defaultPhone={restaurant?.payment_phone_primary || undefined}
        defaultCustomerName={restaurant?.owner_name || undefined}
        subscriptionContext={
          restaurant && selectedRenewalPlan !== 'trial'
            ? { restaurantId: restaurant.id, plan: selectedRenewalPlan }
            : undefined
        }
        onPaymentSuccess={handleRenewSuccess}
      />
    </div>
  )
}
