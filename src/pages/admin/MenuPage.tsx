import { useEffect, useState } from 'react'
import { Plus, Search, Upload, X, UtensilsCrossed, Sparkles } from 'lucide-react'
import { AdminPageHeader } from '@/components/layout/AdminLayout'
import { MenuItemCard } from '@/components/menu/MenuItemCard'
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
  logActivity,
} from '@/services/api'
import type { MenuItem } from '@/types'
import { MENU_CATEGORIES } from '@/types'

const emptyForm = {
  name: '',
  description: '',
  price: '',
  category: 'Plats principaux',
  image_url: '',
}

export function MenuPage() {
  const restaurant = useAuthStore((s) => s.restaurant)
  const [items, setItems] = useState<MenuItem[]>([])
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<MenuItem | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [loading, setLoading] = useState(false)
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string>('Toutes')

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

  // Initialisation de plats togolais d'exemple si le menu est vide
  const handlePopulateSampleMenu = async () => {
    if (!restaurant) return
    setLoading(true)
    const samples: Omit<import('@/types').MenuItem, 'id' | 'created_at' | 'updated_at'>[] = [
      {
        name: 'Djenkoumé au Poulet Bicyclette',
        description: 'Pâte rouge traditionnelle au maïs et tomate, servie avec poulet braisé et sauce pimentée.',
        price: 3500,
        category: 'Spécialités togolaises',
        image_url: null,
        is_available: true,
        sort_order: 0,
        restaurant_id: restaurant.id,
      },
      {
        name: 'Ayimolou Complet (Riz & Haricots)',
        description: 'Riz aux haricots avec sauce Shito noire, œuf dur, spaghetti et poisson frit.',
        price: 2000,
        category: 'Spécialités togolaises',
        image_url: null,
        is_available: true,
        sort_order: 1,
        restaurant_id: restaurant.id,
      },
      {
        name: 'Fufu Igname Sauce Graine',
        description: "Fufu d'igname pilée fraîchement préparé, accompagné de viande de bœuf et poisson fumé.",
        price: 3000,
        category: 'Plats principaux',
        image_url: null,
        is_available: true,
        sort_order: 2,
        restaurant_id: restaurant.id,
      },
      {
        name: 'Alloco & Brochettes de Bœuf',
        description: 'Bananes plantains frites dorées servies avec brochettes assaisonnées au suya.',
        price: 2500,
        category: 'Entrées',
        image_url: null,
        is_available: true,
        sort_order: 3,
        restaurant_id: restaurant.id,
      },
      {
        name: 'Bissap Frais Maison (50cl)',
        description: "Jus de fleurs d'hibiscus parfumé à la menthe fraîche et touche de gingembre.",
        price: 1000,
        category: 'Boissons',
        image_url: null,
        is_available: true,
        sort_order: 4,
        restaurant_id: restaurant.id,
      },
    ]

    for (const s of samples) {
      await createMenuItem(s)
    }
    await logActivity(restaurant.id, 'menu_create', 'Exemples de plats togolais ajoutés au menu')
    setLoading(false)
    loadItems()
  }

  // Filtrage
  const filteredItems = items.filter((item) => {
    const matchesSearch =
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.description && item.description.toLowerCase().includes(searchQuery.toLowerCase()))

    const matchesCategory =
      selectedCategory === 'Toutes' || item.category === selectedCategory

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

          <div className="flex items-center gap-3">
            {items.length === 0 && (
              <Button
                variant="secondary"
                onClick={handlePopulateSampleMenu}
                loading={loading}
                className="flex items-center gap-2"
              >
                <Sparkles className="h-4 w-4 text-amber-500" />
                <span>Exemples togolais</span>
              </Button>
            )}

            <Button
              onClick={openCreate}
              className="flex items-center gap-2 bg-brand-600 hover:bg-brand-700 text-white"
            >
              <Plus className="h-4 w-4" />
              <span>Ajouter un plat</span>
            </Button>
          </div>
        </div>

        {/* Onglets des catégories */}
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
            label="Prix (FCFA) *"
            type="number"
            min="0"
            step="50"
            value={form.price}
            onChange={(e) => setForm({ ...form, price: e.target.value })}
            placeholder="Ex: 3500"
            required
          />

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
    </div>
  )
}
