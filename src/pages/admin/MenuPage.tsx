import { useEffect, useState } from 'react'
import { Plus, Search, Upload, X, UtensilsCrossed, BookOpen, Megaphone, Flame, CheckCircle2, BadgePercent } from 'lucide-react'
import { AdminPageHeader } from '@/components/layout/AdminLayout'
import { MenuItemCard } from '@/components/menu/MenuItemCard'
import { FoodCatalogModal } from '@/components/menu/FoodCatalogModal'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { Modal } from '@/components/ui/Modal'
import { useAuthStore } from '@/stores/authStore'
import {
  fetchMenuItems,
  createMenuItem,
  updateMenuItem,
  deleteMenuItem,
  uploadMenuImage,
  toggleMenuItemAvailability,
  updateRestaurant,
  logActivity,
} from '@/services/api'
import { formatPrice } from '@/lib/utils'
import type { MenuItem } from '@/types'
import { MENU_CATEGORIES } from '@/types'

const emptyForm = {
  name: '',
  description: '',
  price: '',
  promo_price: '',
  is_promo: false,
  promo_label: '',
  category: 'Plats principaux',
  image_url: '',
}

export function MenuPage() {
  const restaurant = useAuthStore((s) => s.restaurant)
  const setRestaurant = useAuthStore((s) => s.setRestaurant)
  const [items, setItems] = useState<MenuItem[]>([])
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<MenuItem | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [loading, setLoading] = useState(false)
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string>('Toutes')
  const [catalogModalOpen, setCatalogModalOpen] = useState(false)

  // Bannière d'annonce / Promo du restaurant
  const [bannerModalOpen, setBannerModalOpen] = useState(false)
  const [promoBanner, setPromoBanner] = useState(restaurant?.promo_banner || '')
  const [promoBannerActive, setPromoBannerActive] = useState(restaurant?.promo_banner_active ?? false)
  const [savingBanner, setSavingBanner] = useState(false)
  const [bannerSaved, setBannerSaved] = useState(false)

  const loadItems = async () => {
    if (!restaurant) return
    const data = await fetchMenuItems(restaurant.id)
    setItems(data)
  }

  useEffect(() => {
    loadItems()
  }, [restaurant])

  const openCreate = () => {
    setEditing(null)
    setForm(emptyForm)
    setImageFile(null)
    setImagePreview(null)
    setModalOpen(true)
  }

  const openEdit = (item: MenuItem) => {
    setEditing(item)
    setForm({
      name: item.name,
      description: item.description || '',
      price: String(item.price),
      promo_price: item.promo_price ? String(item.promo_price) : '',
      is_promo: Boolean(item.is_promo),
      promo_label: item.promo_label || '',
      category: item.category || 'Plats principaux',
      image_url: item.image_url || '',
    })
    setImageFile(null)
    setImagePreview(item.image_url || null)
    setModalOpen(true)
  }

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setImageFile(file)
      const previewUrl = URL.createObjectURL(file)
      setImagePreview(previewUrl)
    }
  }

  const handleRemoveImage = () => {
    setImageFile(null)
    setImagePreview(null)
    setForm({ ...form, image_url: '' })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!restaurant) return
    setLoading(true)

    try {
      let imageUrl = form.image_url
      if (imageFile) {
        const uploaded = await uploadMenuImage(imageFile, restaurant.id)
        if (uploaded) imageUrl = uploaded
      }

      const payload = {
        restaurant_id: restaurant.id,
        name: form.name.trim(),
        description: form.description?.trim() || null,
        price: parseInt(form.price, 10) || 0,
        promo_price: form.is_promo && form.promo_price ? parseInt(form.promo_price, 10) : null,
        is_promo: form.is_promo,
        promo_label: form.is_promo && form.promo_label.trim() ? form.promo_label.trim() : null,
        category: form.category,
        image_url: imageUrl || null,
        is_available: editing ? editing.is_available : true,
        sort_order: editing ? editing.sort_order : items.length,
      }

      if (editing) {
        await updateMenuItem(editing.id, payload)
        await logActivity(restaurant.id, 'menu_update', `Plat modifié : ${form.name}`)
      } else {
        await createMenuItem(payload)
        await logActivity(restaurant.id, 'menu_create', `Plat ajouté : ${form.name}`)
      }

      setModalOpen(false)
      loadItems()
    } catch (err) {
      console.error('Erreur sauvegarde plat:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleToggleAvailability = async (item: MenuItem) => {
    if (!restaurant) return
    const newStatus = !item.is_available
    // Mise à jour optimiste
    setItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, is_available: newStatus } : i))
    )
    await toggleMenuItemAvailability(item.id, newStatus)
    await logActivity(
      restaurant.id,
      'menu_status',
      `Plat "${item.name}" marqué ${newStatus ? 'en stock' : 'en rupture'}`
    )
  }

  const handleDelete = async (id: string) => {
    if (!restaurant || !confirm('Supprimer ce plat du menu ?')) return
    const item = items.find((i) => i.id === id)
    await deleteMenuItem(id)
    if (item) {
      await logActivity(restaurant.id, 'menu_delete', `Plat supprimé : ${item.name}`)
    }
    loadItems()
  }

  // Ajout direct depuis le catalogue de référence
  const handleAddItemFromCatalog = async (
    itemData: Omit<MenuItem, 'id' | 'created_at' | 'updated_at'>
  ) => {
    if (!restaurant) return
    await createMenuItem(itemData)
    await logActivity(restaurant.id, 'menu_create', `Plat ajouté depuis le catalogue : ${itemData.name}`)
    await loadItems()
  }

  // Sauvegarde de la bannière promo générale
  const handleSaveBanner = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!restaurant) return
    setSavingBanner(true)
    const { data } = await updateRestaurant(restaurant.id, {
      promo_banner: promoBanner.trim() || null,
      promo_banner_active: promoBannerActive,
    })
    if (data) {
      setRestaurant(data)
      await logActivity(restaurant.id, 'settings', 'Bannière promotionnelle du restaurant mise à jour')
      setBannerSaved(true)
      setTimeout(() => {
        setBannerSaved(false)
        setBannerModalOpen(false)
      }, 1500)
    }
    setSavingBanner(false)
  }

  // Filtrage
  const promoCount = items.filter((i) => i.is_promo && i.promo_price && i.promo_price < i.price).length

  const filteredItems = items.filter((item) => {
    const matchesSearch =
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.description && item.description.toLowerCase().includes(searchQuery.toLowerCase()))

    const matchesCategory =
      selectedCategory === 'Toutes'
        ? true
        : selectedCategory === 'Promotions'
        ? Boolean(item.is_promo && item.promo_price && item.promo_price < item.price)
        : item.category === selectedCategory

    return matchesSearch && matchesCategory
  })

  return (
    <div>
      <AdminPageHeader
        title="Gestion du Menu"
        subtitle="Créez et gérez vos plats, photos et disponibilités en direct"
      />

      <div className="p-4 lg:p-8 space-y-6">
        {/* Barre d'action supérieure */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Rechercher un plat par nom ou ingrédient..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-lg border border-gray-200 bg-white py-2 pl-9 pr-4 text-sm text-gray-900 placeholder-gray-400 focus:border-brand-600 focus:outline-none dark:border-[#262626] dark:bg-[#141414] dark:text-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="secondary"
              onClick={() => setBannerModalOpen(true)}
              className="flex items-center gap-2 border border-[#EADBCE] dark:border-[#2C2622]"
              title="Configurer l'annonce ou la promo générale affichée à vos clients"
            >
              <Megaphone className="h-4 w-4 text-brand-600 dark:text-brand-400" />
              <span>
                Bannière Promo
                {restaurant?.promo_banner_active && (
                  <span className="ml-1.5 rounded-full bg-emerald-500 h-2 w-2 inline-block" />
                )}
              </span>
            </Button>

            <Button
              variant="secondary"
              onClick={() => setCatalogModalOpen(true)}
              className="flex items-center gap-2 border border-gray-200 dark:border-[#262626]"
            >
              <BookOpen className="h-4 w-4 text-brand-600 dark:text-brand-400" />
              <span>Catalogue & Recettes</span>
            </Button>

            <Button
              onClick={openCreate}
              className="flex items-center gap-2 bg-brand-600 hover:bg-brand-700 text-white"
            >
              <Plus className="h-4 w-4" />
              <span>Ajouter un plat</span>
            </Button>
          </div>
        </div>

        {/* Onglets des catégories & Promotions */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          {['Toutes', ...MENU_CATEGORIES].map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                selectedCategory === cat
                  ? 'bg-brand-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-[#1c1c1c] dark:text-gray-300 dark:hover:bg-[#262626]'
              }`}
            >
              {cat}
            </button>
          ))}

          {/* Filtre Promotions */}
          <button
            onClick={() => setSelectedCategory('Promotions')}
            className={`shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors flex items-center gap-1.5 ${
              selectedCategory === 'Promotions'
                ? 'bg-brand-600 text-white shadow-sm'
                : 'bg-[#FFE6C7]/60 text-[#8A6F5A] hover:bg-[#FFE6C7] dark:bg-[#201C18] dark:text-[#FFE6C7] border border-[#EADBCE] dark:border-[#2C2622]'
            }`}
          >
            <Flame className="h-3.5 w-3.5 text-brand-600" />
            <span>En promo ({promoCount})</span>
          </button>
        </div>

        {/* Grille des plats */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filteredItems.map((item) => (
            <MenuItemCard
              key={item.id}
              item={item}
              showActions
              onEdit={openEdit}
              onDelete={handleDelete}
              onToggleAvailability={handleToggleAvailability}
            />
          ))}

          {filteredItems.length === 0 && (
            <div className="col-span-full rounded-xl border border-dashed border-gray-300 p-12 text-center dark:border-[#333]">
              <UtensilsCrossed className="mx-auto h-10 w-10 text-gray-400" />
              <h3 className="mt-3 text-base font-semibold text-gray-900 dark:text-white">
                {items.length === 0 ? 'Aucun plat dans votre menu' : 'Aucun plat trouvé dans cette catégorie'}
              </h3>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400 max-w-sm mx-auto">
                {items.length === 0
                  ? 'Commencez par ajouter votre premier plat ou utilisez les exemples de spécialités togolaises pour démarrer.'
                  : 'Essayez de changer de catégorie ou de réinitialiser votre recherche.'}
              </p>
              {items.length === 0 && (
                <div className="mt-4 flex justify-center gap-3">
                  <Button onClick={openCreate} className="bg-brand-600 hover:bg-brand-700 text-white text-xs">
                    <Plus className="h-3.5 w-3.5" />
                    Ajouter un plat
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Modale Ajout / Modification Plat */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Modifier le plat' : 'Ajouter un plat au menu'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Nom du plat *"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Ex: Djenkoumé au Poulet Bicyclette"
            required
          />

          <div>
            <label className="block text-xs font-semibold uppercase text-gray-700 dark:text-gray-300 mb-1.5">
              Catégorie du plat *
            </label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 focus:border-brand-600 focus:outline-none dark:border-[#262626] dark:bg-[#141414] dark:text-white"
            >
              {MENU_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <Textarea
            label="Description & Ingrédients (optionnel)"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Ex: Accompagné de piment vert, oignons sautés et sauce tomate maison..."
            rows={3}
          />

          <Input
            label="Prix normal (FCFA) *"
            type="number"
            min="0"
            step="50"
            value={form.price}
            onChange={(e) => setForm({ ...form, price: e.target.value })}
            placeholder="Ex: 3500"
            required
          />

          {/* Bloc Promotion Spécifique au Plat */}
          <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-3.5 dark:border-[#2C2622] dark:bg-[#141210] space-y-3">
            <label className="flex items-center gap-2.5 cursor-pointer text-xs font-bold text-stone-900 dark:text-white">
              <input
                type="checkbox"
                checked={form.is_promo}
                onChange={(e) => setForm({ ...form, is_promo: e.target.checked })}
                className="rounded text-brand-600 focus:ring-brand-500 h-4 w-4"
              />
              <span className="flex items-center gap-1.5">
                <Flame className="h-4 w-4 text-brand-600" />
                <span>Activer un prix promotionnel pour ce plat</span>
              </span>
            </label>

            {form.is_promo && (
              <div className="space-y-3 pt-2 border-t border-gray-200 dark:border-[#2C2622]">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <Input
                    label="Prix Promotionnel (FCFA) *"
                    type="number"
                    min="0"
                    step="50"
                    value={form.promo_price}
                    onChange={(e) => setForm({ ...form, promo_price: e.target.value })}
                    placeholder="Ex: 2800"
                    required={form.is_promo}
                  />

                  <Input
                    label="Badge promotionnel (optionnel)"
                    value={form.promo_label}
                    onChange={(e) => setForm({ ...form, promo_label: e.target.value })}
                    placeholder="Ex: -20%, Offre midi, Plat du jour"
                  />
                </div>

                {/* Calcul d'économie en temps réel */}
                {form.price && form.promo_price && Number(form.promo_price) < Number(form.price) && (
                  <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 p-2 rounded-lg flex items-center gap-1">
                    <BadgePercent className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      Remise de {Math.round(((Number(form.price) - Number(form.promo_price)) / Number(form.price)) * 100)}% : Économie de {formatPrice(Number(form.price) - Number(form.promo_price))} pour vos clients !
                    </span>
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Upload Photo réelle (Aucune génération IA) */}
          <div>
            <label className="block text-xs font-semibold uppercase text-gray-700 dark:text-gray-300 mb-1.5">
              Photo du plat (Upload réel)
            </label>

            {imagePreview ? (
              <div className="relative mt-1 inline-block">
                <img
                  src={imagePreview}
                  alt="Aperçu"
                  className="h-28 w-28 rounded-lg object-cover border border-gray-200 dark:border-[#333]"
                />
                <button
                  type="button"
                  onClick={handleRemoveImage}
                  className="absolute -right-2 -top-2 rounded-full bg-red-600 p-1 text-white hover:bg-red-700 shadow-sm"
                  title="Retirer la photo"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-gray-300 p-4 text-center hover:bg-gray-50 dark:border-[#333] dark:hover:bg-[#1c1c1c] transition-colors">
                <Upload className="h-6 w-6 text-gray-400" />
                <span className="mt-1 text-xs font-medium text-gray-700 dark:text-gray-300">
                  Choisir une photo depuis votre appareil
                </span>
                <span className="text-[10px] text-gray-400">PNG, JPG jusqu'à 5 Mo</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  className="hidden"
                />
              </label>
            )}
          </div>

          <div className="mt-6 flex justify-end gap-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setModalOpen(false)}
            >
              Annuler
            </Button>
            <Button
              type="submit"
              className="bg-brand-600 hover:bg-brand-700 text-white"
              loading={loading}
            >
              {editing ? 'Enregistrer les modifications' : 'Ajouter au menu'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modale Catalogue Togo */}
      {restaurant && (
        <FoodCatalogModal
          isOpen={catalogModalOpen}
          onClose={() => setCatalogModalOpen(false)}
          existingItems={items}
          onAddItem={handleAddItemFromCatalog}
          restaurantId={restaurant.id}
        />
      )}

      {/* Modale Bannière Annonce / Promo Générale du Restaurant */}
      <Modal
        open={bannerModalOpen}
        onClose={() => setBannerModalOpen(false)}
        title="Bannière d'Annonce & Promotions"
      >
        <form onSubmit={handleSaveBanner} className="space-y-4">
          <p className="text-xs text-stone-500 leading-relaxed">
            Affichez un message promotionnel ou une annonce en haut du menu accessible par vos clients (ex: offres spéciales, happy hour, plat offert, événement du jour).
          </p>

          <div className="flex items-center gap-2.5 rounded-lg border border-gray-200 bg-gray-50 p-3 dark:border-[#2C2622] dark:bg-[#141210]">
            <input
              type="checkbox"
              id="promo-active-toggle"
              checked={promoBannerActive}
              onChange={(e) => setPromoBannerActive(e.target.checked)}
              className="rounded text-brand-600 focus:ring-brand-500 h-4 w-4"
            />
            <label htmlFor="promo-active-toggle" className="text-xs font-bold text-stone-900 dark:text-white cursor-pointer">
              Activer l'affichage de la bannière sur votre menu en ligne
            </label>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase text-stone-700 dark:text-stone-300 mb-1.5">
              Texte de votre annonce / promotion
            </label>
            <textarea
              value={promoBanner}
              onChange={(e) => setPromoBanner(e.target.value)}
              placeholder="Ex: Ce vendredi soir : 1 boisson offerte pour tout plat commandé !"
              rows={3}
              className="w-full rounded-lg border border-[#EADBCE] bg-white p-3 text-xs text-stone-900 focus:border-brand-600 focus:outline-none dark:border-[#2C2622] dark:bg-[#1A1715] dark:text-white"
            />
          </div>

          {promoBanner && (
            <div className="rounded-xl border border-[#FFB26B]/50 bg-gradient-to-r from-[#FFE6C7] to-[#FAF6F1] p-3 text-xs text-[#8A6F5A] dark:from-[#201C18] dark:to-[#1A1715] dark:text-[#FFE6C7]">
              <span className="font-bold text-brand-700 dark:text-brand-400 uppercase text-[10px] tracking-wider block mb-0.5">
                Aperçu pour vos clients :
              </span>
              <p className="font-medium text-xs flex items-center gap-1.5">
                <Flame className="h-4 w-4 text-brand-600 shrink-0" />
                <span>{promoBanner}</span>
              </p>
            </div>
          )}

          <div className="mt-6 flex items-center justify-between pt-2">
            <div>
              {bannerSaved && (
                <span className="flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" />
                  Bannière enregistrée !
                </span>
              )}
            </div>

            <div className="flex gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setBannerModalOpen(false)}
              >
                Fermer
              </Button>
              <Button
                type="submit"
                loading={savingBanner}
                className="bg-brand-600 hover:bg-brand-700 text-white"
              >
                Enregistrer l'annonce
              </Button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  )
}
