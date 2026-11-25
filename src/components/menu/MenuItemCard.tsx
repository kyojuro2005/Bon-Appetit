import { UtensilsCrossed, Edit2, Trash2, CheckCircle2, XCircle, Flame } from 'lucide-react'
import type { MenuItem } from '@/types'
import { formatPrice, getItemDiscountPercent } from '@/lib/utils'
import { Card } from '@/components/ui/Card'

interface MenuItemCardProps {
  item: MenuItem
  onEdit?: (item: MenuItem) => void
  onDelete?: (id: string) => void
  onAdd?: (item: MenuItem) => void
  onToggleAvailability?: (item: MenuItem) => void
  showActions?: boolean
}

export function MenuItemCard({
  item,
  onEdit,
  onDelete,
  onAdd,
  onToggleAvailability,
  showActions,
}: MenuItemCardProps) {
  const isPromoActive = Boolean(item.is_promo && item.promo_price && item.promo_price > 0 && item.promo_price < item.price)
  const discount = getItemDiscountPercent(item)

  return (
    <Card
      className={`flex gap-4 transition-all ${
        !item.is_available ? 'opacity-70 bg-gray-50/80 dark:bg-[#121212]' : ''
      }`}
    >
      {/* Image ou Placeholder */}
      <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-lg bg-gray-100 dark:bg-[#202020]">
        {item.image_url ? (
          <img
            src={item.image_url}
            alt={item.name}
            className="h-full w-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-gray-400">
            <UtensilsCrossed className="h-8 w-8" />
          </div>
        )}

        {/* Badge Promotion */}
        {isPromoActive && item.is_available && (
          <div className="absolute top-1 left-1 flex items-center gap-0.5 rounded-md bg-brand-600 px-1.5 py-0.5 text-[9px] font-extrabold text-white shadow-sm">
            <Flame className="h-2.5 w-2.5" />
            <span>{item.promo_label || (discount ? `-${discount}%` : 'PROMO')}</span>
          </div>
        )}

        {/* Badge Rupture si indisponible */}
        {!item.is_available && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/60 backdrop-blur-[1px]">
            <span className="rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
              Rupture
            </span>
          </div>
        )}
      </div>

      {/* Détails du plat */}
      <div className="flex flex-1 flex-col justify-between">
        <div>
          <div className="flex items-start justify-between gap-2">
            <h4 className="font-semibold text-gray-900 dark:text-white line-clamp-1">{item.name}</h4>
            {item.category && (
              <span className="shrink-0 rounded bg-gray-100 dark:bg-[#262626] px-2 py-0.5 text-[10px] font-medium text-gray-600 dark:text-gray-300">
                {item.category}
              </span>
            )}
          </div>
          {item.description && (
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400 line-clamp-2">
              {item.description}
            </p>
          )}
        </div>

        {/* Prix et Actions */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 dark:border-[#262626] pt-2">
          {isPromoActive ? (
            <div className="flex items-baseline gap-1.5">
              <span className="font-bold text-brand-600 dark:text-brand-400">
                {formatPrice(item.promo_price!)}
              </span>
              <span className="text-[11px] text-stone-400 line-through">
                {formatPrice(item.price)}
              </span>
              {discount && (
                <span className="rounded bg-[#FFE6C7] px-1 py-0.2 text-[9px] font-bold text-[#8A6F5A] dark:bg-[#2C2622] dark:text-[#FFE6C7]">
                  -{discount}%
                </span>
              )}
            </div>
          ) : (
            <span className="font-bold text-brand-600 dark:text-brand-400">
              {formatPrice(item.price)}
            </span>
          )}

          {showActions && (
            <div className="flex items-center gap-1.5">
              {/* Toggle rapide Disponibilité */}
              {onToggleAvailability && (
                <button
                  onClick={() => onToggleAvailability(item)}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                    item.is_available
                      ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-400'
                      : 'bg-red-50 text-red-700 hover:bg-red-100 dark:bg-red-950/40 dark:text-red-400'
                  }`}
                  title={item.is_available ? 'Mettre en rupture' : 'Rendre disponible'}
                >
                  {item.is_available ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>En stock</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="h-3.5 w-3.5" />
                      <span>En rupture</span>
                    </>
                  )}
                </button>
              )}

              {onAdd && (
                <button
                  onClick={() => onAdd(item)}
                  disabled={!item.is_available}
                  className="rounded-lg bg-brand-600 px-3 py-1 text-xs font-medium text-white hover:bg-brand-700 disabled:opacity-50"
                >
                  Ajouter
                </button>
              )}

              {onEdit && (
                <button
                  onClick={() => onEdit(item)}
                  className="rounded-lg border border-gray-200 p-1.5 text-gray-600 hover:bg-gray-100 dark:border-[#262626] dark:text-gray-300 dark:hover:bg-[#202020]"
                  title="Modifier le plat"
                >
                  <Edit2 className="h-3.5 w-3.5" />
                </button>
              )}

              {onDelete && (
                <button
                  onClick={() => onDelete(item.id)}
                  className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:text-red-400 dark:hover:bg-red-950/30"
                  title="Supprimer le plat"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </Card>
  )
}
