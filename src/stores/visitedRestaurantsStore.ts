import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Restaurant } from '@/types'

export interface VisitedRestaurant {
  id: string
  slug: string
  name: string
  logo_url?: string | null
  city?: string | null
  district?: string | null
  lastVisitedAt: string
}

interface VisitedRestaurantsState {
  restaurants: VisitedRestaurant[]
  recordVisit: (restaurant: Restaurant) => void
  removeVisit: (slug: string) => void
}

export const useVisitedRestaurantsStore = create<VisitedRestaurantsState>()(
  persist(
    (set, get) => ({
      restaurants: [],
      recordVisit: (restaurant) => {
        const entry: VisitedRestaurant = {
          id: restaurant.id,
          slug: restaurant.slug,
          name: restaurant.name,
          logo_url: restaurant.logo_url || null,
          city: restaurant.city || null,
          district: restaurant.district || null,
          lastVisitedAt: new Date().toISOString(),
        }
        const filtered = get().restaurants.filter((r) => r.slug !== restaurant.slug && r.id !== restaurant.id)
        set({ restaurants: [entry, ...filtered] })
      },
      removeVisit: (slug) => {
        set({ restaurants: get().restaurants.filter((r) => r.slug !== slug) })
      },
    }),
    { name: 'bon-appetit-visited-restaurants' }
  )
)
