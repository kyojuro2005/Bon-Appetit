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
  MapPin,
  Navigation,
  Flame,
  Star,
  CheckCircle2,
} from 'lucide-react'
import {
  fetchRestaurantBySlug,
  fetchMenuItems,
  fetchRestaurantRatingSummary,
  fetchRestaurantReviews,
} from '@/services/api'
import { formatPrice, getItemDiscountPercent, formatDateTime } from '@/lib/utils'
import { useCartStore } from '@/stores/cartStore'
import { useTranslation } from '@/i18n/translations'
import { Modal } from '@/components/ui/Modal'
import type { MenuItem, Restaurant, RestaurantReview } from '@/types'
import { MENU_CATEGORIES } from '@/types'

export function ClientMenuPage() {
  const { slug } = useParams<{ slug: string }>()
  const { t } = useTranslation()
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null)
  const [items, setItems] = useState<MenuItem[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string>('Toutes')

  // Avis clients & notation
  const [ratingSummary, setRatingSummary] = useState<{ average: number; count: number }>({ average: 5.0, count: 0 })
  const [reviewsModalOpen, setReviewsModalOpen] = useState(false)
  const [reviewsList, setReviewsList] = useState<RestaurantReview[]>([])
  const [loadingReviews, setLoadingReviews] = useState(false)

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
        fetchRestaurantRatingSummary(resto.id).then(setRatingSummary)
      } else {
        setLoading(false)
      }
    })
  }, [slug])

  const handleOpenReviews = async () => {
    if (!restaurant) return
    setReviewsModalOpen(true)
    setLoadingReviews(true)
    const data = await fetchRestaurantReviews(restaurant.id)
    setReviewsList(data)
    setLoadingReviews(false)
  }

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

  const promoItemsCount = items.filter(
    (item) => item.is_promo && item.promo_price && item.promo_price > 0 && item.promo_price < item.price
  ).length

  const filteredItems = items.filter((item) => {
    const matchesSearch =
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.description && item.description.toLowerCase().includes(searchQuery.toLowerCase()))

    const matchesCat =
      selectedCategory === 'Toutes'
        ? true
        : selectedCategory === 'Promotions'
        ? Boolean(item.is_promo && item.promo_price && item.promo_price < item.price)
        : item.category === selectedCategory

    return matchesSearch && matchesCat
  })

  const totalCartCount = cartItems.reduce((acc, i) => acc + i.quantity, 0)
  const totalCartAmount = total()

  if (loading) {
    return (
      <div className="p-4 max-w-lg mx-auto space-y-4">
        <div className="h-28 animate-pulse rounded-2xl bg-stone-200 dark:bg-[#181818]" />
        <div className="h-10 animate-pulse rounded-xl bg-stone-200 dark:bg-[#181818]" />
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl bg-stone-200 dark:bg-[#181818]" />
          ))}
        </div>
      </div>
    )
  }

  if (!restaurant) {
    return (
      <div className="p-8 text-center max-w-sm mx-auto">
        <Store className="mx-auto h-12 w-12 text-stone-400" />
        <h2 className="mt-3 text-base font-bold text-stone-900 dark:text-white">Restaurant introuvable</h2>
        <p className="mt-1 text-xs text-stone-500">
          Vérifiez le lien ou le QR Code scanné.
        </p>
      </div>
    )
  }

  return (
    <div className="p-4 max-w-lg mx-auto space-y-4">
      {/* Bannière du Restaurant */}
      <div className="rounded-2xl border border-[#EADBCE] bg-white p-4 shadow-sm dark:border-[#2C2622] dark:bg-[#1A1715]">
        <div className="flex items-center gap-3">
          {restaurant.logo_url ? (
            <img
              src={restaurant.logo_url}
              alt={restaurant.name}
              className="h-14 w-14 rounded-xl object-cover border border-[#EADBCE] dark:border-[#2C2622]"
            />
          ) : (
            <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-brand-600 text-white font-bold text-lg">
              {restaurant.name.charAt(0).toUpperCase()}
            </div>
          )}

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold text-stone-900 dark:text-white truncate">
                {restaurant.name}
              </h1>
              <button
                type="button"
                onClick={handleOpenReviews}
                className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/40 hover:bg-amber-100 transition-colors shrink-0"
                title="Consulter les avis clients vérifiés"
              >
                <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                <span>{ratingSummary.count > 0 ? ratingSummary.average.toFixed(1) : '5.0'}</span>
                <span className="text-amber-600 dark:text-amber-400 font-normal">({ratingSummary.count})</span>
              </button>
            </div>

            <p className="text-[11px] text-stone-500 flex items-center gap-1 truncate mt-0.5">
              <MapPin className="h-3 w-3 text-brand-600 shrink-0" />
              <span>
                {restaurant.district
                  ? `${restaurant.district}, ${restaurant.city || 'Lomé'}`
                  : (restaurant.city ? `${restaurant.city}, Togo` : 'Lomé, Togo')}
              </span>
              {restaurant.landmark && (
                <span className="text-stone-400 font-normal truncate">({restaurant.landmark})</span>
              )}
            </p>

            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              {restaurant.owner_phone && (
                <a
                  href={`tel:${restaurant.owner_phone}`}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-600 dark:text-brand-400 hover:underline"
                >
                  <Phone className="h-3 w-3" />
                  <span>{restaurant.owner_phone}</span>
                </a>
              )}

              {restaurant.latitude && restaurant.longitude ? (
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${restaurant.latitude},${restaurant.longitude}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded bg-[#FFE6C7] px-2 py-0.5 text-[10px] font-bold text-[#8A6F5A] hover:bg-[#FFB26B]/50 transition-colors dark:bg-[#2C2622] dark:text-[#FFE6C7]"
                  title="Ouvrir l'itinéraire Google Maps"
                >
                  <Navigation className="h-2.5 w-2.5 text-brand-600" />
                  <span>Itinéraire GPS</span>
                </a>
              ) : restaurant.district ? (
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${restaurant.name} ${restaurant.district} ${restaurant.city || 'Lomé'} Togo`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded bg-[#FFE6C7] px-2 py-0.5 text-[10px] font-bold text-[#8A6F5A] hover:bg-[#FFB26B]/50 transition-colors dark:bg-[#2C2622] dark:text-[#FFE6C7]"
                  title="Voir sur Google Maps"
                >
                  <MapPin className="h-2.5 w-2.5 text-brand-600" />
                  <span>Voir sur Maps</span>
                </a>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {/* Bannière d'Annonce & Promotions du Restaurant */}
      {restaurant.promo_banner_active && restaurant.promo_banner && (
        <div className="flex items-center gap-3 rounded-2xl border border-[#FFB26B]/70 bg-gradient-to-r from-[#FFE6C7] via-[#FFF3E4] to-[#FAF6F1] p-3 text-xs text-[#8A6F5A] dark:border-[#8A6F5A]/50 dark:from-[#201C18] dark:to-[#1A1715] dark:text-[#FFE6C7] shadow-xs animate-in fade-in duration-300">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-xs">
            <Flame className="h-4 w-4" />
          </div>
          <div className="flex-1 min-w-0">
            <span className="font-bold text-brand-700 dark:text-brand-400 uppercase text-[9px] tracking-wider block">
              Offre & Annonce Spéciale
            </span>
            <p className="font-semibold text-xs leading-snug line-clamp-2">
              {restaurant.promo_banner}
            </p>
          </div>
        </div>
      )}

      {/* Barre de Recherche */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
        <input
          type="text"
          placeholder={t.clientMenu.search_placeholder}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full rounded-xl border border-[#EADBCE] bg-white py-2 pl-9 pr-3 text-xs text-stone-900 placeholder-stone-400 focus:border-brand-600 focus:outline-none dark:border-[#2C2622] dark:bg-[#1A1715] dark:text-white"
        />
      </div>

      {/* Catégories de Filtre */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-4 px-4 scrollbar-none">
        {promoItemsCount > 0 && (
          <button
            onClick={() => setSelectedCategory('Promotions')}
            className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors flex items-center gap-1 ${
              selectedCategory === 'Promotions'
                ? 'bg-brand-600 text-white shadow-sm'
                : 'bg-[#FFE6C7]/60 text-[#8A6F5A] hover:bg-[#FFE6C7] dark:bg-[#201C18] dark:text-[#FFE6C7] border border-[#EADBCE] dark:border-[#2C2622]'
            }`}
          >
            <Flame className="h-3.5 w-3.5 text-brand-600" />
            <span>{t.clientMenu.promo_tab} ({promoItemsCount})</span>
          </button>
        )}

        {['Toutes', ...MENU_CATEGORIES].map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              selectedCategory === cat
                ? 'bg-brand-600 text-white shadow-sm'
                : 'bg-white text-stone-700 hover:bg-[#FFE6C7]/40 dark:bg-[#1A1715] dark:text-stone-300 dark:hover:bg-[#201C18] border border-[#EADBCE] dark:border-[#2C2622]'
            }`}
          >
            {cat === 'Toutes' ? t.clientMenu.all_categories : cat}
          </button>
        ))}
      </div>

      {/* Liste des Plats */}
      <div className="space-y-3">
        {filteredItems.map((item) => {
          const qty = getItemQuantityInCart(item.id)
          const isPromoActive = Boolean(item.is_promo && item.promo_price && item.promo_price > 0 && item.promo_price < item.price)
          const discount = getItemDiscountPercent(item)

          return (
            <div
              key={item.id}
              className={`flex gap-3 rounded-xl border border-[#EADBCE] bg-white p-3 shadow-sm transition-all dark:border-[#2C2622] dark:bg-[#1A1715] ${
                !item.is_available ? 'opacity-60 bg-stone-50 dark:bg-[#111]' : ''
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

                {/* Badge Promotion */}
                {isPromoActive && item.is_available && (
                  <div className="absolute top-1 left-1 flex items-center gap-0.5 rounded-md bg-brand-600 px-1.5 py-0.5 text-[8px] font-extrabold text-white shadow-xs">
                    <Flame className="h-2.5 w-2.5" />
                    <span>{item.promo_label || (discount ? `-${discount}%` : 'PROMO')}</span>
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
                  {isPromoActive ? (
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-xs font-bold text-brand-600 dark:text-brand-400">
                        {formatPrice(item.promo_price!)}
                      </span>
                      <span className="text-[10px] text-stone-400 line-through">
                        {formatPrice(item.price)}
                      </span>
                      {discount && (
                        <span className="rounded bg-[#FFE6C7] px-1 py-0.2 text-[8px] font-bold text-[#8A6F5A] dark:bg-[#2C2622] dark:text-[#FFE6C7]">
                          -{discount}%
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="text-xs font-bold text-brand-600 dark:text-brand-400">
                      {formatPrice(item.price)}
                    </span>
                  )}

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
                        <span>{t.clientMenu.add_to_cart}</span>
                      </button>
                    )
                  ) : (
                    <span className="text-[10px] font-semibold text-gray-400 italic">
                      {t.clientMenu.no_items}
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
              {t.clientMenu.no_items}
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
                <p className="text-[11px] font-medium text-white/90">{t.clientCart.your_cart}</p>
                <p className="text-xs font-bold">{formatPrice(totalCartAmount)}</p>
              </div>
            </div>

            <div className="flex items-center gap-1 text-xs font-bold bg-white text-brand-600 px-3 py-1.5 rounded-lg shadow-sm">
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>{t.clientMenu.cart_total}</span>
            </div>
          </Link>
        </div>
      )}

      {/* Modal Avis Clients Vérifiés */}
      <Modal
        open={reviewsModalOpen}
        onClose={() => setReviewsModalOpen(false)}
        title={t.clientMenu.reviews_title}
      >
        <div className="space-y-4">
          {/* Note globale */}
          <div className="flex items-center justify-between rounded-xl border border-[#EADBCE] bg-[#FAF6F1] p-3.5 dark:border-[#2C2622] dark:bg-[#141210]">
            <div className="flex items-center gap-3">
              <div className="text-2xl font-black text-stone-900 dark:text-white">
                {ratingSummary.count > 0 ? ratingSummary.average.toFixed(1) : '5.0'}
              </div>
              <div>
                <div className="flex items-center gap-0.5 text-amber-400">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      className={`h-3.5 w-3.5 ${
                        star <= Math.round(ratingSummary.average)
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-stone-300 dark:text-stone-600'
                      }`}
                    />
                  ))}
                </div>
                <p className="text-[10px] text-stone-500 mt-0.5">
                  Basé sur {ratingSummary.count} avis de clients réels
                </p>
              </div>
            </div>

            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800">
              <CheckCircle2 className="h-3 w-3" />
              100% Vérifiés
            </span>
          </div>

          {/* Liste des avis */}
          {loadingReviews ? (
            <div className="py-8 text-center text-xs text-stone-500">
              Chargement des avis...
            </div>
          ) : reviewsList.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <Star className="mx-auto h-8 w-8 text-amber-300" />
              <p className="text-xs font-semibold text-stone-800 dark:text-stone-200">
                Soyez le premier à donner votre avis !
              </p>
              <p className="text-[11px] text-stone-500 max-w-xs mx-auto">
                Chaque client peut noter et commenter son repas après avoir validé sa commande au restaurant.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {reviewsList.map((rev) => (
                <div
                  key={rev.id}
                  className="rounded-xl border border-[#EADBCE] bg-white p-3 dark:border-[#2C2622] dark:bg-[#1A1715] space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-stone-900 dark:text-white">
                      {rev.customer_name || 'Client vérifié'}
                    </span>
                    <span className="text-[10px] text-stone-400">
                      {formatDateTime(rev.created_at)}
                    </span>
                  </div>

                  <div className="flex items-center gap-0.5 text-amber-400">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`h-3 w-3 ${
                          star <= rev.rating
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-stone-200 dark:text-stone-700'
                        }`}
                      />
                    ))}
                  </div>

                  {rev.comment && (
                    <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed italic">
                      "{rev.comment}"
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>
    </div>
  )
}
