import type { CatalogItem } from '@/data/foodCatalog'

interface MealDBItem {
  idMeal: string
  strMeal: string
  strCategory: string
  strArea?: string
  strInstructions?: string
  strMealThumb: string
  [key: string]: string | undefined
}

interface CocktailDBItem {
  idDrink: string
  strDrink: string
  strCategory: string
  strAlcoholic?: string
  strInstructions?: string
  strDrinkThumb: string
  [key: string]: string | undefined
}

/**
 * Extrait la liste des ingrédients d'un item TheMealDB ou TheCocktailDB
 */
function extractIngredients(raw: Record<string, string | undefined>): string[] {
  const ingredients: string[] = []
  for (let i = 1; i <= 20; i++) {
    const ing = raw[`strIngredient${i}`]
    if (ing && ing.trim()) {
      ingredients.push(ing.trim())
    }
  }
  return ingredients.slice(0, 8) // Garder les 8 premiers ingrédients principaux
}

/**
 * Détermine la catégorie standard Bon Appétit à partir de TheMealDB
 */
function mapMealCategory(category: string): CatalogItem['category'] {
  const cat = category.toLowerCase()
  if (cat.includes('dessert')) return 'Desserts'
  if (cat.includes('starter') || cat.includes('side')) return 'Entrées'
  return 'Plats principaux'
}

/**
 * Recherche en ligne de plats via l'API TheMealDB
 */
export async function searchTheMealDB(query: string): Promise<CatalogItem[]> {
  if (!query || query.trim().length < 2) return []

  try {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 4500)

    const res = await fetch(
      `https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(query.trim())}`,
      { signal: controller.signal }
    )
    clearTimeout(timeoutId)

    if (!res.ok) return []
    const data = await res.json()

    if (!data.meals || !Array.isArray(data.meals)) return []

    return (data.meals as MealDBItem[]).map((meal) => {
      const ingredients = extractIngredients(meal)
      const category = mapMealCategory(meal.strCategory || '')
      const shortDesc = meal.strInstructions
        ? meal.strInstructions.slice(0, 150).replace(/\r?\n|\r/g, ' ') + '...'
        : `Recette savoureuse à base de ${ingredients.slice(0, 3).join(', ')}.`

      return {
        id: `mealdb-${meal.idMeal}`,
        name: meal.strMeal,
        category,
        subCategory: meal.strCategory,
        description: shortDesc,
        imageUrl: meal.strMealThumb,
        suggestedPrice: category === 'Desserts' ? 2500 : 4500,
        preparationTimeMinutes: 25,
        ingredients: ingredients.length > 0 ? ingredients : ['Ingrédients du chef'],
        badge: meal.strArea ? (meal.strArea as any) : undefined,
      }
    })
  } catch {
    // Si échec réseau ou mode hors-ligne, retour tableau vide sans planter l'UI
    return []
  }
}

/**
 * Recherche en ligne de boissons & cocktails via l'API TheCocktailDB
 */
export async function searchTheCocktailDB(query: string): Promise<CatalogItem[]> {
  if (!query || query.trim().length < 2) return []

  try {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 4500)

    const res = await fetch(
      `https://www.thecocktaildb.com/api/json/v1/1/search.php?s=${encodeURIComponent(query.trim())}`,
      { signal: controller.signal }
    )
    clearTimeout(timeoutId)

    if (!res.ok) return []
    const data = await res.json()

    if (!data.drinks || !Array.isArray(data.drinks)) return []

    return (data.drinks as CocktailDBItem[]).map((drink) => {
      const ingredients = extractIngredients(drink)
      return {
        id: `cocktaildb-${drink.idDrink}`,
        name: drink.strDrink,
        category: 'Boissons',
        subCategory: drink.strCategory,
        description: `Boisson ${drink.strAlcoholic === 'Non alcoholic' ? 'sans alcool' : 'rafraîchissante'} préparée à base de ${ingredients.slice(0, 3).join(', ')}.`,
        imageUrl: drink.strDrinkThumb,
        suggestedPrice: drink.strAlcoholic === 'Non alcoholic' ? 1800 : 3000,
        preparationTimeMinutes: 5,
        ingredients: ingredients.length > 0 ? ingredients : ['Fruits frais', 'Glaçons'],
        badge: drink.strAlcoholic === 'Non alcoholic' ? 'Sans alcool' : 'Cocktail',
      }
    })
  } catch {
    return []
  }
}

/**
 * Recherche unifiée combinant TheMealDB et TheCocktailDB
 */
export async function searchOnlineFoodAndDrinks(query: string): Promise<CatalogItem[]> {
  const [meals, drinks] = await Promise.all([
    searchTheMealDB(query),
    searchTheCocktailDB(query),
  ])

  return [...meals, ...drinks]
}
