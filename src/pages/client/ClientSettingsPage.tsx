import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Sun, Moon, Phone, MapPin, Store, Smartphone } from 'lucide-react'
import { useThemeStore } from '@/stores/themeStore'
import { fetchRestaurantBySlug } from '@/services/api'
import type { Restaurant } from '@/types'

export function ClientSettingsPage() {
  const { slug } = useParams<{ slug: string }>()
  const { theme, setTheme } = useThemeStore()
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null)

  useEffect(() => {
    if (slug) {
      fetchRestaurantBySlug(slug).then(setRestaurant)
    }
  }, [slug])

  return (
    <div className="p-4 max-w-lg mx-auto space-y-4">
      <div className="border-b border-gray-100 dark:border-[#202020] pb-3">
        <h1 className="text-base font-bold text-gray-900 dark:text-white">
          Paramètres & À propos
        </h1>
        <p className="text-xs text-gray-500">
          Personnalisation de l'affichage et informations du restaurant
        </p>
      </div>

      {/* Thème visuel */}
      <div className="rounded-xl border border-gray-200 bg-white p-4 dark:border-[#262626] dark:bg-[#141414] space-y-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-gray-900 dark:text-white">
          {theme === 'dark' ? <Moon className="h-4 w-4 text-brand-500" /> : <Sun className="h-4 w-4 text-amber-500" />}
          <span>Thème d'affichage</span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            onClick={() => setTheme('light')}
            className={`flex items-center justify-center gap-2 rounded-lg border p-2.5 text-xs font-semibold transition-all ${
              theme === 'light'
                ? 'border-brand-600 bg-white text-brand-600 shadow-sm ring-1 ring-brand-600'
                : 'border-gray-200 bg-gray-50 text-gray-600 hover:bg-white dark:border-[#262626] dark:bg-[#1c1c1c] dark:text-gray-400'
            }`}
          >
            <Sun className="h-3.5 w-3.5 text-amber-500" />
            <span>Mode Clair</span>
          </button>

          <button
            onClick={() => setTheme('dark')}
            className={`flex items-center justify-center gap-2 rounded-lg border p-2.5 text-xs font-semibold transition-all ${
              theme === 'dark'
                ? 'border-brand-600 bg-[#0d0d0d] text-brand-400 shadow-sm ring-1 ring-brand-600'
                : 'border-gray-200 bg-gray-50 text-gray-600 hover:bg-white dark:border-[#262626] dark:bg-[#1c1c1c] dark:text-gray-400'
            }`}
          >
            <Moon className="h-3.5 w-3.5 text-brand-500" />
            <span>Mode Sombre</span>
          </button>
        </div>
      </div>

      {/* Informations du Restaurant */}
      {restaurant && (
        <div className="rounded-xl border border-gray-200 bg-white p-4 dark:border-[#262626] dark:bg-[#141414] space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-gray-900 dark:text-white">
            <Store className="h-4 w-4 text-brand-600" />
            <span>À propos de {restaurant.name}</span>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300">
              <MapPin className="h-3.5 w-3.5 text-gray-400 shrink-0" />
              <span>Lomé, Togo</span>
            </div>

            {restaurant.owner_phone && (
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-gray-100 dark:border-[#202020]">
                <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300">
                  <Phone className="h-3.5 w-3.5 text-gray-400 shrink-0" />
                  <span>{restaurant.owner_phone}</span>
                </div>
                <a
                  href={`tel:${restaurant.owner_phone}`}
                  className="rounded-md bg-brand-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-brand-700 transition-colors"
                >
                  Appeler
                </a>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Application Web & PWA */}
      <div className="rounded-xl border border-gray-200 bg-white p-4 dark:border-[#262626] dark:bg-[#141414] space-y-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-gray-900 dark:text-white">
          <Smartphone className="h-4 w-4 text-brand-600" />
          <span>Application Bon Appétit</span>
        </div>
        <p className="text-[11px] text-gray-500 leading-relaxed">
          Cette application fonctionne directement sans installation obligatoire. Vous pouvez l'ajouter à votre écran d'accueil pour la retrouver instantanément lors de vos prochaines visites.
        </p>
      </div>

      {/* Footer Branding */}
      <div className="pt-4 text-center">
        <p className="text-[10px] text-gray-400 font-medium">
          Propulsé par <strong>Bon Appétit</strong> • Togo 🇹🇬
        </p>
      </div>
    </div>
  )
}
