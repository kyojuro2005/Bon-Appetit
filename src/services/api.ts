import { createClient } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import { generateSlug } from '@/lib/utils'
import { config } from '@/config'
import type {
  Restaurant,
  MenuItem,
  Order,
  ActivityLog,
  AppNotification,
  CreateOrderPayload,
  MasterCreateRestaurantPayload,
  OrderStatus,
  RestaurantReview,
  PaymentMethod,
  PaymentStatus,
  SubscriptionPlan,
} from '@/types'
import { SUBSCRIPTION_PLANS_CONFIG } from '@/types'

export async function signIn(email: string, password: string) {
  return supabase.auth.signInWithPassword({ email, password })
}

export async function resetPassword(email: string) {
  const redirectUrl = `${window.location.origin}/reset-password`
  return supabase.auth.resetPasswordForEmail(email, {
    redirectTo: redirectUrl,
  })
}

export async function updatePassword(newPassword: string) {
  return supabase.auth.updateUser({
    password: newPassword,
  })
}

export async function resendConfirmationEmail(email: string) {
  return supabase.auth.resend({
    type: 'signup',
    email,
    options: {
      emailRedirectTo: `${window.location.origin}/login`,
    },
  })
}

export async function signUp(
  email: string,
  password: string,
  restaurantName: string,
  ownerName?: string,
  ownerPhone?: string
) {
  const { data, error } = await supabase.auth.signUp({ email, password })
  if (error || !data.user) return { data, error }

  // Détection d'un email déjà existant (Supabase renvoie identities: [] quand Confirm Email est activé)
  if (data.user.identities && data.user.identities.length === 0) {
    return {
      data: null,
      error: new Error(
        "Cette adresse email est déjà enregistrée. Veuillez vous connecter avec ce compte ou utiliser une autre adresse."
      ),
    }
  }

  if (data.session) {
    await supabase.auth.setSession(data.session)
  }

  const now = new Date()
  const endsAt = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000)
  const graceEndsAt = new Date(endsAt.getTime() + 2 * 24 * 60 * 60 * 1000)

  const slug = `${generateSlug(restaurantName)}-${data.user.id.slice(0, 8)}`
  const { data: restaurant, error: restError } = await supabase
    .from('restaurants')
    .insert({
      owner_id: data.user.id,
      name: restaurantName,
      slug,
      owner_name: ownerName || null,
      owner_phone: ownerPhone || null,
      owner_email: email,
      subscription_status: 'trial',
      subscription_plan: 'trial',
      subscription_started_at: now.toISOString(),
      subscription_ends_at: endsAt.toISOString(),
      grace_period_ends_at: graceEndsAt.toISOString(),
      is_active: true,
    })
    .select()
    .single()

  if (restError) return { data: null, error: restError }
  return {
    data: {
      user: data.user,
      restaurant,
      needsEmailConfirmation: !data.session,
    },
    error: null,
  }
}

export interface RestaurantOnboardingPayload {
  email: string
  password: string
  ownerName: string
  restaurantName: string
  slogan?: string
  description?: string
  city?: string
  district?: string
  landmark?: string
  latitude?: number
  longitude?: number
  paymentPhonePrimary?: string
  paymentPhoneSecondary?: string
  paymentOperatorPrimary?: 'mixx' | 'flooz' | 'card'
  paymentOperatorSecondary?: 'mixx' | 'flooz' | 'card'
  paymentCardNumber?: string
  paymentCardExpiry?: string
  paymentCardHolder?: string
  subscriptionPlan?: SubscriptionPlan
}

export async function signUpStep1(email: string, password: string) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${window.location.origin}/login?onboarding_step=2`,
    },
  })
  if (error || !data?.user) {
    return { data: null, error: error || new Error("Impossible de créer le compte utilisateur.") }
  }
  if (data.user.identities && data.user.identities.length === 0) {
    return {
      data: null,
      error: new Error(
        "Cette adresse email est déjà enregistrée. Veuillez vous connecter directement avec ce compte ou utiliser une autre adresse email."
      ),
    }
  }
  if (data.session) {
    await supabase.auth.setSession(data.session)
  }
  return {
    data: {
      user: data.user,
      session: data.session,
      needsEmailConfirmation: !data.session,
    },
    error: null,
  }
}

export async function createRestaurantAfterVerification(
  userId: string,
  payload: Omit<RestaurantOnboardingPayload, 'password'>
) {
  const now = new Date()
  const plan = payload.subscriptionPlan || 'trial'
  const durationDays = SUBSCRIPTION_PLANS_CONFIG[plan]?.durationDays || 14
  const endsAt = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000)
  const graceEndsAt = new Date(endsAt.getTime() + 2 * 24 * 60 * 60 * 1000)

  const slug = `${generateSlug(payload.restaurantName)}-${userId.slice(0, 8)}`
  const { data: restaurant, error: restError } = await supabase
    .from('restaurants')
    .insert({
      owner_id: userId,
      name: payload.restaurantName,
      slug,
      slogan: payload.slogan || null,
      description: payload.description || null,
      owner_name: payload.ownerName,
      owner_phone: payload.paymentPhonePrimary || null,
      owner_email: payload.email,
      city: payload.city || 'Lomé',
      district: payload.district || null,
      landmark: payload.landmark || null,
      latitude: payload.latitude || null,
      longitude: payload.longitude || null,
      payment_phone_primary: payload.paymentPhonePrimary || null,
      payment_phone_secondary: payload.paymentPhoneSecondary || null,
      payment_operator_primary: payload.paymentOperatorPrimary || 'mixx',
      payment_operator_secondary: payload.paymentOperatorSecondary || null,
      payment_card_number: payload.paymentCardNumber || null,
      payment_card_expiry: payload.paymentCardExpiry || null,
      payment_card_holder: payload.paymentCardHolder || null,
      subscription_status: plan === 'trial' ? 'trial' : 'active',
      subscription_plan: plan,
      subscription_started_at: now.toISOString(),
      subscription_ends_at: endsAt.toISOString(),
      grace_period_ends_at: graceEndsAt.toISOString(),
      is_active: true,
    })
    .select()
    .single()

  if (restError) return { data: null, error: restError }
  return { data: restaurant, error: null }
}

export async function signUpWithOnboarding(payload: RestaurantOnboardingPayload) {
  const { data, error } = await supabase.auth.signUp({
    email: payload.email,
    password: payload.password,
    options: {
      emailRedirectTo: `${window.location.origin}/login`,
    },
  })
  if (error || !data?.user) return { data: null, error: error || new Error("Impossible de créer l'utilisateur.") }

  // Détection d'un email déjà existant (Supabase renvoie identities: [] quand Confirm Email est activé pour masquer l'énumération)
  if (data.user.identities && data.user.identities.length === 0) {
    return {
      data: null,
      error: new Error(
        "Cette adresse email est déjà enregistrée dans Supabase. Veuillez vous connecter directement avec ce compte ou utiliser une autre adresse email."
      ),
    }
  }

  // Si une session est renvoyée, on l'active explicitement sur l'instance supabase
  if (data.session) {
    await supabase.auth.setSession(data.session)
  }

  const now = new Date()
  const plan = payload.subscriptionPlan || 'trial'
  const durationDays = SUBSCRIPTION_PLANS_CONFIG[plan]?.durationDays || 14
  const endsAt = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000)
  const graceEndsAt = new Date(endsAt.getTime() + 2 * 24 * 60 * 60 * 1000)

  const slug = `${generateSlug(payload.restaurantName)}-${data.user.id.slice(0, 8)}`
  const { data: restaurant, error: restError } = await supabase
    .from('restaurants')
    .insert({
      owner_id: data.user.id,
      name: payload.restaurantName,
      slug,
      slogan: payload.slogan || null,
      description: payload.description || null,
      owner_name: payload.ownerName,
      owner_phone: payload.paymentPhonePrimary || null,
      owner_email: payload.email,
      city: payload.city || 'Lomé',
      district: payload.district || null,
      landmark: payload.landmark || null,
      latitude: payload.latitude || null,
      longitude: payload.longitude || null,
      payment_phone_primary: payload.paymentPhonePrimary || null,
      payment_phone_secondary: payload.paymentPhoneSecondary || null,
      payment_operator_primary: payload.paymentOperatorPrimary || 'mixx',
      payment_operator_secondary: payload.paymentOperatorSecondary || null,
      payment_card_number: payload.paymentCardNumber || null,
      payment_card_expiry: payload.paymentCardExpiry || null,
      payment_card_holder: payload.paymentCardHolder || null,
      subscription_status: plan === 'trial' ? 'trial' : 'active',
      subscription_plan: plan,
      subscription_started_at: now.toISOString(),
      subscription_ends_at: endsAt.toISOString(),
      grace_period_ends_at: graceEndsAt.toISOString(),
      is_active: true,
    })
    .select()
    .single()

  if (restError) {
    if (restError.message?.includes('foreign key constraint') || restError.message?.includes('restaurants_owner_id_fkey')) {
      const helpfulError = new Error(
        "L'adresse email est déjà enregistrée dans Supabase Auth. Désactivez 'Confirm email' dans Supabase (Authentication > Providers > Email), supprimez l'utilisateur de test dans Authentication > Users, ou testez avec une nouvelle adresse email."
      )
      return { data: null, error: helpfulError }
    }
    if (restError.message?.includes('row-level security') || restError.code === '42501') {
      const helpfulError = new Error(
        "Sécurité Supabase (RLS) : La création du restaurant a été restreinte. Veuillez exécuter la commande SQL 'CREATE POLICY \"Allow restaurant creation on signup\" ON restaurants FOR INSERT WITH CHECK (true);' dans le SQL Editor de Supabase."
      )
      return { data: null, error: helpfulError }
    }
    return { data: null, error: restError }
  }
  return {
    data: {
      user: data.user,
      restaurant,
      needsEmailConfirmation: !data.session,
    },
    error: null,
  }
}

export async function renewRestaurantSubscription(
  restaurantId: string,
  plan: SubscriptionPlan,
  paymentMethod: string,
  paymentReference?: string
) {
  const now = new Date()
  const durationDays = SUBSCRIPTION_PLANS_CONFIG[plan]?.durationDays || 30
  const endsAt = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000)
  const graceEndsAt = new Date(endsAt.getTime() + 2 * 24 * 60 * 60 * 1000)

  const { data, error } = await supabase
    .from('restaurants')
    .update({
      subscription_status: 'active',
      subscription_plan: plan,
      subscription_ends_at: endsAt.toISOString(),
      grace_period_ends_at: graceEndsAt.toISOString(),
      is_active: true,
    })
    .eq('id', restaurantId)
    .select()
    .single()

  if (!error) {
    await logActivity(
      restaurantId,
      'subscription_renewed',
      `Abonnement renouvelé (${plan.toUpperCase()} - ${SUBSCRIPTION_PLANS_CONFIG[plan].price} FCFA via ${paymentMethod})`,
      { reference: paymentReference }
    )
  }
  return { data, error }
}

export async function extendRestaurantSubscriptionByMaster(
  restaurantId: string,
  additionalDays: number
) {
  const { data: current } = await supabase.from('restaurants').select('*').eq('id', restaurantId).single()
  const currentEnd = current?.subscription_ends_at ? new Date(current.subscription_ends_at) : new Date()
  const baseDate = currentEnd > new Date() ? currentEnd : new Date()
  const newEndsAt = new Date(baseDate.getTime() + additionalDays * 24 * 60 * 60 * 1000)
  const graceEndsAt = new Date(newEndsAt.getTime() + 2 * 24 * 60 * 60 * 1000)

  return supabase
    .from('restaurants')
    .update({
      subscription_status: 'active',
      subscription_ends_at: newEndsAt.toISOString(),
      grace_period_ends_at: graceEndsAt.toISOString(),
      is_active: true,
    })
    .eq('id', restaurantId)
    .select()
    .single()
}

export async function signOut() {
  return supabase.auth.signOut()
}

export async function getSession() {
  return supabase.auth.getSession()
}

export async function fetchRestaurantByOwner(ownerId: string): Promise<Restaurant | null> {
  const { data, error } = await supabase
    .from('restaurants')
    .select('*')
    .eq('owner_id', ownerId)
    .single()
  if (error) return null
  return data
}

export async function fetchRestaurantBySlug(slug: string): Promise<Restaurant | null> {
  const { data, error } = await supabase
    .from('restaurants')
    .select('*')
    .eq('slug', slug)
    .single()
  if (error) return null
  return data
}

export async function updateRestaurant(
  id: string,
  updates: Partial<Restaurant>
) {
  return supabase.from('restaurants').update(updates).eq('id', id).select().single()
}

// ==========================================
// MASTER (SUPER ADMIN) SERVICES
// ==========================================

export async function fetchMasterRestaurants(): Promise<Restaurant[]> {
  const { data, error } = await supabase
    .from('restaurants')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) {
    console.error('Erreur fetchMasterRestaurants:', error)
    return []
  }
  return data || []
}

export interface MasterSubscriptionPayment {
  id: string
  restaurant_id: string
  plan: 'monthly' | 'quarterly' | 'yearly'
  saspay_payment_id: string | null
  flow: string
  amount: string
  net_amount: string | null
  currency: string
  network: string | null
  status: 'PENDING' | 'SUCCESS' | 'FAILED' | 'CANCELLED'
  fulfilled_at: string | null
  created_at: string
  restaurants?: { name: string; slug: string } | null
}

export interface MasterOrderPayment {
  id: string
  restaurant_id: string
  order_id: string | null
  saspay_payment_id: string | null
  payout_id: string | null
  payout_batch_id: string | null
  payout_status: 'PENDING' | 'QUEUED' | 'PROCESSING' | 'SUCCESS' | 'FAILED' | 'SKIPPED'
  payout_error: string | null
  recipient_phone: string | null
  recipient_method: string | null
  amount: string
  net_amount: string | null
  currency: string
  status: 'PENDING' | 'SUCCESS' | 'FAILED' | 'CANCELLED'
  fulfilled_at: string | null
  created_at: string
  restaurants?: { name: string; slug: string } | null
}

export async function fetchMasterSubscriptionPayments(): Promise<MasterSubscriptionPayment[]> {
  const { data, error } = await supabase
    .from('subscription_payments')
    .select('id, restaurant_id, plan, saspay_payment_id, flow, amount, net_amount, currency, network, status, fulfilled_at, created_at, restaurants(name, slug)')
    .order('created_at', { ascending: false })
    .limit(200)
  if (error) {
    console.error('Erreur fetchMasterSubscriptionPayments:', error)
    return []
  }
  return (data as unknown as MasterSubscriptionPayment[]) || []
}

export async function fetchMasterOrderPayments(): Promise<MasterOrderPayment[]> {
  const { data, error } = await supabase
    .from('order_payments')
    .select('id, restaurant_id, order_id, saspay_payment_id, payout_id, payout_batch_id, payout_status, payout_error, recipient_phone, recipient_method, amount, net_amount, currency, status, fulfilled_at, created_at, restaurants(name, slug)')
    .order('created_at', { ascending: false })
    .limit(200)
  if (error) {
    console.error('Erreur fetchMasterOrderPayments:', error)
    return []
  }
  return (data as unknown as MasterOrderPayment[]) || []
}

export async function createRestaurantByMaster(payload: MasterCreateRestaurantPayload) {
  let ownerId: string | null = null

  // Création du compte Auth restaurateur sans perturber la session Master
  if (payload.ownerEmail && payload.password) {
    try {
      const tempAuthClient = createClient(config.supabase.url, config.supabase.anonKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      })

      const { data: authData, error: authError } = await tempAuthClient.auth.signUp({
        email: payload.ownerEmail.trim(),
        password: payload.password,
      })

      if (authError) {
        console.warn('Création auth restaurant:', authError.message)
      } else if (authData.user) {
        ownerId = authData.user.id
      }
    } catch (e) {
      console.error('Erreur inscription auth restaurant:', e)
    }
  }

  const slug = `${generateSlug(payload.name)}-${Math.random().toString(36).slice(2, 8)}`
  
  const { data, error } = await supabase
    .from('restaurants')
    .insert({
      name: payload.name,
      owner_id: ownerId,
      owner_name: payload.ownerName,
      owner_phone: payload.ownerPhone,
      owner_email: payload.ownerEmail,
      slug,
      subscription_status: payload.subscriptionStatus || 'active',
      is_active: true,
    })
    .select()
    .single()

  return { data, error }
}

export async function toggleRestaurantActiveStatus(
  restaurantId: string,
  isActive: boolean,
  reason?: string
) {
  return supabase
    .from('restaurants')
    .update({
      is_active: isActive,
      suspension_reason: isActive ? null : (reason || 'Compte suspendu par l\'administrateur'),
      subscription_status: isActive ? 'active' : 'suspended',
    })
    .eq('id', restaurantId)
    .select()
    .single()
}

export async function deleteRestaurantByMaster(restaurantId: string) {
  try {
    const { data: orders } = await supabase
      .from('orders')
      .select('id')
      .eq('restaurant_id', restaurantId)

    if (orders && orders.length > 0) {
      const orderIds = orders.map((o) => o.id)
      await supabase.from('order_items').delete().in('order_id', orderIds)
      await supabase.from('orders').delete().eq('restaurant_id', restaurantId)
    }

    await supabase.from('menu_items').delete().eq('restaurant_id', restaurantId)
    await supabase.from('activity_logs').delete().eq('restaurant_id', restaurantId)
    await supabase.from('notifications').delete().eq('restaurant_id', restaurantId)

    return supabase.from('restaurants').delete().eq('id', restaurantId)
  } catch (err) {
    console.error('Erreur lors de la suppression en cascade par le master:', err)
    return supabase.from('restaurants').delete().eq('id', restaurantId)
  }
}

// ==========================================
// MENU ITEMS
// ==========================================

export async function fetchMenuItems(restaurantId: string): Promise<MenuItem[]> {
  const { data, error } = await supabase
    .from('menu_items')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .order('sort_order', { ascending: true })
  if (error) return []
  return data
}

export async function fetchAvailableMenuItems(restaurantId: string): Promise<MenuItem[]> {
  const { data, error } = await supabase
    .from('menu_items')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .eq('is_available', true)
    .order('sort_order', { ascending: true })
  if (error) return []
  return data
}

export async function createMenuItem(
  item: Omit<MenuItem, 'id' | 'created_at' | 'updated_at'>
) {
  return supabase.from('menu_items').insert(item).select().single()
}

export async function updateMenuItem(id: string, updates: Partial<MenuItem>) {
  return supabase.from('menu_items').update(updates).eq('id', id).select().single()
}

export async function deleteMenuItem(id: string) {
  return supabase.from('menu_items').delete().eq('id', id)
}

// ==========================================
// ORDERS
// ==========================================

export async function fetchOrders(restaurantId: string): Promise<Order[]> {
  const { data, error } = await supabase
    .from('orders')
    .select(`
      *,
      order_items (
        *,
        menu_item:menu_items (*)
      )
    `)
    .eq('restaurant_id', restaurantId)
    .order('created_at', { ascending: false })
  if (error) return []
  return data as Order[]
}

export async function fetchClientOrders(
  restaurantId: string,
  clientSessionId: string
): Promise<Order[]> {
  const { data, error } = await supabase
    .from('orders')
    .select(`
      *,
      order_items (
        *,
        menu_item:menu_items (*)
      )
    `)
    .eq('restaurant_id', restaurantId)
    .eq('client_session_id', clientSessionId)
    .order('created_at', { ascending: false })
  if (error) return []
  return data as Order[]
}

export async function createOrder(payload: CreateOrderPayload) {
  const total = payload.items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0)

  const { data: order, error: orderError } = await supabase
    .from('orders')
    .insert({
      restaurant_id: payload.restaurantId,
      client_session_id: payload.clientSessionId,
      customer_name: payload.customerName,
      total_amount: total,
      arrival_time: payload.arrivalTime,
      notes: payload.notes,
      status: 'pending',
      payment_method: payload.paymentMethod || 'cash',
      payment_status: payload.paymentStatus || 'pending',
      payment_reference: payload.paymentReference || null,
    })
    .select()
    .single()

  if (orderError || !order) return { data: null, error: orderError }

  const orderItems = payload.items.map((item) => ({
    order_id: order.id,
    menu_item_id: item.menuItemId,
    quantity: item.quantity,
    unit_price: item.unitPrice,
  }))

  const { error: itemsError } = await supabase.from('order_items').insert(orderItems)
  if (itemsError) return { data: null, error: itemsError }

  await logActivity(payload.restaurantId, 'order_created', `Nouvelle commande de ${total} FCFA (${payload.paymentMethod ? payload.paymentMethod.toUpperCase() : 'CASH'})`)
  await createNotification(
    payload.restaurantId,
    'Nouvelle commande',
    `Commande reçue pour ${formatArrivalTime(payload.arrivalTime)} (${payload.paymentStatus === 'paid' ? 'Payée' : 'À régler'})`
  )

  return { data: order, error: null }
}

export async function updateOrderPayment(
  orderId: string,
  restaurantId: string,
  paymentStatus: PaymentStatus,
  paymentMethod?: PaymentMethod,
  paymentReference?: string
) {
  const updates: Record<string, unknown> = { payment_status: paymentStatus }
  if (paymentMethod) updates.payment_method = paymentMethod
  if (paymentReference) updates.payment_reference = paymentReference

  return supabase
    .from('orders')
    .update(updates)
    .eq('id', orderId)
    .eq('restaurant_id', restaurantId)
    .select()
    .single()
}

function formatArrivalTime(dateStr: string): string {
  return new Date(dateStr).toLocaleString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

export async function updateOrderStatus(orderId: string, status: OrderStatus, restaurantId: string) {
  const { data, error } = await supabase
    .from('orders')
    .update({ status })
    .eq('id', orderId)
    .select()
    .single()

  if (!error && data) {
    const labels: Record<OrderStatus, string> = {
      pending: 'En attente',
      preparing: 'En préparation',
      ready: 'Prête',
      served: 'Servie',
      validated: 'Validée',
      reported: 'Signalée',
    }
    await logActivity(restaurantId, 'order_status', `Commande ${labels[status]}`)
  }

  return { data, error }
}

export async function cancelClientOrder(orderId: string, restaurantId: string) {
  const { data, error } = await supabase
    .from('orders')
    .update({ status: 'reported' as OrderStatus })
    .eq('id', orderId)
    .eq('status', 'pending')
    .select()
    .single()

  if (!error && data) {
    await logActivity(restaurantId, 'order_status', 'Commande annulée par le client')
    await createNotification(
      restaurantId,
      'Commande annulée',
      `Le client a annulé la commande #${orderId.slice(0, 6).toUpperCase()}`
    )
  }

  return { data, error }
}


// ==========================================
// ACTIVITY & NOTIFICATIONS
// ==========================================

export async function fetchActivityLogs(restaurantId: string): Promise<ActivityLog[]> {
  const { data, error } = await supabase
    .from('activity_logs')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .order('created_at', { ascending: false })
  if (error) return []
  return data
}

export async function logActivity(
  restaurantId: string,
  actionType: string,
  description: string,
  metadata: Record<string, unknown> = {}
) {
  return supabase.from('activity_logs').insert({
    restaurant_id: restaurantId,
    action_type: actionType,
    description,
    metadata,
  })
}

export async function fetchNotifications(restaurantId: string): Promise<AppNotification[]> {
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .order('created_at', { ascending: false })
  if (error) return []
  return data
}

export async function createNotification(
  restaurantId: string,
  title: string,
  message: string
) {
  return supabase.from('notifications').insert({
    restaurant_id: restaurantId,
    title,
    message,
  })
}

export async function markNotificationRead(id: string) {
  return supabase.from('notifications').update({ is_read: true }).eq('id', id)
}

export async function markAllNotificationsRead(restaurantId: string) {
  return supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('restaurant_id', restaurantId)
    .eq('is_read', false)
}

export function subscribeToOrders(
  restaurantId: string,
  callback: (order: Order) => void
) {
  return supabase
    .channel(`orders-${restaurantId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'orders',
        filter: `restaurant_id=eq.${restaurantId}`,
      },
      (payload) => {
        callback(payload.new as Order)
      }
    )
    .subscribe()
}

export async function toggleMenuItemAvailability(id: string, isAvailable: boolean) {
  return supabase.from('menu_items').update({ is_available: isAvailable }).eq('id', id).select().single()
}

export async function uploadMenuImage(file: File, restaurantId: string): Promise<string | null> {
  const ext = file.name.split('.').pop()
  const fileName = `${restaurantId}/${crypto.randomUUID()}.${ext}`

  const { error } = await supabase.storage.from('menu-images').upload(fileName, file)
  if (error) {
    console.error('Erreur upload image menu:', error)
    return null
  }

  const { data } = supabase.storage.from('menu-images').getPublicUrl(fileName)
  return data.publicUrl
}

export async function uploadRestaurantLogo(file: File, restaurantId: string): Promise<string | null> {
  const ext = file.name.split('.').pop()
  const fileName = `${restaurantId}/logo_${Date.now()}.${ext}`

  const { error } = await supabase.storage.from('restaurant-logos').upload(fileName, file, { upsert: true })
  if (error) {
    console.error('Erreur upload logo restaurant:', error)
    return null
  }

  const { data } = supabase.storage.from('restaurant-logos').getPublicUrl(fileName)
  return data.publicUrl
}

// ==========================================
// REVIEWS (AVIS CLIENTS VÉRIFIÉS)
// ==========================================

export async function fetchRestaurantReviews(restaurantId: string): Promise<RestaurantReview[]> {
  try {
    const { data, error } = await supabase
      .from('restaurant_reviews')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false })
    if (error || !data) return []
    return data as RestaurantReview[]
  } catch (err) {
    console.error('Erreur chargement avis:', err)
    return []
  }
}

export async function createRestaurantReview(
  review: Omit<RestaurantReview, 'id' | 'created_at'>
): Promise<{ data: RestaurantReview | null; error: Error | null }> {
  try {
    const { data, error } = await supabase
      .from('restaurant_reviews')
      .insert(review)
      .select()
      .single()
    return { data, error: error ? new Error(error.message) : null }
  } catch (err: unknown) {
    return { data: null, error: err instanceof Error ? err : new Error(String(err)) }
  }
}

export async function fetchRestaurantRatingSummary(restaurantId: string): Promise<{ average: number; count: number }> {
  const reviews = await fetchRestaurantReviews(restaurantId)
  if (reviews.length === 0) {
    return { average: 5.0, count: 0 }
  }
  const sum = reviews.reduce((acc, r) => acc + r.rating, 0)
  const average = Number((sum / reviews.length).toFixed(1))
  return { average, count: reviews.length }
}


