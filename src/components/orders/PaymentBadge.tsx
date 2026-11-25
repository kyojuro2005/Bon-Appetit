import { Smartphone, CreditCard, Banknote, CheckCircle, Clock, AlertCircle } from 'lucide-react'
import type { PaymentMethod, PaymentStatus } from '@/types'

interface PaymentBadgeProps {
  method?: PaymentMethod | null
  status?: PaymentStatus | null
  reference?: string | null
  className?: string
  compact?: boolean
}

export function PaymentBadge({
  method = 'cash',
  status = 'pending',
  reference,
  className = '',
  compact = false,
}: PaymentBadgeProps) {
  const isPaid = status === 'paid'

  const methodConfig: Record<
    PaymentMethod,
    { label: string; shortLabel: string; Icon: typeof Smartphone; color: string }
  > = {
    tmoney: {
      label: 'T-Money',
      shortLabel: 'T-Money',
      Icon: Smartphone,
      color: 'text-amber-700 bg-amber-50 border-amber-200 dark:bg-amber-950/30 dark:text-amber-300 dark:border-amber-800/40',
    },
    flooz: {
      label: 'Moov Flooz',
      shortLabel: 'Flooz',
      Icon: Smartphone,
      color: 'text-emerald-700 bg-emerald-50 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-800/40',
    },
    card: {
      label: 'Carte Bancaire',
      shortLabel: 'Carte',
      Icon: CreditCard,
      color: 'text-blue-700 bg-blue-50 border-blue-200 dark:bg-blue-950/30 dark:text-blue-300 dark:border-blue-800/40',
    },
    cash: {
      label: 'À table / Espèces',
      shortLabel: 'Espèces',
      Icon: Banknote,
      color: 'text-stone-700 bg-stone-100 border-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-700',
    },
  }

  const selectedMethod = method || 'cash'
  const config = methodConfig[selectedMethod] || methodConfig.cash
  const Icon = config.Icon

  if (compact) {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold border ${
          isPaid
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800'
            : 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
        } ${className}`}
        title={reference ? `Réf: ${reference}` : undefined}
      >
        <Icon className="h-3 w-3" />
        <span>{config.shortLabel}</span>
        {isPaid ? (
          <CheckCircle className="h-2.5 w-2.5 text-emerald-600 dark:text-emerald-400" />
        ) : (
          <Clock className="h-2.5 w-2.5 text-amber-600 dark:text-amber-400" />
        )}
      </span>
    )
  }

  return (
    <div
      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold border ${
        isPaid
          ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-800/50'
          : selectedMethod === 'cash'
          ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/30 dark:text-amber-300 dark:border-amber-800/50'
          : 'bg-stone-50 text-stone-700 border-stone-200 dark:bg-stone-900 dark:text-stone-300 dark:border-stone-800'
      } ${className}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>
        {config.label} :{' '}
        <strong className={isPaid ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}>
          {isPaid ? 'Payé en ligne' : selectedMethod === 'cash' ? 'À régler à table' : 'En attente'}
        </strong>
      </span>
      {isPaid ? (
        <CheckCircle className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 ml-0.5" />
      ) : status === 'failed' ? (
        <AlertCircle className="h-3.5 w-3.5 text-red-500 ml-0.5" />
      ) : (
        <Clock className="h-3 w-3 text-amber-500 ml-0.5" />
      )}
    </div>
  )
}
