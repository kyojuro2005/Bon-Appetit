import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { CartItem, MenuItem } from '@/types'
import { getItemEffectivePrice } from '@/lib/utils'

interface CartState {
  activeRestaurantId: string | null
  cartsByRestaurant: Record<string, CartItem[]>
  items: CartItem[]
  setActiveRestaurant: (restaurantId: string) => void
  addItem: (item: MenuItem | CartItem, quantity?: number) => void
  removeItem: (menuItemId: string) => void
  updateQuantity: (menuItemId: string, quantity: number) => void
  clearCart: () => void
  total: () => number
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      activeRestaurantId: null,
      cartsByRestaurant: {},
      items: [],
      setActiveRestaurant: (restaurantId) => {
        const existing = get().cartsByRestaurant[restaurantId] || []
        set({
          activeRestaurantId: restaurantId,
          items: existing,
        })
      },
      addItem: (item, qty = 1) => {
        const menuItem: MenuItem = 'menuItem' in item ? item.menuItem : item
        const quantityToAdd = 'quantity' in item ? item.quantity : qty
        const restId = menuItem.restaurant_id || get().activeRestaurantId || 'default'

        const currentList = get().cartsByRestaurant[restId] || []
        const existing = currentList.find((i) => i.menuItem.id === menuItem.id)
        const updatedList = existing
          ? currentList.map((i) =>
              i.menuItem.id === menuItem.id
                ? { ...i, quantity: i.quantity + quantityToAdd }
                : i
            )
          : [...currentList, { menuItem, quantity: quantityToAdd }]

        set({
          activeRestaurantId: restId,
          cartsByRestaurant: {
            ...get().cartsByRestaurant,
            [restId]: updatedList,
          },
          items: updatedList,
        })
      },
      removeItem: (menuItemId) => {
        const restId = get().activeRestaurantId || 'default'
        const currentList = get().cartsByRestaurant[restId] || get().items
        const updatedList = currentList.filter((i) => i.menuItem.id !== menuItemId)
        set({
          cartsByRestaurant: {
            ...get().cartsByRestaurant,
            [restId]: updatedList,
          },
          items: updatedList,
        })
      },
      updateQuantity: (menuItemId, quantity) => {
        if (quantity <= 0) {
          get().removeItem(menuItemId)
          return
        }
        const restId = get().activeRestaurantId || 'default'
        const currentList = get().cartsByRestaurant[restId] || get().items
        const updatedList = currentList.map((i) =>
          i.menuItem.id === menuItemId ? { ...i, quantity } : i
        )
        set({
          cartsByRestaurant: {
            ...get().cartsByRestaurant,
            [restId]: updatedList,
          },
          items: updatedList,
        })
      },
      clearCart: () => {
        const restId = get().activeRestaurantId || 'default'
        set({
          cartsByRestaurant: {
            ...get().cartsByRestaurant,
            [restId]: [],
          },
          items: [],
        })
      },
      total: () =>
        get().items.reduce((sum, i) => sum + getItemEffectivePrice(i.menuItem) * i.quantity, 0),
    }),
    { name: 'bon-appetit-cart' }
  )
)
