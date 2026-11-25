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
