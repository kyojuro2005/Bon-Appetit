import { create } from 'zustand'

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

interface PwaState {
  deferredPrompt: BeforeInstallPromptEvent | null
  justSignedUp: boolean
  isInstalled: boolean
  setDeferredPrompt: (e: BeforeInstallPromptEvent | null) => void
  setJustSignedUp: (val: boolean) => void
  setIsInstalled: (val: boolean) => void
}

export const usePwaStore = create<PwaState>((set) => ({
  deferredPrompt: null,
  justSignedUp: false,
  isInstalled:
    typeof window !== 'undefined' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as { standalone?: boolean }).standalone === true),
  setDeferredPrompt: (deferredPrompt) => set({ deferredPrompt }),
  setJustSignedUp: (justSignedUp) => set({ justSignedUp }),
  setIsInstalled: (isInstalled) => set({ isInstalled }),
}))
