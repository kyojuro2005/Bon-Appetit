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
} from '@/types'

export async function signIn(email: string, password: string) {
  return supabase.auth.signInWithPassword({ email, password })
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
      subscription_status: 'active',
      is_active: true,
    })
    .select()
    .single()

  if (restError) return { data: null, error: restError }
  return { data: { user: data.user, restaurant }, error: null }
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
  updates: Partial<Pick<Restaurant, 'name' | 'theme' | 'app_lock_password' | 'owner_name' | 'owner_phone' | 'owner_email'>>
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

  await logActivity(payload.restaurantId, 'order_created', `Nouvelle commande de ${total} FCFA`)
  await createNotification(
    payload.restaurantId,
    'Nouvelle commande',
    `Commande reçue pour ${formatArrivalTime(payload.arrivalTime)}`
  )

  return { data: order, error: null }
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


