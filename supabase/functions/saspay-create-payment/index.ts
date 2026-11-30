import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const SASPAY_BASE_URL = 'https://api.saspay.me/api/v1'

const PLAN_PRICES: Record<string, { amount: string; durationDays: number; label: string }> = {
  monthly: { amount: '15000.00', durationDays: 30, label: 'Formule Mensuelle' },
  quarterly: { amount: '40000.00', durationDays: 90, label: 'Formule Trimestrielle' },
  yearly: { amount: '100000.00', durationDays: 365, label: 'Formule Annuelle' },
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

    if (!saspayApiKey) {
      return new Response(
        JSON.stringify({
          error: 'Configuration SasPay manquante côté serveur (SASPAY_API_KEY).',
        }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const authHeader = req.headers.get('Authorization')
    if (!authHeader || !supabaseUrl || !supabaseServiceKey) {
      return new Response(
        JSON.stringify({ error: 'Authentification requise.' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey)
    const token = authHeader.replace('Bearer ', '')
    const {
      data: { user },
      error: authError,
    } = await supabaseAdmin.auth.getUser(token)

    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: 'Session utilisateur invalide.' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const body = await req.json()
    const { restaurantId, plan, flow = 'checkout', phone, network } = body as {
      restaurantId: string
      plan: 'monthly' | 'quarterly' | 'yearly'
      flow?: 'checkout' | 'softpay'
      phone?: string
      network?: string
    }

    const planConfig = PLAN_PRICES[plan]
    if (!planConfig) {
      return new Response(
        JSON.stringify({ error: 'Formule d’abonnement invalide.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Vérifier que le restaurant appartient à l'utilisateur
    const { data: restaurant, error: restError } = await supabaseAdmin
      .from('restaurants')
      .select('id, owner_id, name, owner_name, owner_email, owner_phone')
      .eq('id', restaurantId)
      .single()

    if (restError || !restaurant || restaurant.owner_id !== user.id) {
      return new Response(
        JSON.stringify({ error: 'Établissement introuvable ou accès refusé.' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const idempotencyKey = crypto.randomUUID()
    const customerEmail = restaurant.owner_email || user.email || 'client@bonappetit.tg'
    const fullName = (restaurant.owner_name || restaurant.name || 'Restaurateur').trim()
    const nameParts = fullName.split(/\s+/)
    const firstName = nameParts[0] || 'Restaurateur'
    const lastName = nameParts.slice(1).join(' ') || 'BonAppetit'

    let saspayResponse: Response
    let createdFlow: 'checkout' | 'softpay' = flow === 'softpay' && network && phone ? 'softpay' : 'checkout'

    if (createdFlow === 'softpay') {
      saspayResponse = await fetch(`${SASPAY_BASE_URL}/payments/softpay/`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${saspayApiKey}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify({
          amount: planConfig.amount,
          currency: 'XOF',
          country: 'TG',
          network,
          description: `Abonnement Bon Appétit - ${planConfig.label}`,
          customer: {
            email: customerEmail,
            first_name: firstName,
            last_name: lastName,
            phone,
          },
          metadata: {
            restaurant_id: restaurant.id,
            plan,
            idempotency_key: idempotencyKey,
          },
        }),
      })
    } else {
      const returnUrl = appUrl ? `${appUrl}/admin/pricing?saspay_ref=${idempotencyKey}` : undefined
      saspayResponse = await fetch(`${SASPAY_BASE_URL}/checkout-sessions/`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${saspayApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: planConfig.amount,
          currency: 'XOF',
          country: 'TG',
          description: `Abonnement Bon Appétit - ${planConfig.label}`,
          customer_email: customerEmail,
          customer_name: fullName,
          customer_phone: phone || restaurant.owner_phone || undefined,
          return_url: returnUrl,
          metadata: {
            restaurant_id: restaurant.id,
            plan,
            idempotency_key: idempotencyKey,
          },
        }),
      })
    }

    const saspayJson = await saspayResponse.json()

    if (!saspayResponse.ok) {
      const status = saspayResponse.status
      const errMsg =
        saspayJson?.error?.message ||
        saspayJson?.detail ||
        'Erreur lors de la création du paiement SasPay.'
      return new Response(
        JSON.stringify({
          error: errMsg,
          code: saspayJson?.error?.code || status,
        }),
        { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const payloadData = saspayJson?.data || saspayJson
    const saspayPaymentId = createdFlow === 'softpay' ? payloadData.id : payloadData.payment_id || null
    const saspaySessionId = createdFlow === 'checkout' ? payloadData.id : null
    const checkoutUrl = payloadData.checkout_url || null

    await supabaseAdmin.from('subscription_payments').insert({
      restaurant_id: restaurant.id,
      plan,
      saspay_payment_id: saspayPaymentId,
      saspay_session_id: saspaySessionId,
      idempotency_key: idempotencyKey,
      flow: createdFlow,
      amount: planConfig.amount,
      currency: 'XOF',
      network: network || null,
      status: 'PENDING',
      checkout_url: checkoutUrl,
      metadata: {
        restaurant_id: restaurant.id,
        plan,
      },
    })

    return new Response(
      JSON.stringify({
        idempotencyKey,
        paymentId: saspayPaymentId,
        sessionId: saspaySessionId,
        checkoutUrl,
        flow: createdFlow,
        status: payloadData.status || 'PENDING',
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err?.message || 'Erreur interne serveur.' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
