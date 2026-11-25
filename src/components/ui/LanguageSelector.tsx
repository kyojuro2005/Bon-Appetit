import { Globe } from 'lucide-react'
import { useTranslation } from '@/i18n/translations'
import type { Language } from '@/stores/languageStore'

interface LanguageSelectorProps {
  variant?: 'compact' | 'full'
  className?: string
}

export function LanguageSelector({ variant = 'compact', className = '' }: LanguageSelectorProps) {
  const { language, setLanguage, toggleLanguage, t } = useTranslation()

  if (variant === 'compact') {
    return (
      <button
        onClick={toggleLanguage}
        className={`flex h-8 items-center gap-1.5 rounded-lg border border-[#EADBCE] px-2 text-xs font-bold text-stone-700 hover:bg-[#FFE6C7]/50 dark:border-[#2C2622] dark:text-stone-300 dark:hover:bg-[#201C18] transition-colors ${className}`}
        title={language === 'fr' ? 'Switch to English' : 'Passer en Français'}
        aria-label="Changer de langue"
      >
        <Globe className="h-3.5 w-3.5 text-brand-600" />
        <span className="uppercase text-[11px] tracking-wide">
          {language === 'fr' ? 'FR' : 'EN'}
        </span>
      </button>
    )
  }

  const languages: { code: Language; label: string; badge: string; sub: string }[] = [
    { code: 'fr', label: t.clientSettings.french, badge: 'FR', sub: 'Français (par défaut)' },
    { code: 'en', label: t.clientSettings.english, badge: 'EN', sub: 'English version' },
  ]

  return (
    <div className={`grid grid-cols-2 gap-2.5 ${className}`}>
      {languages.map(({ code, label, badge, sub }) => {
        const isActive = language === code
        return (
          <button
            key={code}
            type="button"
            onClick={() => setLanguage(code)}
            className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-all ${
              isActive
                ? 'border-brand-600 bg-brand-50/40 text-brand-900 shadow-xs ring-1 ring-brand-600 dark:bg-brand-950/20 dark:text-brand-300 dark:border-brand-500'
                : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50 dark:border-[#262626] dark:bg-[#1c1c1c] dark:text-gray-300 dark:hover:bg-[#222]'
            }`}
          >
            <div className="flex items-center justify-between w-full">
              <span className="rounded-md bg-stone-100 px-2 py-0.5 font-mono text-xs font-bold text-stone-700 dark:bg-[#262626] dark:text-stone-300 border border-stone-200 dark:border-[#333]">
                {badge}
              </span>
              {isActive && (
                <span className="inline-flex h-2 w-2 rounded-full bg-brand-600 dark:bg-brand-400" />
              )}
            </div>
            <span className="text-xs font-bold">{label}</span>
            <span className="text-[10px] text-gray-400 dark:text-gray-500">{sub}</span>
          </button>
        )
      })}
    </div>
  )
}
