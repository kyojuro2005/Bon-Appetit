import { useState, useEffect } from 'react'
import { Download, X, Share, PlusSquare, Smartphone } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export function PWAInstallBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [isIOS, setIsIOS] = useState(false)
  const [isStandalone, setIsStandalone] = useState(false)
  const [showIOSModal, setShowIOSModal] = useState(false)
  const [bannerDismissed, setBannerDismissed] = useState(false)

  useEffect(() => {
    // Vérifier si l'application tourne déjà en mode PWA standalone
    const isStandaloneMode =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true

    setIsStandalone(isStandaloneMode)

    // Détection iOS Safari
    const userAgent = window.navigator.userAgent.toLowerCase()
    const isIosDevice = /iphone|ipad|ipod/.test(userAgent)
    setIsIOS(isIosDevice)

    // Événement d'installation Android/Chromium
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault()
      setDeferredPrompt(e as BeforeInstallPromptEvent)
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    }
  }, [])

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt()
      const choiceResult = await deferredPrompt.userChoice
      if (choiceResult.outcome === 'accepted') {
        setDeferredPrompt(null)
      }
    } else if (isIOS) {
      setShowIOSModal(true)
    }
  }

  // Ne pas afficher si déjà installé ou fermé
  if (isStandalone || bannerDismissed || (!deferredPrompt && !isIOS)) {
    return null
  }

  return (
    <>
      <div className="relative border-b border-brand-200 bg-brand-50/90 px-3 py-2 text-xs dark:border-brand-900/40 dark:bg-brand-950/40">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white">
              <Smartphone className="h-3.5 w-3.5" />
            </div>
            <p className="font-medium text-brand-950 dark:text-brand-200 text-[11px] leading-tight">
              Installez l'application pour commander en 1 clic
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={handleInstallClick}
              className="inline-flex items-center gap-1 rounded bg-brand-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-brand-700 transition-colors"
            >
              <Download className="h-3 w-3" />
              <span>Installer</span>
            </button>

            <button
              onClick={() => setBannerDismissed(true)}
              className="p-1 text-brand-700 hover:text-brand-900 dark:text-brand-300"
              title="Fermer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Guide visuel d'installation pour iOS Safari */}
      <Modal
        open={showIOSModal}
        onClose={() => setShowIOSModal(false)}
        title="Installer sur iPhone / iPad"
      >
        <div className="space-y-4 text-xs text-gray-700 dark:text-gray-300">
          <p>
            Pour installer l'application sur votre écran d'accueil sans passer par l'App Store :
          </p>

          <div className="space-y-3 rounded-xl bg-gray-50 p-4 dark:bg-[#181818]">
            <div className="flex items-start gap-3">
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white font-bold text-[10px]">
                1
              </div>
              <p className="leading-snug">
                Touchez l'icône de <strong>Partage</strong>{' '}
                <Share className="inline h-3.5 w-3.5 text-blue-500" /> dans la barre de navigation Safari.
              </p>
            </div>

            <div className="flex items-start gap-3">
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white font-bold text-[10px]">
                2
              </div>
              <p className="leading-snug">
                Faites défiler vers le bas et touchez <strong>Sur l'écran d'accueil</strong>{' '}
                <PlusSquare className="inline h-3.5 w-3.5 text-gray-500" />.
              </p>
            </div>

            <div className="flex items-start gap-3">
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white font-bold text-[10px]">
                3
              </div>
              <p className="leading-snug">
                Touchez <strong>Ajouter</strong> en haut à droite. L'icône de Bon Appétit apparaîtra sur votre téléphone !
              </p>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Button
              size="sm"
              onClick={() => setShowIOSModal(false)}
              className="bg-brand-600 hover:bg-brand-700 text-white"
            >
              J'ai compris
            </Button>
          </div>
        </div>
      </Modal>
    </>
  )
}
