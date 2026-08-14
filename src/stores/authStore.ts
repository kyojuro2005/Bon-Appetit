import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { User } from '@supabase/supabase-js'
import type { Restaurant, UserRole } from '@/types'
import { config } from '@/config'

interface AuthState {
  user: User | null
  restaurant: Restaurant | null
  role: UserRole | null
  isMaster: boolean
  isLocked: boolean
  setUser: (user: User | null) => void
  setRestaurant: (restaurant: Restaurant | null) => void
  setRole: (role: UserRole | null) => void
  setLocked: (locked: boolean) => void
  logout: () => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      restaurant: null,
      role: null,
      isMaster: false,
      isLocked: false,
      setUser: (user) => {
        const isMaster = user?.email?.toLowerCase() === config.master.email.toLowerCase()
        set({
          user,
          isMaster,
          role: user ? (isMaster ? 'master' : 'restaurant_owner') : null,
          ...(isMaster ? { restaurant: null } : {}),
        })
      },
      setRestaurant: (restaurant) => set({ restaurant }),
      setRole: (role) => set({ role }),
      setLocked: (isLocked) => set({ isLocked }),
      logout: () => set({ user: null, restaurant: null, role: null, isMaster: false, isLocked: false }),
    }),
    {
      name: 'bon-appetit-auth',
      partialize: (state) => ({ isLocked: state.isLocked }),
    }
  )
)
