export type Theme = 'light' | 'dark'

export type UserRole = 'master' | 'restaurant_owner'

export type SubscriptionPlan = 'trial' | 'monthly' | 'quarterly' | 'yearly'
export type SubscriptionStatus = 'active' | 'trial' | 'grace_period' | 'expired' | 'cancelled' | 'suspended'

export const SUBSCRIPTION_PLANS_CONFIG = {
  trial: {
    id: 'trial' as SubscriptionPlan,
    name: 'Essai Découverte',
    period: '14 jours',
    price: 0,
    durationDays: 14,
    badge: '14 jours offerts',
    savingsBadge: null,
    recommended: false,
    description: 'Accès complet sans aucun paiement requis pour débuter.',
    features: [
      '14 jours d’accès complet sans engagement',
      'Création et personnalisation du menu',
      'Commandes QR Code en direct illimitées',
      'Sans carte bancaire ni frais cachés',
    ],
  },
  monthly: {
    id: 'monthly' as SubscriptionPlan,
    name: 'Formule Mensuelle',
    period: '/ mois',
    price: 15000,
    durationDays: 30,
    badge: 'Standard',
    savingsBadge: null,
    recommended: false,
    description: 'Flexibilité totale au mois le mois sans engagement.',
    features: [
      '1 mois complet d’exploitation sereine',
      'Paiements Mixx by Yas, Flooz & Carte',
      'Module promotions & avis clients certifiés',
      'Idéal pour démarrer avec souplesse',
    ],
  },
  quarterly: {
    id: 'quarterly' as SubscriptionPlan,
    name: 'Formule Trimestrielle',
    period: '/ 3 mois',
    price: 40000,
    durationDays: 90,
    badge: 'Recommandé',
    savingsBadge: '-5 000 FCFA',
    recommended: true,
    description: 'Le choix idéal : stabilité opérationnelle et rentabilité maximale.',
    features: [
      '3 mois de continuité garantie sans rupture',
      'Économisez 5 000 FCFA vs formule mensuelle',
      'Stabilité assurée en salle et en cuisine',
      'Support prioritaire dédié aux restaurateurs',
    ],
  },
  yearly: {
    id: 'yearly' as SubscriptionPlan,
    name: 'Formule Annuelle',
    period: '/ an',
    price: 100000,
    durationDays: 365,
    badge: 'Économie 80 000 FCFA',
    savingsBadge: '-80 000 FCFA',
    recommended: false,
    description: 'Tranquillité absolue pendant 365 jours complets.',
    features: [
      '1 an entier sans aucune interruption de service',
      'Économie massive de 80 000 FCFA sur l’année',
      'Accès prioritaire à toutes les nouveautés',
      'Assistance VIP continue et personnalisée',
    ],
  },
} as const

export type OrderStatus = 'pending' | 'preparing' | 'ready' | 'served' | 'validated' | 'reported'

export type PaymentMethod = 'tmoney' | 'flooz' | 'card' | 'cash'
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded'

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
  city?: string | null
  district?: string | null
  landmark?: string | null
  latitude?: number | null
  longitude?: number | null
  promo_banner?: string | null
  promo_banner_active?: boolean
  average_rating?: number | null
  review_count?: number
  slogan?: string | null
  description?: string | null
  payment_phone_primary?: string | null
  payment_phone_secondary?: string | null
  payment_operator_primary?: 'mixx' | 'flooz' | 'card' | null
  payment_operator_secondary?: 'mixx' | 'flooz' | 'card' | null
  payment_card_number?: string | null
  payment_card_expiry?: string | null
  payment_card_holder?: string | null
  has_tmoney?: boolean
  has_flooz?: boolean
  has_card?: boolean
  subscription_plan?: SubscriptionPlan | null
  subscription_started_at?: string | null
  subscription_ends_at?: string | null
  grace_period_ends_at?: string | null
  created_at: string
  updated_at: string
}

export interface RestaurantReview {
  id: string
  restaurant_id: string
  order_id?: string | null
  client_session_id?: string | null
  customer_name?: string | null
  rating: number
  comment?: string | null
  is_verified?: boolean
  created_at: string
}

export interface MenuItem {
  id: string
  restaurant_id: string
  name: string
  description: string | null
  price: number
  promo_price?: number | null
  is_promo?: boolean
  promo_label?: string | null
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
  payment_method?: PaymentMethod | null
  payment_status?: PaymentStatus | null
  payment_reference?: string | null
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
  paymentMethod?: PaymentMethod
  paymentStatus?: PaymentStatus
  paymentReference?: string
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
  grace_period: 'Période de grâce',
  expired: 'Expiré',
  cancelled: 'Résilié',
  suspended: 'Suspendu',
}

export const SUBSCRIPTION_STATUS_COLORS: Record<SubscriptionStatus, string> = {
  active: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800',
  trial: 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-400 border border-blue-200 dark:border-blue-800',
  grace_period: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-400 border border-amber-200 dark:border-amber-800',
  expired: 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-400 border border-red-200 dark:border-red-800',
  cancelled: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300 border border-gray-300 dark:border-gray-700',
  suspended: 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-400 border border-red-200 dark:border-red-800',
}
