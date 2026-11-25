import type { Order, OrderStatus, PaymentMethod, PaymentStatus } from '@/types'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { PaymentBadge } from '@/components/orders/PaymentBadge'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { formatPrice, formatDateTime, formatTime } from '@/lib/utils'
import { Clock, User, ChefHat, CheckCheck, AlertTriangle, Utensils, CheckCircle2 } from 'lucide-react'

interface OrderCardProps {
  order: Order
  isAdmin?: boolean
  onStatusChange?: (id: string, status: OrderStatus) => void
  onPaymentChange?: (id: string, status: PaymentStatus, method?: PaymentMethod) => void
}

export function OrderCard({
  order,
  isAdmin,
  onStatusChange,
  onPaymentChange,
}: OrderCardProps) {
  return (
    <Card className="border border-gray-200 dark:border-[#262626] transition-all hover:border-gray-300 dark:hover:border-[#333]">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-bold text-gray-500 bg-gray-100 dark:bg-[#202020] px-2 py-0.5 rounded">
              #{order.id.slice(0, 6).toUpperCase()}
            </span>
            {order.customer_name && (
              <span className="flex items-center gap-1 text-sm font-semibold text-gray-900 dark:text-white">
                <User className="h-3.5 w-3.5 text-gray-400" />
                {order.customer_name}
              </span>
            )}
            <StatusBadge status={order.status} />
          </div>
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            Reçue à {formatDateTime(order.created_at)}
          </p>
        </div>

        <div className="text-right">
          <span className="text-base font-bold text-brand-600 dark:text-brand-400 block">
            {formatPrice(order.total_amount)}
          </span>
        </div>
      </div>

      {/* Badge moyen de paiement & état transaction */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
        <PaymentBadge
          method={order.payment_method}
          status={order.payment_status}
          reference={order.payment_reference}
        />
        {order.payment_reference && (
          <span className="text-[10px] font-mono text-gray-400">
            Réf: {order.payment_reference}
          </span>
        )}
      </div>

      <div className="mt-2.5 flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-300 bg-gray-50 dark:bg-[#181818] p-2 rounded-lg">
        <Clock className="h-3.5 w-3.5 text-amber-500 shrink-0" />
        <span>
          Arrivée / Service prévu : <strong>{formatTime(order.arrival_time)}</strong>
        </span>
      </div>

      {order.order_items && order.order_items.length > 0 && (
        <ul className="mt-3 divide-y divide-gray-100 dark:divide-[#262626] border-t border-gray-100 pt-2 dark:border-[#262626]">
          {order.order_items.map((item) => (
            <li key={item.id} className="flex justify-between py-1.5 text-xs">
              <span className="font-medium text-gray-800 dark:text-gray-200">
                <strong className="text-brand-600 dark:text-brand-400">{item.quantity}x</strong>{' '}
                {item.menu_item?.name || 'Article'}
              </span>
              <span className="text-gray-500 dark:text-gray-400">
                {formatPrice(item.unit_price * item.quantity)}
              </span>
            </li>
          ))}
        </ul>
      )}

      {order.notes && (
        <div className="mt-2 rounded bg-amber-50/70 p-2 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-300">
          <strong>Note client :</strong> {order.notes}
        </div>
      )}

      {isAdmin && (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-gray-100 dark:border-[#262626] pt-3">
          {/* Étape 1 : En attente -> Passer en préparation */}
          {order.status === 'pending' && onStatusChange && (
            <Button
              size="sm"
              onClick={() => onStatusChange(order.id, 'preparing')}
              className="bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1.5"
            >
              <ChefHat className="h-3.5 w-3.5" />
              <span>Lancer en cuisine</span>
            </Button>
          )}

          {/* Étape 2 : En préparation -> Marquer prête */}
          {order.status === 'preparing' && onStatusChange && (
            <Button
              size="sm"
              onClick={() => onStatusChange(order.id, 'ready')}
              className="bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5"
            >
              <Utensils className="h-3.5 w-3.5" />
              <span>Commande prête</span>
            </Button>
          )}

          {/* Étape 3 : Prête -> Marquer servie */}
          {order.status === 'ready' && onStatusChange && (
            <Button
              size="sm"
              onClick={() => onStatusChange(order.id, 'served')}
              className="bg-teal-600 hover:bg-teal-700 text-white flex items-center gap-1.5"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              <span>Marquer servie</span>
            </Button>
          )}

          {/* Action Caisse : Encaisser si à régler à table */}
          {order.payment_status !== 'paid' && onPaymentChange && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => onPaymentChange(order.id, 'paid', 'cash')}
              className="bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 flex items-center gap-1.5 text-xs font-bold"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Encaisser (Cash)</span>
            </Button>
          )}

          {/* Servie -> Clôturer / Valider */}
          {order.status === 'served' && onStatusChange && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => onStatusChange(order.id, 'validated')}
              className="flex items-center gap-1.5"
            >
              <CheckCheck className="h-3.5 w-3.5 text-blue-500" />
              <span>Clôturer commande</span>
            </Button>
          )}

          {/* Action annexe : Signaler / Annuler si pending */}
          {order.status === 'pending' && onStatusChange && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => onStatusChange(order.id, 'reported')}
              className="text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center gap-1"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              <span>Signaler</span>
            </Button>
          )}
        </div>
      )}
    </Card>
  )
}
