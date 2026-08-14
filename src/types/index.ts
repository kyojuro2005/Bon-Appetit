export type Theme = 'light' | 'dark'

export type UserRole = 'master' | 'restaurant_owner'

export type SubscriptionStatus = 'active' | 'trial' | 'cancelled' | 'suspended'

export type OrderStatus = 'pending' | 'preparing' | 'ready' | 'served' | 'validated' | 'reported'

export interface Restaurant {
  id: string
  owner_id: string
  owner_name?: string | null
  owner_phone?: string | null
  owner_email?: string | null
  name: string
  slug: string
  logo_url?: string | null
  theme: Theme
  subscription_status: SubscriptionStatus
  is_active: boolean
  suspension_reason?: string | null
  app_lock_password: string | null
  created_at: string
  updated_at: string
}

export interface MenuItem {
  id: string
  restaurant_id: string
  name: string
  description: string | null
  price: number
  image_url: string | null
  category?: string | null
  is_available: boolean
  sort_order: number
  created_at: string
  updated_at: string
}

export interface Order {
  id: string
  restaurant_id: string
  client_session_id: string
  customer_name: string | null
  total_amount: number
  arrival_time: string
  status: OrderStatus
  notes: string | null
  reminder_sent: boolean
  created_at: string
  updated_at: string
  order_items?: OrderItemWithMenu[]
}

export interface OrderItem {
  id: string
  order_id: string
  menu_item_id: string
  quantity: number
  unit_price: number
  created_at: string
}

export interface OrderItemWithMenu extends OrderItem {
  menu_item?: MenuItem
}

export interface ActivityLog {
  id: string
  restaurant_id: string
  action_type: string
  description: string
  metadata: Record<string, unknown>
  created_at: string
}

export interface AppNotification {
  id: string
  restaurant_id: string
  title: string
  message: string
  is_read: boolean
  created_at: string
}

export interface CartItem {
  menuItem: MenuItem
  quantity: number
}

export interface CreateOrderPayload {
  restaurantId: string
  clientSessionId: string
  customerName?: string
  arrivalTime: string
  notes?: string
  items: { menuItemId: string; quantity: number; unitPrice: number }[]
}

export interface MasterCreateRestaurantPayload {
  name: string
  ownerName: string
  ownerPhone: string
  ownerEmail: string
  password?: string
  subscriptionStatus?: SubscriptionStatus
}

export interface DailyStats {
  date: string
  total: number
  validated: number
  pending: number
  ready: number
  revenue: number
}

export const MENU_CATEGORIES = [
  'Plats principaux',
  'Spécialités togolaises',
  'Entrées',
  'Boissons',
  'Desserts',
] as const

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'En attente',
  preparing: 'En préparation',
  ready: 'Prête',
  served: 'Servie',
  validated: 'Validée',
  reported: 'Signalée',
}

export const ORDER_STATUS_COLORS: Record<OrderStatus, string> = {
  pending: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800',
  preparing: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800',
  ready: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800',
  served: 'bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300 border border-teal-200 dark:border-teal-800',
  validated: 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800',
  reported: 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300 border border-red-200 dark:border-red-800',
}

export const SUBSCRIPTION_STATUS_LABELS: Record<SubscriptionStatus, string> = {
  active: 'Actif',
  trial: 'Essai',
  cancelled: 'Résilié',
  suspended: 'Suspendu',
}

export const SUBSCRIPTION_STATUS_COLORS: Record<SubscriptionStatus, string> = {
  active: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800',
  trial: 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-400 border border-blue-200 dark:border-blue-800',
  cancelled: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300 border border-gray-300 dark:border-gray-700',
  suspended: 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-400 border border-red-200 dark:border-red-800',
}
