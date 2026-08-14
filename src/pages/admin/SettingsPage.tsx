import { useState } from 'react'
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
  ChevronRight,
  ArrowLeft,
  CheckCircle2,
} from 'lucide-react'
import { AdminPageHeader } from '@/components/layout/AdminLayout'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { useAuthStore } from '@/stores/authStore'
import { useThemeStore } from '@/stores/themeStore'
import { updateRestaurant, logActivity, uploadRestaurantLogo } from '@/services/api'
import { getClientUrl, hashPassword } from '@/lib/utils'

type SettingSection = 'info' | 'logo' | 'theme' | 'lock' | 'qr' | null

export function SettingsPage() {
  const restaurant = useAuthStore((s) => s.restaurant)
  const setRestaurant = useAuthStore((s) => s.setRestaurant)
  const setLocked = useAuthStore((s) => s.setLocked)
  const { theme, setTheme } = useThemeStore()

  // Navigation interne entre les sous-pages de paramètres
  const [activeSection, setActiveSection] = useState<SettingSection>(null)

  // Infos restaurant
  const [restaurantName, setRestaurantName] = useState(restaurant?.name || '')
  const [ownerName, setOwnerName] = useState(restaurant?.owner_name || '')
  const [ownerPhone, setOwnerPhone] = useState(restaurant?.owner_phone || '')
  const [savingInfo, setSavingInfo] = useState(false)
  const [infoSaved, setInfoSaved] = useState(false)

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
    printWindow.document.write(`
      <html><head><title>QR Code — ${restaurant.name}</title>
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
        <h1>${restaurant.name}</h1>
        <p>Scannez ce QR code pour consulter notre menu et passer commande.</p>
        <img src="data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svgData)))}" alt="QR Code" />
        <p class="url">${clientUrl}</p>
        <p class="cta">BON APPÉTIT !</p>
      </div>
      </body></html>
    `)
    printWindow.document.close()
    printWindow.focus()
    setTimeout(() => printWindow.print(), 500)
  }

  // Liste des sections de réglages
  const menuItems = [
    {
      id: 'info' as const,
      title: 'Informations du restaurant',
      desc: restaurant?.name || 'Nom, responsable et téléphone',
      icon: Building2,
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
      desc: theme === 'dark' ? 'Sombre (Rouge vif & Noir)' : 'Clair (Rouge & Blanc)',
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
      title: 'QR Code — Accès client',
      desc: 'Téléchargement & impression chevalet',
      icon: QrCode,
    },
  ]

  return (
    <div>
      <AdminPageHeader
        title="Paramètres"
        subtitle={
          activeSection
            ? menuItems.find((m) => m.id === activeSection)?.title
            : 'Gérez et personnalisez votre établissement'
        }
      />

      <div className="p-4 lg:p-6 max-w-2xl mx-auto">
        {/* ========================================================================= */}
        {/* VUE 1 : MENU PRINCIPAL DES PARAMÈTRES (5 RUBRIQUES ÉLÉGANTES ET COMPACTES) */}
        {/* ========================================================================= */}
        {!activeSection && (
          <div className="space-y-2">
            <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-[#262626] dark:bg-[#141414] divide-y divide-gray-100 dark:divide-[#202020]">
              {menuItems.map(({ id, title, desc, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => setActiveSection(id)}
                  className="flex w-full items-center justify-between px-4 py-3.5 text-left transition-colors hover:bg-gray-50 dark:hover:bg-[#1a1a1a]"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gray-100 dark:bg-[#202020] text-gray-700 dark:text-gray-300">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-gray-900 dark:text-white">{title}</p>
                      <p className="text-[11px] text-gray-500 dark:text-gray-400">{desc}</p>
                    </div>
                  </div>

                  <ChevronRight className="h-4 w-4 text-gray-400 shrink-0" />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* VUE 2 : SOUS-PAGE DÉDIÉE (QUAND ON CLIQUE SUR UNE RUBRIQUE)                */}
        {/* ========================================================================= */}
        {activeSection && (
          <div className="space-y-4">
            {/* Bouton Retour élégant */}
            <button
              onClick={() => setActiveSection(null)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Retour aux paramètres</span>
            </button>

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

            {/* Contenu : QR Code — Accès client */}
            {activeSection === 'qr' && (
              <div className="rounded-xl border border-gray-200 bg-white p-5 dark:border-[#262626] dark:bg-[#141414] space-y-4">
                <div className="border-b border-gray-100 pb-3 dark:border-[#202020]">
                  <h2 className="text-sm font-bold text-gray-900 dark:text-white">
                    QR Code — Accès client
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
          </div>
        )}
      </div>
    </div>
  )
}
