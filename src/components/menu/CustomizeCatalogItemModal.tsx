import { useState, useEffect } from 'react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import type { CatalogItem } from '@/data/foodCatalog'
import { uploadMenuImage } from '@/services/api'
import { Check, BookOpen, AlertCircle, Upload, RotateCcw } from 'lucide-react'

interface CustomizeCatalogItemModalProps {
  isOpen: boolean
  onClose: () => void
  item: CatalogItem | null
  restaurantId: string
  onConfirm: (customizedData: {
    name: string
    description: string
    price: number
    category: string
    image_url: string | null
    is_available: boolean
  }) => Promise<void>
}

export function CustomizeCatalogItemModal({
  isOpen,
  onClose,
  item,
  restaurantId,
  onConfirm,
}: CustomizeCatalogItemModalProps) {
  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  const [category, setCategory] = useState<string>('Plats principaux')
  const [description, setDescription] = useState('')
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [isAvailable, setIsAvailable] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (item) {
      setName(item.name)
      setPrice(String(item.suggestedPrice || 2500))
      setCategory(item.category || 'Plats principaux')
      // Combiner la description et les ingrédients pour une base complète
      const ingredientsText = item.ingredients && item.ingredients.length > 0
        ? ` Ingrédients : ${item.ingredients.join(', ')}.`
        : ''
      setDescription(`${item.description || ''}${ingredientsText}`.trim())
      setImageFile(null)
      setImagePreview(item.imageUrl || null)
      setIsAvailable(true)
      setError(null)
    }
  }, [item])

  if (!item) return null

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 5 * 1024 * 1024) {
      setError("L'image ne doit pas dépasser 5 Mo.")
      return
    }
    setImageFile(file)
    setImagePreview(URL.createObjectURL(file))
    setError(null)
  }

  const handleResetImage = () => {
    setImageFile(null)
    setImagePreview(item.imageUrl || null)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      setError('Veuillez renseigner le nom du plat.')
      return
    }
    const numPrice = parseFloat(price)
    if (isNaN(numPrice) || numPrice < 0) {
      setError('Veuillez fixer un prix de vente valide en FCFA.')
      return
    }

    setLoading(true)
    setError(null)
    try {
      let finalImageUrl: string | null = imagePreview || item.imageUrl || null
      if (imageFile) {
        finalImageUrl = await uploadMenuImage(imageFile, restaurantId)
      }

      await onConfirm({
        name: name.trim(),
        description: description.trim(),
        price: numPrice,
        category,
        image_url: finalImageUrl,
        is_available: isAvailable,
      })
      onClose()
    } catch (err: any) {
      setError(err?.message || "Erreur lors de l'enregistrement de l'article.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title="Personnaliser avant d'ajouter à ma carte"
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="flex items-center gap-2 rounded-lg bg-red-50 p-2.5 text-xs text-red-700 dark:bg-red-950/30 dark:text-red-400">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Aperçu du visuel sélectionné avec possibilité de le modifier */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300">
              Photo du plat
            </label>
            <div className="flex items-center gap-2">
              {imageFile && item.imageUrl && (
                <button
                  type="button"
                  onClick={handleResetImage}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-white"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Image par défaut</span>
                </button>
              )}
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-[11px] font-bold text-brand-600 hover:bg-brand-50 dark:border-[#2C2622] dark:bg-[#1A1715] dark:text-brand-400 transition-colors">
                <Upload className="h-3 w-3" />
                <span>{imagePreview ? "Changer l'image" : 'Importer une image'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {imagePreview ? (
            <div className="relative h-40 w-full overflow-hidden rounded-xl border border-gray-200 dark:border-[#2C2622]">
              <img
                src={imagePreview}
                alt={name || item.name}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
              <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-white">
                <span className="text-xs font-bold drop-shadow-sm flex items-center gap-1.5">
                  <BookOpen className="h-3.5 w-3.5 text-amber-400" />
                  <span>{imageFile ? 'Votre photo personnalisée' : 'Modèle du catalogue'}</span>
                </span>
                <span className="rounded-full bg-black/50 backdrop-blur-xs px-2.5 py-0.5 text-[10px] font-semibold text-white">
                  {category}
                </span>
              </div>
            </div>
          ) : (
            <label className="flex h-28 w-full cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-gray-200 bg-gray-50/70 hover:border-brand-400 dark:border-[#2C2622] dark:bg-[#141210] transition-colors">
              <Upload className="h-5 w-5 text-gray-400 mb-1" />
              <span className="text-xs font-semibold text-gray-600 dark:text-gray-300">
                Cliquez pour ajouter une photo du plat
              </span>
              <span className="text-[10px] text-gray-400">JPG, PNG ou WebP (max 5 Mo)</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          )}
        </div>

        {/* Nom du plat (Modifiable librement) */}
        <div>
          <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
            Nom de l'article sur votre carte *
          </label>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex: Mon Burger Maison Spécial Chef..."
            required
          />
          <p className="text-[10px] text-gray-400 mt-1">
            Personnalisez le nom comme vous le souhaitez pour votre établissement.
          </p>
        </div>

        {/* Prix et Catégorie */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
              Votre Prix de vente (en FCFA) *
            </label>
            <Input
              type="number"
              step="50"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="Ex: 3500"
              required
            />
            <p className="text-[10px] text-gray-400 mt-1">
              Prix suggéré : {item.suggestedPrice} FCFA
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
              Catégorie sur votre menu *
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

        {/* Description & Ingrédients */}
        <div>
          <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
            Description & Détail des Ingrédients
          </label>
          <Textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Détaillez la recette, la garniture, les sauces, ou les allergènes..."
          />
          <p className="text-[10px] text-gray-400 mt-1">
            Visible par vos clients lors du scan du menu QR Code.
          </p>
        </div>

        {/* Disponibilité immédiate */}
        <div className="flex items-center gap-2 pt-1">
          <input
            type="checkbox"
            id="isAvailable"
            checked={isAvailable}
            onChange={(e) => setIsAvailable(e.target.checked)}
            className="h-4 w-4 rounded border-gray-300 text-brand-600 focus:ring-brand-500"
          />
          <label htmlFor="isAvailable" className="text-xs font-semibold text-gray-700 dark:text-gray-300 cursor-pointer">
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
            <Check className="h-4 w-4" />
            <span>Valider et Ajouter à ma carte</span>
          </Button>
        </div>
      </form>
    </Modal>
  )
}
