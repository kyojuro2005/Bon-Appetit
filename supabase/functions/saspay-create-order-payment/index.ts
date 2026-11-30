import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const SASPAY_BASE_URL = 'https://api.saspay.me/api/v1'

function extractRecipient(restaurant: any, preferredMethod: string) {
  let tmoney: string | null = null
  let flooz: string | null = null

  if (restaurant.payment_operator_primary === 'mixx' && restaurant.payment_phone_primary) {
    tmoney = restaurant.payment_phone_primary.trim()
  } else if (restaurant.payment_operator_primary === 'flooz' && restaurant.payment_phone_primary) {
    flooz = restaurant.payment_phone_primary.trim()
  }

  if (restaurant.payment_operator_secondary === 'mixx' && restaurant.payment_phone_secondary) {
    tmoney = tmoney || restaurant.payment_phone_secondary.trim()
  } else if (restaurant.payment_operator_secondary === 'flooz' && restaurant.payment_phone_secondary) {
    flooz = flooz || restaurant.payment_phone_secondary.trim()
  }

  if (restaurant.payment_phone_secondary?.includes('|') || restaurant.payment_phone_secondary?.includes(':')) {
    for (const part of restaurant.payment_phone_secondary.split('|')) {
      const p = part.trim()
      if (/^mixx\s*:/i.test(p)) tmoney = tmoney || p.replace(/^mixx\s*:\s*/i, '').trim()
      if (/^flooz\s*:/i.test(p)) flooz = flooz || p.replace(/^flooz\s*:\s*/i, '').trim()
    }
  }

  if (preferredMethod === 'flooz' && flooz) return { phone: flooz, method: 'flooz_tg' }
  if (tmoney) return { phone: tmoney, method: 'tmoney_tg' }
  if (flooz) return { phone: flooz, method: 'flooz_tg' }
  return { phone: restaurant.owner_phone || null, method: 'tmoney_tg' }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const saspayApiKey = Deno.env.get('SASPAY_API_KEY')
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    const appUrl = (Deno.env.get('APP_URL') || req.headers.get('origin') || '').replace(/\/$/, '')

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

    if (!restaurantId || !items || items.length === 0) {
      return new Response(
        JSON.stringify({ error: 'Panier vide ou restaurant invalide.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey)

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

    // Calcul exact du montant côté serveur depuis menu_items
    const itemIds = items.map((i) => i.menuItemId)
    const { data: dbItems } = await supabaseAdmin
      .from('menu_items')
      .select('id, price, promo_price, is_promo')
      .eq('restaurant_id', restaurantId)
      .in('id', itemIds)

    if (!dbItems || dbItems.length === 0) {
      return new Response(
        JSON.stringify({ error: 'Articles du menu introuvables.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    let totalAmount = 0
    const normalizedItems = items.map((cartItem) => {
      const dbItem = dbItems.find((m) => m.id === cartItem.menuItemId)
      const unitPrice =
        dbItem?.is_promo && dbItem?.promo_price != null
          ? Number(dbItem.promo_price)
          : Number(dbItem?.price || 0)
      const qty = Math.max(1, Number(cartItem.quantity || 1))
      totalAmount += unitPrice * qty
      return { menuItemId: cartItem.menuItemId, quantity: qty, unitPrice }
    })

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
    const returnUrl = appUrl && slug ? `${appUrl}/client/${slug}/cart?saspay_order_ref=${idempotencyKey}` : undefined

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
        customer_name: (customerName || 'Client').trim(),
        customer_phone: customerPhone || undefined,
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

    await supabaseAdmin.from('order_payments').insert({
      restaurant_id: restaurantId,
      slug: slug || restaurant.slug,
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
        clientSessionId,
        customerName,
        arrivalTime,
        notes,
        paymentMethod,
        totalAmount,
        items: normalizedItems,
      },
    })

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
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err?.message || 'Erreur serveur.' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
