import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

function getCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') || ''
  const appUrl = (Deno.env.get('APP_URL') || '').replace(/\/$/, '')
  const allowedOrigins = [
    'https://bon-appetit-n8e1.onrender.com',
    ...(appUrl ? [appUrl] : []),
  ]
  const isLocalDev = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
  const allowOrigin =
    allowedOrigins.includes(origin) || isLocalDev
      ? origin
      : 'https://bon-appetit-n8e1.onrender.com'

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
}

const SASPAY_BASE_URL = 'https://api.saspay.me/api/v1'

function normalizeTogoPhone(raw?: string | null): string | null {
  if (!raw) return null
  const compact = raw.replace(/\s+/g, '').trim()
  if (!compact) return null
  if (/^\d{8}$/.test(compact)) return `+228${compact}`
  if (/^228\d{8}$/.test(compact)) return `+${compact}`
  return compact
}

function extractRecipient(restaurant: any, preferredMethod: string) {
  let tmoney: string | null = null
  let flooz: string | null = null

  if (restaurant.payment_operator_primary === 'mixx' && restaurant.payment_phone_primary) {
    tmoney = normalizeTogoPhone(restaurant.payment_phone_primary)
  } else if (restaurant.payment_operator_primary === 'flooz' && restaurant.payment_phone_primary) {
    flooz = normalizeTogoPhone(restaurant.payment_phone_primary)
  }

  if (restaurant.payment_operator_secondary === 'mixx' && restaurant.payment_phone_secondary) {
    tmoney = tmoney || normalizeTogoPhone(restaurant.payment_phone_secondary)
  } else if (restaurant.payment_operator_secondary === 'flooz' && restaurant.payment_phone_secondary) {
    flooz = flooz || normalizeTogoPhone(restaurant.payment_phone_secondary)
  }

  if (restaurant.payment_phone_secondary?.includes('|') || restaurant.payment_phone_secondary?.includes(':')) {
    for (const part of restaurant.payment_phone_secondary.split('|')) {
      const p = part.trim()
      if (/^mixx\s*:/i.test(p)) tmoney = tmoney || normalizeTogoPhone(p.replace(/^mixx\s*:\s*/i, ''))
      if (/^flooz\s*:/i.test(p)) flooz = flooz || normalizeTogoPhone(p.replace(/^flooz\s*:\s*/i, ''))
    }
  }

  if (preferredMethod === 'flooz' && flooz) return { phone: flooz, method: 'moov_tg' }
  if (tmoney) return { phone: tmoney, method: 'togocel' }
  if (flooz) return { phone: flooz, method: 'moov_tg' }
  return { phone: normalizeTogoPhone(restaurant.owner_phone), method: 'togocel' }
}

Deno.serve(async (req) => {
  const corsHeaders = getCorsHeaders(req)

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const saspayApiKey = Deno.env.get('SASPAY_API_KEY')
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    const appUrl = (
      Deno.env.get('APP_URL') ||
      (req.headers.get('origin') || 'https://bon-appetit-n8e1.onrender.com')
    ).replace(/\/$/, '')

    if (!saspayApiKey || !supabaseUrl || !supabaseServiceKey) {
      return new Response(
        JSON.stringify({ error: 'Configuration SasPay manquante côté serveur.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const body = await req.json()
    const {
      restaurantId,
      slug,
      clientSessionId,
      customerName,
      customerPhone,
      arrivalTime,
      notes,
      paymentMethod,
      items,
    } = body as {
      restaurantId: string
      slug?: string
      clientSessionId: string
      customerName?: string
      customerPhone?: string
      arrivalTime: string
      notes?: string
      paymentMethod: 'tmoney' | 'flooz' | 'card'
      items: { menuItemId: string; quantity: number }[]
    }

    if (
      !restaurantId ||
      !clientSessionId ||
      typeof clientSessionId !== 'string' ||
      clientSessionId.trim().length < 16 ||
      !Array.isArray(items) ||
      items.length === 0 ||
      items.length > 50
    ) {
      return new Response(
        JSON.stringify({ error: 'Panier, session client ou restaurant invalide.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const cleanSessionId = clientSessionId.trim()
    const safeArrival = new Date(arrivalTime)
    if (isNaN(safeArrival.getTime())) {
      return new Response(
        JSON.stringify({ error: 'Heure d’arrivée invalide.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey)

    // Anti-abus basique par session : max 10 sessions de paiement créées en 2 minutes
    const twoMinutesAgo = new Date(Date.now() - 2 * 60 * 1000).toISOString()
    const { count: recentCount } = await supabaseAdmin
      .from('order_payments')
      .select('id', { count: 'exact', head: true })
      .eq('restaurant_id', restaurantId)
      .gte('created_at', twoMinutesAgo)
      .contains('order_payload', { clientSessionId: cleanSessionId })

    if ((recentCount || 0) >= 10) {
      return new Response(
        JSON.stringify({ error: 'Trop de tentatives récentes. Veuillez patienter un instant.' }),
        { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const { data: restaurant, error: restError } = await supabaseAdmin
      .from('restaurants')
      .select('*')
      .eq('id', restaurantId)
      .single()

    if (restError || !restaurant) {
      return new Response(
        JSON.stringify({ error: 'Restaurant introuvable.' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const graceEnd = restaurant.grace_period_ends_at ? new Date(restaurant.grace_period_ends_at) : null
    if (!restaurant.is_active || (graceEnd && graceEnd <= new Date())) {
      return new Response(
        JSON.stringify({ error: 'Ce restaurant est actuellement indisponible.' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Calcul strict et validation disponibilité des articles côté serveur
    const itemIds = items.map((i) => i.menuItemId)
    const { data: dbItems } = await supabaseAdmin
      .from('menu_items')
      .select('id, price, promo_price, is_promo, is_available')
      .eq('restaurant_id', restaurantId)
      .in('id', itemIds)

    if (!dbItems || dbItems.length === 0) {
      return new Response(
        JSON.stringify({ error: 'Articles du menu introuvables.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    let totalAmount = 0
    const normalizedItems: { menuItemId: string; quantity: number; unitPrice: number }[] = []

    for (const cartItem of items) {
      const qty = Number(cartItem.quantity)
      if (!Number.isInteger(qty) || qty < 1 || qty > 50) {
        return new Response(
          JSON.stringify({ error: 'Quantité d’article invalide.' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }

      const dbItem = dbItems.find((m) => m.id === cartItem.menuItemId)
      if (!dbItem || !dbItem.is_available) {
        return new Response(
          JSON.stringify({ error: 'Un ou plusieurs plats du panier sont indisponibles.' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }

      const unitPrice =
        dbItem.is_promo && dbItem.promo_price != null && Number(dbItem.promo_price) > 0 && Number(dbItem.promo_price) < Number(dbItem.price)
          ? Math.round(Number(dbItem.promo_price))
          : Math.round(Number(dbItem.price))

      totalAmount += unitPrice * qty
      normalizedItems.push({ menuItemId: dbItem.id, quantity: qty, unitPrice })
    }

    if (totalAmount <= 0) {
      return new Response(
        JSON.stringify({ error: 'Montant invalide.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const amountStr = totalAmount.toFixed(2)
    const idempotencyKey = crypto.randomUUID()
    const payoutIdempotencyKey = crypto.randomUUID()
    const recipient = extractRecipient(restaurant, paymentMethod)
    const safeSlug = slug || restaurant.slug
    const returnUrl = appUrl && safeSlug ? `${appUrl}/client/${safeSlug}/cart?saspay_order_ref=${idempotencyKey}` : undefined

    const saspayResponse = await fetch(`${SASPAY_BASE_URL}/checkout-sessions/`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${saspayApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amountStr,
        currency: 'XOF',
        country: 'TG',
        description: `Commande ${restaurant.name}`,
        customer_email: restaurant.owner_email || 'client@bonappetit.tg',
        customer_name: (customerName || 'Client').trim().slice(0, 120),
        customer_phone: customerPhone?.trim().slice(0, 30) || undefined,
        return_url: returnUrl,
        metadata: {
          type: 'client_order',
          restaurant_id: restaurantId,
          idempotency_key: idempotencyKey,
        },
      }),
    })

    const saspayJson = await saspayResponse.json()
    if (!saspayResponse.ok) {
      return new Response(
        JSON.stringify({
          error: saspayJson?.error?.message || saspayJson?.detail || 'Erreur SasPay.',
        }),
        { status: saspayResponse.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const payloadData = saspayJson?.data || saspayJson
    const saspaySessionId = payloadData.id || null
    const saspayPaymentId = payloadData.payment_id || null
    const checkoutUrl = payloadData.checkout_url || null

    const { error: insertError } = await supabaseAdmin.from('order_payments').insert({
      restaurant_id: restaurantId,
      slug: safeSlug,
      saspay_payment_id: saspayPaymentId,
      saspay_session_id: saspaySessionId,
      idempotency_key: idempotencyKey,
      payout_idempotency_key: payoutIdempotencyKey,
      recipient_phone: recipient.phone,
      recipient_method: recipient.method,
      amount: amountStr,
      currency: 'XOF',
      status: 'PENDING',
      checkout_url: checkoutUrl,
      order_payload: {
        restaurantId,
        clientSessionId: cleanSessionId,
        customerName: customerName ? customerName.trim().slice(0, 120) : undefined,
        arrivalTime: safeArrival.toISOString(),
        notes: notes ? notes.trim().slice(0, 500) : undefined,
        paymentMethod,
        totalAmount,
        items: normalizedItems,
      },
    })

    if (insertError) {
      return new Response(
        JSON.stringify({ error: 'Impossible d’enregistrer la session de paiement.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    return new Response(
      JSON.stringify({
        idempotencyKey,
        paymentId: saspayPaymentId,
        sessionId: saspaySessionId,
        checkoutUrl,
        status: payloadData.status || 'PENDING',
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch {
    return new Response(
      JSON.stringify({ error: 'Erreur serveur.' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
