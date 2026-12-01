import { supabase } from '@/lib/supabase'
import type { Restaurant, SubscriptionPlan } from '@/types'

export type PaidPlan = Exclude<SubscriptionPlan, 'trial'>

export interface CreateSasPayResponse {
  idempotencyKey: string
  paymentId: string | null
  sessionId: string | null
  checkoutUrl: string | null
  flow: 'checkout' | 'softpay'
  status: string
}

export interface VerifySasPayResponse {
  status: 'PENDING' | 'SUCCESS' | 'FAILED'
  alreadyFulfilled?: boolean
  rateLimited?: boolean
  charged?: string
  net_amount?: string | null
  currency?: string
  restaurant?: Restaurant
}

export async function createSasPaySubscriptionPayment(params: {
  restaurantId: string
  plan: PaidPlan
  flow?: 'checkout' | 'softpay'
  phone?: string
  network?: string
}): Promise<CreateSasPayResponse> {
  const { data, error } = await supabase.functions.invoke('saspay-create-payment', {
    body: params,
  })

  if (error) {
    throw new Error(error.message || 'Impossible d’initialiser le paiement SasPay.')
  }
  if (data?.error) {
    throw new Error(data.error)
  }
  return data as CreateSasPayResponse
}

export async function verifySasPaySubscriptionPayment(params: {
  idempotencyKey?: string
  paymentId?: string | null
  sessionId?: string | null
}): Promise<VerifySasPayResponse> {
  const { data, error } = await supabase.functions.invoke('saspay-verify-payment', {
    body: params,
  })

  if (error) {
    throw new Error(error.message || 'Impossible de vérifier le statut du paiement.')
  }
  if (data?.error) {
    throw new Error(data.error)
  }
  return data as VerifySasPayResponse
}

export async function createSasPayOrderPayment(params: {
  restaurantId: string
  slug?: string
  clientSessionId: string
  customerName?: string
  customerPhone?: string
  arrivalTime: string
  notes?: string
  paymentMethod: 'tmoney' | 'flooz' | 'card'
  items: { menuItemId: string; quantity: number }[]
}): Promise<CreateSasPayResponse> {
  const { data, error } = await supabase.functions.invoke('saspay-create-order-payment', {
    body: params,
  })
  if (error) throw new Error(error.message || 'Impossible d’initialiser le paiement SasPay.')
  if (data?.error) throw new Error(data.error)
  return data as CreateSasPayResponse
}

export async function verifySasPayOrderPayment(params: {
  idempotencyKey?: string
  paymentId?: string | null
  sessionId?: string | null
}): Promise<{ status: 'PENDING' | 'SUCCESS' | 'FAILED'; orderId?: string; reference?: string }> {
  const { data, error } = await supabase.functions.invoke('saspay-verify-order-payment', {
    body: params,
  })
  if (error) throw new Error(error.message || 'Impossible de vérifier le paiement.')
  if (data?.error) throw new Error(data.error)
  return data
}

export interface RetryPayoutsSummary {
  processedBatches: number
  successCount: number
  failedCount: number
  skippedBelowThresholdCount: number
  lastError?: string
}

export async function retryPendingOrderPayouts(): Promise<RetryPayoutsSummary> {
  const { data, error } = await supabase.functions.invoke('saspay-verify-order-payment', {
    body: { action: 'retry_pending_payouts' },
  })
  if (error) throw new Error(error.message || 'Impossible de relancer les décaissements.')
  if (data?.error) throw new Error(data.error)
  return data as RetryPayoutsSummary
}
