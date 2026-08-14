import { useEffect } from 'react'
import { useThemeStore } from '@/stores/themeStore'

export function useThemeEffect() {
  const theme = useThemeStore((s) => s.theme)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme])
}

export function usePwaInstall() {
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault()
      window.deferredPrompt = e as BeforeInstallPromptEvent
    }

    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  const promptInstall = async () => {
    const event = window.deferredPrompt
    if (!event) return false
    await event.prompt()
    const { outcome } = await event.userChoice
    window.deferredPrompt = undefined
    return outcome === 'accepted'
  }

  return { promptInstall }
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

declare global {
  interface Window {
    deferredPrompt?: BeforeInstallPromptEvent
  }
}
