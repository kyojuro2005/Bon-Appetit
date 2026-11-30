import { useState, useEffect } from 'react'
import {
  Search,
  Check,
  Clock,
  Flame,
  BookOpen,
  Globe,
  Loader2,
  SlidersHorizontal,
  Plus,
} from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { FOOD_CATALOG, type CatalogItem } from '@/data/foodCatalog'
import { searchOnlineFoodAndDrinks } from '@/services/foodApi'
import { CustomizeCatalogItemModal } from './CustomizeCatalogItemModal'
import { CreateCustomDishModal } from './CreateCustomDishModal'
import { formatPrice } from '@/lib/utils'
import type { MenuItem } from '@/types'

interface FoodCatalogModalProps {
  isOpen: boolean
  onClose: () => void
  existingItems: MenuItem[]
  onAddItem: (item: Omit<MenuItem, 'id' | 'created_at' | 'updated_at'>) => Promise<void>
  restaurantId: string
}

export function FoodCatalogModal({
  isOpen,
  onClose,
  existingItems,
  onAddItem,
  restaurantId,
}: FoodCatalogModalProps) {
  const [search, setSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string>('Toutes')
  const [addedIds, setAddedIds] = useState<Set<string>>(new Set())

  // Plats personnalisés créés à la volée par le restaurateur
  const [customCatalogItems, setCustomCatalogItems] = useState<CatalogItem[]>([])

  // Recherche en ligne externe (TheMealDB & TheCocktailDB)
  const [onlineItems, setOnlineItems] = useState<CatalogItem[]>([])
  const [searchingOnline, setSearchingOnline] = useState(false)

  // Modale de personnalisation avant ajout d'un plat existant
  const [customizingItem, setCustomizingItem] = useState<CatalogItem | null>(null)

  // Modale de création d'un plat sur-mesure de A à Z
  const [isCustomModalOpen, setIsCustomModalOpen] = useState(false)
  const [customInitialName, setCustomInitialName] = useState('')

  const categories = [
    'Toutes',
    'Spécialités togolaises',
    'Fast-food & Pizzas',
    'Plats principaux',
    'Entrées',
    'Boissons',
    'Desserts',
  ]

  // Détection si l'article est déjà dans le menu
  const isAlreadyInMenu = (name: string) => {
    return existingItems.some(
      (item) => item.name.trim().toLowerCase() === name.trim().toLowerCase()
    )
  }

  // Requête en ligne avec debounce quand la recherche contient au moins 3 caractères
  useEffect(() => {
    if (!search || search.trim().length < 3) {
      setOnlineItems([])
      setSearchingOnline(false)
      return
    }

    const timer = setTimeout(async () => {
      setSearchingOnline(true)
      try {
        const results = await searchOnlineFoodAndDrinks(search.trim())
        setOnlineItems(results)
      } catch {
        setOnlineItems([])
      } finally {
        setSearchingOnline(false)
      }
    }, 400)

    return () => clearTimeout(timer)
  }, [search])

  // Filtrage du catalogue local
  const combinedLocalCatalog = [...customCatalogItems, ...FOOD_CATALOG]

  const filteredLocalCatalog = combinedLocalCatalog.filter((item) => {
    const matchesCategory =
      selectedCategory === 'Toutes' ||
      item.category === selectedCategory ||
      (selectedCategory === 'Fast-food & Pizzas' &&
        (item.subCategory?.includes('Fast-food') ||
          item.subCategory?.includes('Burger') ||
          item.subCategory?.includes('Pizza') ||
          item.subCategory?.includes('Street food')))

    const q = search.toLowerCase().trim()
    if (!q) return matchesCategory

    const matchesSearch =
      item.name.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      (item.subCategory && item.subCategory.toLowerCase().includes(q)) ||
      item.ingredients.some((ing) => ing.toLowerCase().includes(q))

    return matchesCategory && matchesSearch
  })

  // Fusion des résultats locaux + résultats en ligne (évite les doublons de nom)
  const allDisplayItems: CatalogItem[] = [
    ...filteredLocalCatalog,
    ...onlineItems.filter(
      (online) =>
        !filteredLocalCatalog.some(
          (loc) => loc.name.toLowerCase() === online.name.toLowerCase()
        )
    ),
  ]

  // Validation finale après personnalisation d'un plat du catalogue
  const handleConfirmCustomization = async (customizedData: {
    name: string
    description: string
    price: number
    category: string
    image_url: string | null
    is_available: boolean
  }) => {
    if (!customizingItem) return

    await onAddItem({
      restaurant_id: restaurantId,
      name: customizedData.name,
      description: customizedData.description,
      price: customizedData.price,
      category: customizedData.category,
      image_url: customizedData.image_url,
      is_available: customizedData.is_available,
      sort_order: existingItems.length + addedIds.size,
    })

    setAddedIds((prev) => new Set(prev).add(customizingItem.id))
    setCustomizingItem(null)
  }

  // Création et enregistrement d'un plat sur-mesure par le restaurateur
  const handleCreateCustomDish = async (dishData: {
    name: string
    description: string
    price: number
    category: string
    image_url: string | null
    is_available: boolean
  }) => {
    await onAddItem({
      restaurant_id: restaurantId,
      name: dishData.name,
      description: dishData.description,
      price: dishData.price,
      category: dishData.category,
      image_url: dishData.image_url,
      is_available: dishData.is_available,
      sort_order: existingItems.length + addedIds.size,
    })

    const newId = `custom-${Date.now()}`
    const newCatalogItem: CatalogItem = {
      id: newId,
      name: dishData.name,
      category: dishData.category as any,
      subCategory: 'Création maison',
      description: dishData.description,
      suggestedPrice: dishData.price,
      preparationTimeMinutes: 20,
      badge: 'Chef',
      ingredients: [],
      imageUrl: dishData.image_url || undefined,
    }

    setCustomCatalogItems((prev) => [newCatalogItem, ...prev])
    setAddedIds((prev) => new Set(prev).add(newId))
  }

  return (
    <>
      <Modal
        open={isOpen}
        onClose={onClose}
        title="Catalogue de Recettes, Boissons & Desserts"
        maxWidth="max-w-4xl"
      >
        <div className="space-y-4">
          {/* En-tête descriptif avec bouton Créer sur-mesure */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 pb-3 dark:border-[#222]">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-white shadow-xs shrink-0">
                <BookOpen className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                  Base de données gastronomique & boissons
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Recherchez vos plats, burgers, shawarmas, pizzas, cocktails ou spécialités togolaises, ou créez votre propre plat sur-mesure.
                </p>
              </div>
            </div>

            <Button
              size="sm"
              onClick={() => {
                setCustomInitialName('')
                setIsCustomModalOpen(true)
              }}
              className="bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs flex items-center gap-1.5 shrink-0 self-start sm:self-auto"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Créer un plat sur-mesure</span>
            </Button>
          </div>

          {/* Barre de recherche et filtres de catégorie */}
          <div className="space-y-2.5">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Rechercher un plat, burger, shawarma, pizza, spaghetti, bière, cocktail, dessert..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-9 pr-10 text-xs text-gray-900 placeholder-gray-400 focus:border-brand-600 focus:outline-none dark:border-[#262626] dark:bg-[#141414] dark:text-white"
              />
              {searchingOnline && (
                <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5 text-[11px] text-brand-600">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span className="hidden sm:inline">Recherche en ligne...</span>
                </div>
              )}
            </div>

            {/* Onglets de catégories */}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                    selectedCategory === cat
                      ? 'bg-brand-600 text-white shadow-xs'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-[#1f1f1f] dark:text-gray-300 dark:hover:bg-[#282828]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Grille des plats du catalogue */}
          <div className="space-y-3">
            {allDisplayItems.map((item) => {
              const alreadyInMenu = isAlreadyInMenu(item.name) || addedIds.has(item.id)
              const isFromOnline = item.id.startsWith('mealdb-') || item.id.startsWith('cocktaildb-')
              const isCustom = item.id.startsWith('custom-')

              return (
                <div
                  key={item.id}
                  className={`flex flex-col sm:flex-row gap-3.5 rounded-xl border p-3.5 transition-all ${
                    alreadyInMenu
                      ? 'border-emerald-200 bg-emerald-50/20 dark:border-emerald-950 dark:bg-emerald-950/10'
                      : 'border-gray-200 bg-white hover:border-brand-300 dark:border-[#262626] dark:bg-[#161616]'
                  }`}
                >
                  {/* Photo réelle */}
                  {item.imageUrl && (
                    <div className="h-28 w-full sm:w-28 shrink-0 overflow-hidden rounded-lg bg-gray-100 dark:bg-[#202020]">
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="h-full w-full object-cover transition-transform hover:scale-105 duration-300"
                        loading="lazy"
                      />
                    </div>
                  )}

                  {/* Détails du plat */}
                  <div className="flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-gray-900 dark:text-white">
                        {item.name}
                      </span>

                      {item.badge && (
                        <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-bold text-brand-700 dark:bg-brand-950/40 dark:text-brand-300 border border-brand-200 dark:border-brand-800">
                          {item.badge}
                        </span>
                      )}

                      {isCustom && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-purple-50 px-2 py-0.5 text-[9px] font-semibold text-purple-700 dark:bg-purple-950/40 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                          <Plus className="h-2.5 w-2.5" />
                          <span>Votre création</span>
                        </span>
                      )}

                      {isFromOnline && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[9px] font-semibold text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                          <Globe className="h-2.5 w-2.5" />
                          <span>En ligne</span>
                        </span>
                      )}

                      {item.preparationTimeMinutes ? (
                        <span className="flex items-center gap-1 text-[10px] text-gray-400">
                          <Clock className="h-3 w-3" />
                          <span>{item.preparationTimeMinutes} min</span>
                        </span>
                      ) : null}

                      {item.spicyLevel && item.spicyLevel > 0 ? (
                        <span className="flex items-center text-[10px] text-red-600 dark:text-red-400 font-semibold">
                          <Flame className="h-3 w-3 mr-0.5" />
                          <span>{item.spicyLevel === 3 ? 'Pimenté' : 'Relevé'}</span>
                        </span>
                      ) : null}
                    </div>

                    <p className="text-xs text-gray-600 dark:text-gray-300 line-clamp-2">
                      {item.description}
                    </p>

                    {/* Liste des ingrédients sous forme de badges */}
                    {item.ingredients && item.ingredients.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {item.ingredients.slice(0, 6).map((ing, i) => (
                          <span
                            key={i}
                            className="rounded bg-gray-100 px-1.5 py-0.5 text-[9px] text-gray-600 dark:bg-[#202020] dark:text-gray-400 font-medium"
                          >
                            {ing}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Prix suggéré & Bouton Personnaliser & Ajouter */}
                  <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end sm:justify-center shrink-0 border-t sm:border-t-0 pt-2 sm:pt-0 border-gray-100 dark:border-[#202020]">
                    <div className="text-left sm:text-right">
                      <span className="text-[10px] text-gray-400 block">Prix conseillé :</span>
                      <span className="text-sm font-extrabold text-brand-600 dark:text-brand-400">
                        {formatPrice(item.suggestedPrice)}
                      </span>
                    </div>

                    {alreadyInMenu ? (
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        <span>Au menu</span>
                      </span>
                    ) : (
                      <Button
                        size="sm"
                        onClick={() => setCustomizingItem(item)}
                        className="bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs flex items-center gap-1.5"
                      >
                        <SlidersHorizontal className="h-3 w-3" />
                        <span>Personnaliser & Ajouter</span>
                      </Button>
                    )}
                  </div>
                </div>
              )
            })}

            {/* Carte d'invitation à créer son propre plat si non trouvé ou pour aller plus loin */}
            <div className="p-4 rounded-xl border border-dashed border-brand-300 bg-brand-50/40 dark:border-brand-900/50 dark:bg-brand-950/20 text-center space-y-2">
              <p className="text-xs font-bold text-brand-900 dark:text-brand-200">
                Vous ne trouvez pas votre plat ou recette dans la liste ?
              </p>
              <p className="text-[11px] text-brand-700/80 dark:text-brand-300/80 max-w-md mx-auto">
                Ajoutez directement votre création personnalisée avec votre propre photo, intitulé, ingrédients et tarif fixé par vos soins.
              </p>
              <Button
                size="sm"
                onClick={() => {
                  setCustomInitialName(search.trim())
                  setIsCustomModalOpen(true)
                }}
                className="bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs inline-flex items-center gap-1.5"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Créer {search.trim() ? `« ${search.trim()} »` : 'un plat sur-mesure'}</span>
              </Button>
            </div>
          </div>

          {/* Pied de modal */}
          <div className="flex items-center justify-between border-t border-gray-100 pt-3 dark:border-[#222]">
            <p className="text-xs text-gray-500">
              {allDisplayItems.length} suggestions prêtes à être ajoutées
            </p>
            <Button variant="secondary" size="sm" onClick={onClose}>
              Fermer
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modale de Personnalisation d'un plat du catalogue (Photo, Nom, Ingrédients, Prix en FCFA) */}
      <CustomizeCatalogItemModal
        isOpen={Boolean(customizingItem)}
        onClose={() => setCustomizingItem(null)}
        item={customizingItem}
        restaurantId={restaurantId}
        onConfirm={handleConfirmCustomization}
      />

      {/* Modale de Création d'un plat sur-mesure de A à Z (Photo, Nom, Description, Prix) */}
      <CreateCustomDishModal
        isOpen={isCustomModalOpen}
        onClose={() => setIsCustomModalOpen(false)}
        initialName={customInitialName}
        restaurantId={restaurantId}
        onDishCreated={handleCreateCustomDish}
      />
    </>
  )
}
