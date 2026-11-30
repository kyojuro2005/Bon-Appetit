import { Download, Smartphone, Monitor, Share, X } from 'lucide-react'
import { usePwaStore } from '@/stores/pwaStore'
import { Button } from '@/components/ui/Button'
import { AppLogo } from '@/components/ui/AppLogo'

export function PwaInstallPrompt() {
  const { deferredPrompt, justSignedUp, isInstalled, setDeferredPrompt, setJustSignedUp, setIsInstalled } =
    usePwaStore()

  if (!justSignedUp || isInstalled) return null

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent.toLowerCase() : ''
  const isIos = /iphone|ipad|ipod/.test(ua)

  const handleInstall = async () => {
    if (!deferredPrompt) return
    await deferredPrompt.prompt()
    const choice = await deferredPrompt.userChoice
    if (choice.outcome === 'accepted') {
      setIsInstalled(true)
    }
    setDeferredPrompt(null)
    setJustSignedUp(false)
  }

  const handleClose = () => {
    setJustSignedUp(false)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <div className="fixed inset-0 bg-black/50 backdrop-blur-[1px]" onClick={handleClose} />
      <div className="relative z-10 w-full max-w-md rounded-t-2xl sm:rounded-2xl bg-white p-6 shadow-xl border border-gray-200 dark:bg-[#1A1715] dark:border-[#2C2622] space-y-4">
        <button
          type="button"
          onClick={handleClose}
          aria-label="Fermer"
          className="absolute top-4 right-4 rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-[#262626] dark:hover:text-gray-200"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-3 pr-6">
          <AppLogo size="md" showText={false} />
          <div>
            <h3 className="text-base font-bold text-gray-900 dark:text-white">
              Installer Bon Appétit sur votre appareil
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Accédez à votre restaurant en 1 clic depuis votre écran d'accueil ou bureau.
            </p>
          </div>
        </div>

        <div className="rounded-xl bg-gray-50 dark:bg-[#141210] border border-gray-200 dark:border-[#2C2622] p-3.5 space-y-2 text-xs text-gray-600 dark:text-gray-300">
          <div className="flex items-center gap-2 font-semibold text-gray-800 dark:text-gray-200">
            <Monitor className="h-4 w-4 text-brand-600 shrink-0" />
            <Smartphone className="h-4 w-4 text-brand-600 shrink-0" />
            <span>Compatible PC, Mac, Android et iPhone</span>
          </div>

          {deferredPrompt ? (
            <p>
              Cliquez sur le bouton ci-dessous pour installer l'application directement sur votre appareil.
            </p>
          ) : isIos ? (
            <p className="leading-relaxed">
              Sur iPhone/iPad : appuyez sur l'icône <Share className="inline h-3.5 w-3.5 text-brand-600 mx-0.5" />{' '}
              <strong>Partager</strong> dans Safari puis sélectionnez <strong>« Sur l'écran d'accueil »</strong>.
            </p>
          ) : (
            <p className="leading-relaxed">
              Pour installer sur votre appareil, cliquez sur l'icône d'installation dans la barre d'adresse de votre navigateur (ou menu <strong>⋮ &gt; Installer l'application</strong>).
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <Button type="button" variant="ghost" onClick={handleClose} className="text-xs">
            Plus tard
          </Button>
          {deferredPrompt ? (
            <Button
              type="button"
              onClick={handleInstall}
              className="bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs flex items-center gap-1.5"
            >
              <Download className="h-4 w-4" />
              <span>Installer l'application</span>
            </Button>
          ) : (
            <Button
              type="button"
              onClick={handleClose}
              className="bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs"
            >
              Compris
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
