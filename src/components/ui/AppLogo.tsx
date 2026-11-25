interface AppLogoProps {
  className?: string
  size?: 'sm' | 'md' | 'lg'
  showText?: boolean
  subtitle?: string
}

export function AppLogo({ className = '', size = 'md', showText = true, subtitle }: AppLogoProps) {
  const iconDimensions = {
    sm: 'h-7 w-7',
    md: 'h-9 w-9',
    lg: 'h-11 w-11',
  }[size]

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      {/* Emblème SVG Haute Définition */}
      <div className={`relative flex shrink-0 items-center justify-center rounded-xl bg-brand-600 shadow-sm ${iconDimensions}`}>
        <svg
          viewBox="0 0 40 40"
          className="h-5/6 w-5/6 text-white"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Poignée cloche */}
          <circle cx="20" cy="8" r="1.8" fill="currentColor" />
          <path d="M20 9.8V12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          {/* Dôme de la cloche */}
          <path
            d="M9.5 24.5C9.5 17 14 13.5 20 13.5C26 13.5 30.5 17 30.5 24.5H9.5Z"
            fill="currentColor"
          />
          {/* Bordure plateau */}
          <rect x="7.5" y="25" width="25" height="2.2" rx="1.1" fill="currentColor" />
          {/* Base assiette fine */}
          <path
            d="M11 29.5C14 31.5 26 31.5 29 29.5"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {showText && (
        <div className="leading-tight">
          <span className="block text-sm font-bold tracking-tight text-gray-900 dark:text-white">
            Bon Appétit
          </span>
          {subtitle ? (
            <span className="block max-w-[160px] truncate text-[11px] font-medium text-gray-500 dark:text-gray-400">
              {subtitle}
            </span>
          ) : (
            <span className="block text-[10px] uppercase tracking-wider text-brand-600 dark:text-brand-400 font-semibold">
              Restauration Pro
            </span>
          )}
        </div>
      )}
    </div>
  )
}
