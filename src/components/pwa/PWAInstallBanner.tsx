import { useState, useEffect } from 'react'
import { Download, X, Share, PlusSquare, Smartphone } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { AppLogo } from '@/components/ui/AppLogo'
import { usePwaStore } from '@/stores/pwaStore'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const POPUP_DEFERRED_KEY = 'bon_appetit_client_pwa_later'
const BANNER_DISMISSED_KEY = 'bon_appetit_client_pwa_closed'

function readSessionFlag(key: string): boolean {
  try {
    return sessionStorage.getItem(key) === '1'
  } catch {
    return false
  }
}

function writeSessionFlag(key: string, value: boolean): void {
  try {
    if (value) {
      sessionStorage.setItem(key, '1')
    } else {
      sessionStorage.removeItem(key)
    }
  } catch {
    // Ignorer si sessionStorage est restreint
  }
}

export function PWAInstallBanner() {
  const {
    deferredPrompt: storePrompt,
    isInstalled: storeInstalled,
    setDeferredPrompt: setStorePrompt,
    setIsInstalled: setStoreInstalled,
  } = usePwaStore()
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [isIOS, setIsIOS] = useState(false)
  const [isStandalone, setIsStandalone] = useState(false)
  const [showIOSModal, setShowIOSModal] = useState(false)
  const [popupDeferred, setPopupDeferred] = useState(() => readSessionFlag(POPUP_DEFERRED_KEY))
  const [bannerDismissed, setBannerDismissed] = useState(() => readSessionFlag(BANNER_DISMISSED_KEY))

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

  const activePrompt = (storePrompt || deferredPrompt) as BeforeInstallPromptEvent | null

  const handleDeferPopup = () => {
    setPopupDeferred(true)
    writeSessionFlag(POPUP_DEFERRED_KEY, true)
  }

  const handleDismissBanner = () => {
    setPopupDeferred(true)
    setBannerDismissed(true)
    writeSessionFlag(POPUP_DEFERRED_KEY, true)
    writeSessionFlag(BANNER_DISMISSED_KEY, true)
  }

  const handleInstallClick = async () => {
    if (activePrompt) {
      try {
        await activePrompt.prompt()
        const choiceResult = await activePrompt.userChoice
        if (choiceResult.outcome === 'accepted') {
          setDeferredPrompt(null)
          setStorePrompt(null)
          setStoreInstalled(true)
          handleDismissBanner()
        } else {
          handleDeferPopup()
        }
      } catch {
        handleDeferPopup()
      }
    } else if (isIOS) {
      handleDeferPopup()
      setShowIOSModal(true)
    }
  }

  // Ne pas afficher si déjà installé ou fermé
  if (isStandalone || storeInstalled || bannerDismissed || (!activePrompt && !isIOS)) {
    return null
  }

  return (
    <>
      {!popupDeferred && !showIOSModal && (
        <div
          onClick={handleDeferPopup}
          role="dialog"
          aria-modal="true"
          aria-labelledby="client-pwa-install-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px] animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-sm rounded-2xl border border-[#EADBCE] bg-[#FAF6F1] p-6 text-center shadow-2xl dark:border-[#3A322D] dark:bg-[#1A1715]"
          >
            <button
              type="button"
              onClick={handleDeferPopup}
              aria-label="Plus tard"
              className="absolute right-3.5 top-3.5 rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-[#EFE6DC] hover:text-gray-700 dark:text-stone-400 dark:hover:bg-[#2C2622] dark:hover:text-stone-200"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mx-auto mb-3.5 flex items-center justify-center">
              <AppLogo size="md" showText={false} />
            </div>

            <h2
              id="client-pwa-install-title"
              className="text-lg font-bold tracking-tight text-gray-900 dark:text-stone-100"
            >
              Installer l&apos;application
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-gray-600 dark:text-stone-300">
              Installez l&apos;application pour suivre facilement votre commande en temps réel et commander plus rapidement.
            </p>

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleInstallClick}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-700"
              >
                <Download className="h-4 w-4" />
                <span>Installer l&apos;application</span>
              </button>

              <button
                type="button"
                onClick={handleDeferPopup}
                className="w-full rounded-xl border border-[#EADBCE] bg-white px-4 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-[#F3EBE1] dark:border-[#3A322D] dark:bg-[#241E1B] dark:text-stone-300 dark:hover:bg-[#2C2622]"
              >
                Plus tard
              </button>
            </div>
          </div>
        </div>
      )}

      {popupDeferred && (
        <div className="relative border-b border-brand-200 bg-brand-50/90 px-3 py-2 text-xs dark:border-brand-900/40 dark:bg-brand-950/40">
          <div className="mx-auto flex max-w-lg items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white">
                <Smartphone className="h-3.5 w-3.5" />
              </div>
              <p className="font-medium text-brand-950 dark:text-brand-200 text-[11px] leading-tight">
                Installez l&apos;application pour suivre facilement votre commande
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleInstallClick}
                className="inline-flex items-center gap-1 rounded bg-brand-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-brand-700 transition-colors"
              >
                <Download className="h-3 w-3" />
                <span>Installer</span>
              </button>

              <button
                type="button"
                onClick={handleDismissBanner}
                className="p-1 text-brand-700 hover:text-brand-900 dark:text-brand-300"
                title="Fermer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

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
