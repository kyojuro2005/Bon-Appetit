import { Calendar, Layers, Building2, Check } from 'lucide-react'
import { SUBSCRIPTION_PLANS_CONFIG, type SubscriptionPlan } from '@/types'
import { formatPrice } from '@/lib/utils'

export type PaidSubscriptionPlan = Exclude<SubscriptionPlan, 'trial'>

interface SubscriptionPlansGridProps {
  selectedPlan: PaidSubscriptionPlan
  onSelectPlan: (plan: PaidSubscriptionPlan) => void
  onSubscribe?: (plan: PaidSubscriptionPlan) => void
  actionLabel?: string
}

const PAID_PLANS: PaidSubscriptionPlan[] = ['monthly', 'quarterly', 'yearly']

export function SubscriptionPlansGrid({
  selectedPlan,
  onSelectPlan,
  onSubscribe,
  actionLabel = 'Souscrire à cette formule',
}: SubscriptionPlansGridProps) {
  return (
    <div className="grid gap-4 md:grid-cols-3 items-stretch">
      {PAID_PLANS.map((planKey) => {
        const plan = SUBSCRIPTION_PLANS_CONFIG[planKey]
        const isSelected = selectedPlan === planKey
        const isRecommended = plan.recommended

        return (
          <div
            key={planKey}
            onClick={() => onSelectPlan(planKey)}
            className={`relative cursor-pointer rounded-2xl border p-5 transition-all text-left flex flex-col justify-between ${
              isSelected
                ? isRecommended
                  ? 'border-brand-600 bg-brand-50/60 shadow-md ring-2 ring-brand-600 dark:border-brand-500 dark:bg-brand-950/40'
                  : 'border-emerald-600 bg-emerald-50/50 shadow-sm ring-2 ring-emerald-600/40 dark:border-emerald-600 dark:bg-emerald-950/30'
                : isRecommended
                ? 'border-brand-300 bg-white hover:border-brand-500 hover:bg-brand-50/20 dark:border-brand-900/60 dark:bg-[#1A1715]'
                : 'border-gray-200 bg-white hover:border-gray-300 dark:border-[#2C2622] dark:bg-[#1A1715]'
            }`}
          >
            {isRecommended ? (
              <span className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-brand-600 px-3 py-0.5 text-[10px] font-black uppercase tracking-wider text-white shadow-xs">
                Recommandé
              </span>
            ) : plan.savingsBadge ? (
              <span className="absolute -top-3 right-3 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-bold text-white shadow-xs">
                {plan.savingsBadge}
              </span>
            ) : null}

            <div>
              <div className="flex items-center justify-between gap-2 mt-1">
                <span className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
                  {planKey === 'monthly' && <Calendar className="h-4 w-4 text-brand-600" />}
                  {planKey === 'quarterly' && <Layers className="h-4 w-4 text-brand-600" />}
                  {planKey === 'yearly' && <Building2 className="h-4 w-4 text-emerald-600" />}
                  <span>{plan.name}</span>
                </span>
                <div
                  className={`h-4 w-4 shrink-0 rounded-full border flex items-center justify-center transition-colors ${
                    isSelected
                      ? isRecommended
                        ? 'border-brand-600 bg-brand-600 text-white'
                        : 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-gray-300 dark:border-gray-600'
                  }`}
                >
                  {isSelected && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                </div>
              </div>

              <p className="mt-3 text-2xl font-black text-brand-600 dark:text-brand-400">
                {formatPrice(plan.price)}
                <span className="text-xs font-normal text-gray-500 dark:text-gray-400 ml-1">
                  {plan.period}
                </span>
              </p>

              <p className="mt-1.5 text-xs text-gray-600 dark:text-gray-400 min-h-[34px]">
                {plan.description}
              </p>

              <div className="my-3.5 border-t border-gray-100 dark:border-[#2C2622]" />

              <ul className="space-y-2 text-xs text-gray-600 dark:text-gray-300">
                {plan.features.map((feature, idx) => (
                  <li key={idx} className="flex items-start gap-2 leading-snug">
                    <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-5 pt-3 border-t border-gray-100 dark:border-[#2C2622]">
              {onSubscribe ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onSelectPlan(planKey)
                    onSubscribe(planKey)
                  }}
                  className={`w-full text-center text-xs font-bold py-2.5 px-3 rounded-xl transition-colors ${
                    isSelected
                      ? isRecommended
                        ? 'bg-brand-600 hover:bg-brand-700 text-white'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      : 'bg-gray-100 hover:bg-gray-200 text-gray-800 dark:bg-[#262626] dark:hover:bg-[#333] dark:text-gray-200'
                  }`}
                >
                  {actionLabel}
                </button>
              ) : (
                <span
                  className={`block text-center text-xs font-bold py-2 px-3 rounded-xl transition-colors ${
                    isSelected
                      ? isRecommended
                        ? 'bg-brand-600 text-white'
                        : 'bg-emerald-600 text-white'
                      : 'bg-gray-100 text-gray-700 dark:bg-[#262626] dark:text-gray-300'
                  }`}
                >
                  {isSelected ? 'Sélectionné' : 'Choisir cette formule'}
                </span>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
