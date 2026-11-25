import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Sun, Moon, Phone, MapPin, Store, Smartphone, Navigation, Globe } from 'lucide-react'
import { useThemeStore } from '@/stores/themeStore'
import { useTranslation } from '@/i18n/translations'
import { LanguageSelector } from '@/components/ui/LanguageSelector'
import { fetchRestaurantBySlug } from '@/services/api'
import type { Restaurant } from '@/types'

export function ClientSettingsPage() {
  const { slug } = useParams<{ slug: string }>()
  const { theme, setTheme } = useThemeStore()
  const { t } = useTranslation()
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null)

  useEffect(() => {
    if (slug) {
      fetchRestaurantBySlug(slug).then(setRestaurant)
    }
  }, [slug])

  return (
    <div className="p-4 max-w-lg mx-auto space-y-4 pb-20">
      <div className="border-b border-gray-100 dark:border-[#202020] pb-3">
        <h1 className="text-base font-bold text-gray-900 dark:text-white">
          {t.clientSettings.title}
        </h1>
        <p className="text-xs text-gray-500">
          {t.clientSettings.subtitle}
        </p>
      </div>

      {/* Choix de la Langue */}
      <div className="rounded-xl border border-gray-200 bg-white p-4 dark:border-[#262626] dark:bg-[#141414] space-y-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-gray-900 dark:text-white">
          <Globe className="h-4 w-4 text-brand-600" />
          <span>{t.clientSettings.language_title}</span>
        </div>
        <p className="text-[11px] text-gray-500">
          {t.clientSettings.language_subtitle}
        </p>
        <LanguageSelector variant="full" />
      </div>

      {/* Thème visuel */}
      <div className="rounded-xl border border-gray-200 bg-white p-4 dark:border-[#262626] dark:bg-[#141414] space-y-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-gray-900 dark:text-white">
          {theme === 'dark' ? <Moon className="h-4 w-4 text-brand-500" /> : <Sun className="h-4 w-4 text-amber-500" />}
          <span>{t.clientSettings.theme_title}</span>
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
            <span>{t.clientSettings.light_mode}</span>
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
            <span>{t.clientSettings.dark_mode}</span>
          </button>
        </div>
      </div>

      {/* Informations du Restaurant */}
      {restaurant && (
        <div className="rounded-xl border border-[#EADBCE] bg-white p-4 dark:border-[#2C2622] dark:bg-[#1A1715] space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-stone-900 dark:text-white">
            <Store className="h-4 w-4 text-brand-600" />
            <span>{t.clientSettings.about_restaurant.replace('{name}', restaurant.name)}</span>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="flex items-start gap-2 text-stone-600 dark:text-stone-300">
              <MapPin className="h-3.5 w-3.5 text-brand-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-stone-900 dark:text-white">
                  {restaurant.district
                    ? `${restaurant.district}, ${restaurant.city || 'Lomé'}`
                    : (restaurant.city ? `${restaurant.city}, Togo` : 'Lomé, Togo')}
                </p>
                {restaurant.landmark && (
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                    {t.clientMenu.landmark_prefix} {restaurant.landmark}
                  </p>
                )}
              </div>
            </div>

            {/* Bouton Itinéraire Google Maps */}
            <div>
              <a
                href={
                  restaurant.latitude && restaurant.longitude
                    ? `https://www.google.com/maps/dir/?api=1&destination=${restaurant.latitude},${restaurant.longitude}`
                    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${restaurant.name} ${restaurant.district || ''} ${restaurant.city || 'Lomé'} Togo`)}`
                }
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#EADBCE] bg-[#FAF6F1] py-2 text-xs font-bold text-[#8A6F5A] hover:bg-[#FFE6C7] dark:border-[#2C2622] dark:bg-[#201C18] dark:text-[#FFE6C7] transition-colors shadow-xs"
              >
                <Navigation className="h-3.5 w-3.5 text-brand-600" />
                <span>{t.clientSettings.directions}</span>
              </a>
            </div>

            {restaurant.owner_phone && (
              <div className="pt-2 border-t border-gray-100 dark:border-[#222]">
                <a
                  href={`tel:${restaurant.owner_phone}`}
                  className="inline-flex items-center gap-2 text-xs font-semibold text-brand-600 hover:underline"
                >
                  <Phone className="h-3.5 w-3.5" />
                  <span>{t.clientSettings.call_restaurant} ({restaurant.owner_phone})</span>
                </a>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mention de version */}
      <div className="text-center pt-2 text-[10px] text-gray-400">
        <p className="flex items-center justify-center gap-1">
          <Smartphone className="h-3 w-3" />
          <span>Bon Appétit PWA · Togo</span>
        </p>
      </div>
    </div>
  )
}
