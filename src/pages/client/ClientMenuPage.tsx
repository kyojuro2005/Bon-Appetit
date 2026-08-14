import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import {
  Search,
  ShoppingBag,
  UtensilsCrossed,
  Plus,
  Minus,
  Phone,
  Store,
} from 'lucide-react'
import {
  fetchRestaurantBySlug,
  fetchMenuItems,
} from '@/services/api'
import { formatPrice } from '@/lib/utils'
import { useCartStore } from '@/stores/cartStore'
import type { MenuItem, Restaurant } from '@/types'
import { MENU_CATEGORIES } from '@/types'

export function ClientMenuPage() {
  const { slug } = useParams<{ slug: string }>()
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null)
  const [items, setItems] = useState<MenuItem[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string>('Toutes')

  const { items: cartItems, addItem, updateQuantity, removeItem, total } = useCartStore()

  useEffect(() => {
    if (!slug) return
    setLoading(true)

    fetchRestaurantBySlug(slug).then((resto) => {
      setRestaurant(resto)
      if (resto) {
        fetchMenuItems(resto.id).then((menu) => {
          setItems(menu)
          setLoading(false)
        })
      } else {
        setLoading(false)
      }
    })
  }, [slug])

  const getItemQuantityInCart = (menuItemId: string) => {
    const item = cartItems.find((i) => i.menuItem.id === menuItemId)
    return item ? item.quantity : 0
  }

  const handleAdd = (item: MenuItem) => {
    if (!item.is_available) return
    addItem(item)
  }

  const handleDecrease = (item: MenuItem) => {
    const currentQty = getItemQuantityInCart(item.id)
    if (currentQty <= 1) {
      removeItem(item.id)
    } else {
      updateQuantity(item.id, currentQty - 1)
    }
  }

  const filteredItems = items.filter((item) => {
    const matchesSearch =
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.description && item.description.toLowerCase().includes(searchQuery.toLowerCase()))

    const matchesCat =
      selectedCategory === 'Toutes' || item.category === selectedCategory

    return matchesSearch && matchesCat
  })

  const totalCartCount = cartItems.reduce((acc, i) => acc + i.quantity, 0)
  const totalCartAmount = total()

  if (loading) {
    return (
      <div className="p-4 max-w-lg mx-auto space-y-4">
        <div className="h-28 animate-pulse rounded-2xl bg-gray-200 dark:bg-[#181818]" />
        <div className="h-10 animate-pulse rounded-xl bg-gray-200 dark:bg-[#181818]" />
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl bg-gray-200 dark:bg-[#181818]" />
          ))}
        </div>
      </div>
    )
  }

  if (!restaurant) {
    return (
      <div className="p-8 text-center max-w-sm mx-auto">
        <Store className="mx-auto h-12 w-12 text-gray-400" />
        <h2 className="mt-3 text-base font-bold text-gray-900 dark:text-white">Restaurant introuvable</h2>
        <p className="mt-1 text-xs text-gray-500">
          Vérifiez le lien ou le QR Code scanné.
        </p>
      </div>
    )
  }

  return (
    <div className="p-4 max-w-lg mx-auto space-y-4">
      {/* Bannière du Restaurant */}
      <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm dark:border-[#262626] dark:bg-[#141414]">
        <div className="flex items-center gap-3">
          {restaurant.logo_url ? (
            <img
              src={restaurant.logo_url}
              alt={restaurant.name}
              className="h-14 w-14 rounded-xl object-cover border border-gray-200 dark:border-[#333]"
            />
          ) : (
            <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-brand-600 text-white font-bold text-lg">
              {restaurant.name.charAt(0).toUpperCase()}
            </div>
          )}

          <div className="flex-1 min-w-0">
            <h1 className="text-base font-bold text-gray-900 dark:text-white truncate">
              {restaurant.name}
            </h1>
            <p className="text-[11px] text-gray-500">
              Spécialités culinaires • Lomé, Togo
            </p>
            {restaurant.owner_phone && (
              <a
                href={`tel:${restaurant.owner_phone}`}
                className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-brand-600 dark:text-brand-400 hover:underline"
              >
                <Phone className="h-3 w-3" />
                <span>{restaurant.owner_phone}</span>
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Barre de Recherche */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          placeholder="Rechercher un plat, une boisson..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full rounded-xl border border-gray-200 bg-white py-2 pl-9 pr-3 text-xs text-gray-900 placeholder-gray-400 focus:border-brand-600 focus:outline-none dark:border-[#262626] dark:bg-[#141414] dark:text-white"
        />
      </div>

      {/* Catégories de Filtre */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-4 px-4 scrollbar-none">
        {['Toutes', ...MENU_CATEGORIES].map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              selectedCategory === cat
                ? 'bg-brand-600 text-white shadow-sm'
                : 'bg-white text-gray-700 hover:bg-gray-100 dark:bg-[#141414] dark:text-gray-300 dark:hover:bg-[#202020] border border-gray-200 dark:border-[#262626]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Liste des Plats */}
      <div className="space-y-3">
        {filteredItems.map((item) => {
          const qty = getItemQuantityInCart(item.id)
          return (
            <div
              key={item.id}
              className={`flex gap-3 rounded-xl border border-gray-200 bg-white p-3 shadow-sm transition-all dark:border-[#262626] dark:bg-[#141414] ${
                !item.is_available ? 'opacity-60 bg-gray-50 dark:bg-[#111]' : ''
              }`}
            >
              {/* Photo ou Placeholder */}
              <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-gray-100 dark:bg-[#202020]">
                {item.image_url ? (
                  <img
                    src={item.image_url}
                    alt={item.name}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-gray-400">
                    <UtensilsCrossed className="h-6 w-6" />
                  </div>
                )}
                {!item.is_available && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/60">
                    <span className="rounded bg-red-600 px-1.5 py-0.5 text-[8px] font-bold uppercase text-white">
                      Rupture
                    </span>
                  </div>
                )}
              </div>

              {/* Infos Plat */}
              <div className="flex flex-1 flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-1">
                    <h3 className="text-xs font-bold text-gray-900 dark:text-white line-clamp-1">
                      {item.name}
                    </h3>
                  </div>
                  {item.description && (
                    <p className="mt-0.5 text-[11px] text-gray-500 dark:text-gray-400 line-clamp-2 leading-relaxed">
                      {item.description}
                    </p>
                  )}
                </div>

                <div className="mt-2 flex items-center justify-between">
                  <span className="text-xs font-bold text-brand-600 dark:text-brand-400">
                    {formatPrice(item.price)}
                  </span>

                  {/* Contrôleur Quantité / Bouton Ajouter */}
                  {item.is_available ? (
                    qty > 0 ? (
                      <div className="flex items-center gap-1.5 rounded-lg bg-gray-100 dark:bg-[#202020] p-0.5 border border-gray-200 dark:border-[#333]">
                        <button
                          onClick={() => handleDecrease(item)}
                          className="flex h-6 w-6 items-center justify-center rounded-md bg-white dark:bg-[#141414] text-gray-700 dark:text-gray-200 shadow-xs hover:bg-gray-50"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-5 text-center text-xs font-bold text-gray-900 dark:text-white">
                          {qty}
                        </span>
                        <button
                          onClick={() => handleAdd(item)}
                          className="flex h-6 w-6 items-center justify-center rounded-md bg-brand-600 text-white shadow-xs hover:bg-brand-700"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => handleAdd(item)}
                        className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-xs hover:bg-brand-700 transition-colors"
                      >
                        <Plus className="h-3 w-3" />
                        <span>Ajouter</span>
                      </button>
                    )
                  ) : (
                    <span className="text-[10px] font-semibold text-gray-400 italic">
                      Non disponible
                    </span>
                  )}
                </div>
              </div>
            </div>
          )
        })}

        {filteredItems.length === 0 && (
          <div className="rounded-xl border border-dashed border-gray-200 p-8 text-center dark:border-[#333]">
            <UtensilsCrossed className="mx-auto h-8 w-8 text-gray-400" />
            <p className="mt-2 text-xs font-semibold text-gray-900 dark:text-white">
              Aucun plat dans cette catégorie
            </p>
          </div>
        )}
      </div>

      {/* Barre Flottante Panier Sticky */}
      {totalCartCount > 0 && (
        <div className="fixed bottom-16 left-0 right-0 z-30 px-4 max-w-lg mx-auto">
          <Link
            to={`/client/${slug}/cart`}
            className="flex items-center justify-between rounded-xl bg-brand-600 px-4 py-3 text-white shadow-lg hover:bg-brand-700 transition-all animate-in slide-in-from-bottom-2"
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/20 font-bold text-xs">
                {totalCartCount}
              </div>
              <div>
                <p className="text-[11px] font-medium text-white/90">Panier en cours</p>
                <p className="text-xs font-bold">{formatPrice(totalCartAmount)}</p>
              </div>
            </div>

            <div className="flex items-center gap-1 text-xs font-bold bg-white text-brand-600 px-3 py-1.5 rounded-lg shadow-sm">
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>Voir la commande</span>
            </div>
          </Link>
        </div>
      )}
    </div>
  )
}
