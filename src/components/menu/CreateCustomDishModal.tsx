import { useState, useEffect } from 'react'
import {
  Upload,
  X,
  AlertCircle,
  Plus,
} from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { uploadMenuImage } from '@/services/api'

interface CreateCustomDishModalProps {
  isOpen: boolean
  onClose: () => void
  initialName?: string
  restaurantId: string
  onDishCreated: (dish: {
    name: string
    description: string
    price: number
    category: string
    image_url: string | null
    is_available: boolean
  }) => Promise<void>
}

export function CreateCustomDishModal({
  isOpen,
  onClose,
  initialName = '',
  restaurantId,
  onDishCreated,
}: CreateCustomDishModalProps) {
  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  const [category, setCategory] = useState<string>('Plats principaux')
  const [description, setDescription] = useState('')
  const [ingredients, setIngredients] = useState('')
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [isAvailable, setIsAvailable] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (isOpen) {
      setName(initialName || '')
      setPrice('')
      setCategory('Plats principaux')
      setDescription('')
      setIngredients('')
      setImageFile(null)
      setImagePreview(null)
      setIsAvailable(true)
      setError(null)
    }
  }, [isOpen, initialName])

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        setError("L'image ne doit pas dépasser 5 Mo.")
        return
      }
      setImageFile(file)
      setImagePreview(URL.createObjectURL(file))
      setError(null)
    }
  }

  const handleRemoveImage = () => {
    setImageFile(null)
    setImagePreview(null)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      setError('Veuillez renseigner le nom de votre plat.')
      return
    }
    const numPrice = parseFloat(price)
    if (isNaN(numPrice) || numPrice < 0) {
      setError('Veuillez indiquer un prix de vente valide en FCFA.')
      return
    }

    setLoading(true)
    setError(null)

    try {
      let finalImageUrl: string | null = null

      if (imageFile) {
        finalImageUrl = await uploadMenuImage(imageFile, restaurantId)
      }

      // Combinaison élégante de la description et des ingrédients
      let fullDescription = description.trim()
      if (ingredients.trim()) {
        const ingFormatted = ` Ingrédients : ${ingredients.trim()}.`
        fullDescription = `${fullDescription}${ingFormatted}`.trim()
      }

      await onDishCreated({
        name: name.trim(),
        description: fullDescription,
        price: numPrice,
        category,
        image_url: finalImageUrl,
        is_available: isAvailable,
      })

      onClose()
    } catch (err: any) {
      setError(err?.message || "Erreur lors de la création de l'article.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title="Créer un Plat sur-mesure"
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="flex items-center gap-2 rounded-lg bg-red-50 p-2.5 text-xs text-red-700 dark:bg-red-950/30 dark:text-red-400">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Zone Photo du Plat (Image réelle) */}
        <div>
          <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
            Photo de votre plat (Optionnel)
          </label>

          {imagePreview ? (
            <div className="relative h-40 w-full overflow-hidden rounded-xl border border-gray-200 dark:border-[#2C2622]">
              <img
                src={imagePreview}
                alt="Aperçu du plat"
                className="h-full w-full object-cover"
              />
              <button
                type="button"
                onClick={handleRemoveImage}
                className="absolute top-2 right-2 rounded-full bg-red-600 p-1.5 text-white hover:bg-red-700 shadow-md transition-colors"
                title="Supprimer la photo"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <label className="flex h-32 w-full cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-gray-300 bg-gray-50/70 hover:bg-gray-100/70 dark:border-[#333] dark:bg-[#1A1715] dark:hover:bg-[#201C18] transition-colors p-4 text-center">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-50 text-brand-600 dark:bg-brand-950/50 dark:text-brand-400 mb-1.5">
                <Upload className="h-4 w-4" />
              </div>
              <p className="text-xs font-bold text-gray-700 dark:text-gray-200">
                Choisir une photo depuis votre appareil
              </p>
              <p className="text-[10px] text-gray-400 mt-0.5">
                JPG, PNG ou WebP (max 5 Mo)
              </p>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          )}
        </div>

        {/* Nom du plat */}
        <div>
          <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
            Nom de votre plat / produit *
          </label>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex: Riz sauté au canard braisé, Cocktail Togo Sun..."
            required
          />
        </div>

        {/* Prix et Catégorie */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
              Prix de vente (en FCFA) *
            </label>
            <Input
              type="number"
              step="50"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="Ex: 3500"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
              Catégorie de rattachement *
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 focus:border-brand-600 focus:outline-none dark:border-[#262626] dark:bg-[#141414] dark:text-white"
            >
              <option value="Plats principaux">Plats principaux</option>
              <option value="Spécialités togolaises">Spécialités togolaises</option>
              <option value="Entrées">Entrées</option>
              <option value="Boissons">Boissons</option>
              <option value="Desserts">Desserts</option>
            </select>
          </div>
        </div>

        {/* Description */}
        <div>
          <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
            Description du plat
          </label>
          <Textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Présentation gourmande de votre plat pour donner envie aux clients..."
          />
        </div>

        {/* Ingrédients */}
        <div>
          <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
            Ingrédients principaux (Optionnel)
          </label>
          <Input
            value={ingredients}
            onChange={(e) => setIngredients(e.target.value)}
            placeholder="Ex: Riz basmati, canard fermier, piment vert, ail, gingembre"
          />
          <p className="text-[10px] text-gray-400 mt-1">
            Séparez les ingrédients par des virgules.
          </p>
        </div>

        {/* Disponibilité */}
        <div className="flex items-center gap-2 pt-1">
          <input
            type="checkbox"
            id="customDishAvailable"
            checked={isAvailable}
            onChange={(e) => setIsAvailable(e.target.checked)}
            className="h-4 w-4 rounded border-gray-300 text-brand-600 focus:ring-brand-500"
          />
          <label htmlFor="customDishAvailable" className="text-xs font-semibold text-gray-700 dark:text-gray-300 cursor-pointer">
            Mettre immédiatement en vente sur mon menu
          </label>
        </div>

        {/* Boutons d'action */}
        <div className="flex items-center justify-between pt-3 border-t border-gray-100 dark:border-[#262626]">
          <Button type="button" variant="ghost" onClick={onClose} className="text-xs">
            Annuler
          </Button>
          <Button
            type="submit"
            loading={loading}
            className="bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs flex items-center gap-1.5"
          >
            <Plus className="h-4 w-4" />
            <span>Enregistrer & Ajouter au Menu</span>
          </Button>
        </div>
      </form>
    </Modal>
  )
}
