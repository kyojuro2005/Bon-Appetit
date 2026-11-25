import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { CartItem, MenuItem } from '@/types'
import { getItemEffectivePrice } from '@/lib/utils'

interface CartState {
  items: CartItem[]
  addItem: (item: MenuItem | CartItem, quantity?: number) => void
  removeItem: (menuItemId: string) => void
  updateQuantity: (menuItemId: string, quantity: number) => void
  clearCart: () => void
  total: () => number
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      addItem: (item, qty = 1) => {
        const menuItem: MenuItem = 'menuItem' in item ? item.menuItem : item
        const quantityToAdd = 'quantity' in item ? item.quantity : qty

        const existing = get().items.find((i) => i.menuItem.id === menuItem.id)
        if (existing) {
          set({
            items: get().items.map((i) =>
              i.menuItem.id === menuItem.id
                ? { ...i, quantity: i.quantity + quantityToAdd }
                : i
            ),
          })
        } else {
          set({ items: [...get().items, { menuItem, quantity: quantityToAdd }] })
        }
      },
      removeItem: (menuItemId) =>
        set({ items: get().items.filter((i) => i.menuItem.id !== menuItemId) }),
      updateQuantity: (menuItemId, quantity) => {
        if (quantity <= 0) {
          get().removeItem(menuItemId)
          return
        }
        set({
          items: get().items.map((i) =>
            i.menuItem.id === menuItemId ? { ...i, quantity } : i
          ),
        })
      },
      clearCart: () => set({ items: [] }),
      total: () =>
        get().items.reduce((sum, i) => sum + getItemEffectivePrice(i.menuItem) * i.quantity, 0),
    }),
    { name: 'bon-appetit-cart' }
  )
)
