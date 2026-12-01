import { config } from '@/config'
import type { Order, MenuItem } from '@/types'
import { ORDER_STATUS_LABELS } from '@/types'

export function formatPrice(amount: number): string {
  return `${amount.toLocaleString('fr-FR')} ${config.app.currencySymbol}`
}

export function getItemEffectivePrice(item: MenuItem): number {
  if (item.is_promo && item.promo_price && item.promo_price > 0 && item.promo_price < item.price) {
    return item.promo_price
  }
  return item.price
}

export function getItemDiscountPercent(item: MenuItem): number | null {
  if (item.is_promo && item.promo_price && item.promo_price > 0 && item.promo_price < item.price) {
    return Math.round(((item.price - item.promo_price) / item.price) * 100)
  }
  return null
}

export function generateSlug(name: string): string {
  return (
    name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 50) || 'restaurant'
  )
}

export function getClientSessionId(): string {
  const key = 'bon-appetit-client-session'
  let sessionId = localStorage.getItem(key)
  if (!sessionId) {
    sessionId = crypto.randomUUID()
    localStorage.setItem(key, sessionId)
  }
  return sessionId
}

export function getClientUrl(slug: string): string {
  return `${window.location.origin}/client/${slug}`
}

export function isToday(dateStr: string): boolean {
  const date = new Date(dateStr)
  const today = new Date()
  return (
    date.getDate() === today.getDate() &&
    date.getMonth() === today.getMonth() &&
    date.getFullYear() === today.getFullYear()
  )
}

export function cn(...classes: (string | false | undefined | null)[]): string {
  return classes.filter(Boolean).join(' ')
}

export async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder()
  const data = encoder.encode(password)
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('')
}

export function formatDateTime(dateStr: string): string {
  return new Date(dateStr).toLocaleString('fr-FR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatTime(dateStr: string): string {
  return new Date(dateStr).toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function exportOrdersToCSV(orders: Order[], restaurantName: string = 'restaurant') {
  if (orders.length === 0) return

  const headers = [
    'ID Commande',
    'Date & Heure',
    'Client',
    'Statut',
    'Total (FCFA)',
    'Plats commandés',
    'Notes',
  ]

  const rows = orders.map((order) => {
    const itemsSummary = order.order_items
      ? order.order_items
          .map((item) => `${item.quantity}x ${item.menu_item?.name || 'Plat'} (${item.unit_price} FCFA)`)
          .join(' | ')
      : 'Détail indisponible'

    return [
      `"${order.id.slice(0, 8)}"`,
      `"${new Date(order.created_at).toLocaleString('fr-FR')}"`,
      `"${order.customer_name || 'Client sur place'}"`,
      `"${ORDER_STATUS_LABELS[order.status] || order.status}"`,
      order.total_amount,
      `"${itemsSummary.replace(/"/g, '""')}"`,
      `"${(order.notes || '').replace(/"/g, '""')}"`,
    ].join(';')
  })

  const csvContent = '\uFEFF' + [headers.join(';'), ...rows].join('\r\n')
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.setAttribute('href', url)
  link.setAttribute('download', `commandes_${generateSlug(restaurantName)}_${new Date().toISOString().slice(0, 10)}.csv`)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export function escapeHtml(input: string): string {
  return String(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function maskCardNumber(card?: string | null): string | undefined {
  if (!card) return undefined
  const digits = card.replace(/\D/g, '')
  if (digits.length < 4) return undefined
  return `**** **** **** ${digits.slice(-4)}`
}

export interface RestaurantPaymentChannels {
  tmoney: string | null
  flooz: string | null
  card: boolean
}

export function getRestaurantPaymentChannels(
  restaurant?: {
    payment_operator_primary?: 'mixx' | 'flooz' | 'card' | null
    payment_phone_primary?: string | null
    payment_operator_secondary?: 'mixx' | 'flooz' | 'card' | null
    payment_phone_secondary?: string | null
    payment_card_number?: string | null
    has_tmoney?: boolean
    has_flooz?: boolean
    has_card?: boolean
  } | null
): RestaurantPaymentChannels {
  if (!restaurant) {
    return { tmoney: null, flooz: null, card: false }
  }

  let tmoney: string | null = restaurant.has_tmoney ? 'configured' : null
  let flooz: string | null = restaurant.has_flooz ? 'configured' : null
  let card = Boolean(restaurant.has_card || restaurant.payment_card_number?.trim())

  if (restaurant.payment_operator_primary === 'mixx' && restaurant.payment_phone_primary?.trim()) {
    tmoney = restaurant.payment_phone_primary.trim()
  } else if (restaurant.payment_operator_primary === 'flooz' && restaurant.payment_phone_primary?.trim()) {
    flooz = restaurant.payment_phone_primary.trim()
  } else if (restaurant.payment_operator_primary === 'card') {
    card = true
  }

  if (restaurant.payment_operator_secondary === 'mixx' && restaurant.payment_phone_secondary?.trim()) {
    tmoney = tmoney || restaurant.payment_phone_secondary.trim()
  } else if (restaurant.payment_operator_secondary === 'flooz' && restaurant.payment_phone_secondary?.trim()) {
    flooz = flooz || restaurant.payment_phone_secondary.trim()
  } else if (restaurant.payment_operator_secondary === 'card') {
    card = true
  }

  // Gérer le format multi-numéros ("Mixx: +228... | Flooz: +228...")
  if (restaurant.payment_phone_secondary?.includes('|') || restaurant.payment_phone_secondary?.includes(':')) {
    const parts = restaurant.payment_phone_secondary.split('|')
    for (const part of parts) {
      const trimmed = part.trim()
      if (/^mixx\s*:/i.test(trimmed)) {
        tmoney = tmoney || trimmed.replace(/^mixx\s*:\s*/i, '').trim()
      } else if (/^flooz\s*:/i.test(trimmed)) {
        flooz = flooz || trimmed.replace(/^flooz\s*:\s*/i, '').trim()
      }
    }
  }

  return { tmoney, flooz, card }
}
