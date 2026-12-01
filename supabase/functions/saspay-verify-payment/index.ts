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

const PLAN_DURATIONS: Record<string, number> = {
  monthly: 30,
  quarterly: 90,
  yearly: 365,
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

    if (!saspayApiKey || !supabaseUrl || !supabaseServiceKey) {
      return new Response(
        JSON.stringify({ error: 'Configuration serveur manquante.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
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
        JSON.stringify({ error: 'Session invalide.' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const { idempotencyKey, paymentId, sessionId } = (await req.json()) as {
      idempotencyKey?: string
      paymentId?: string
      sessionId?: string
    }

    let query = supabaseAdmin.from('subscription_payments').select('*')
    if (idempotencyKey) query = query.eq('idempotency_key', idempotencyKey)
    else if (paymentId) query = query.eq('saspay_payment_id', paymentId)
    else if (sessionId) query = query.eq('saspay_session_id', sessionId)
    else {
      return new Response(
        JSON.stringify({ error: 'Identifiant de paiement requis.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const { data: tx, error: txError } = await query.single()
    if (txError || !tx) {
      return new Response(
        JSON.stringify({ error: 'Transaction introuvable.' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Vérification stricte d'appartenance (seul le propriétaire du restaurant ou le Master peut vérifier)
    const { data: ownerCheck } = await supabaseAdmin
      .from('restaurants')
      .select('id, owner_id')
      .eq('id', tx.restaurant_id)
      .single()

    const isMaster =
      user.app_metadata?.role === 'master' ||
      (user.email || '').toLowerCase() === 'emmanuelkyojuro@gmail.com'

    if (!ownerCheck || (ownerCheck.owner_id !== user.id && !isMaster)) {
      return new Response(
        JSON.stringify({ error: 'Accès refusé à cette transaction.' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    if (tx.status === 'SUCCESS' && tx.fulfilled_at) {
      const { data: restaurant } = await supabaseAdmin
        .from('restaurants')
        .select('*')
        .eq('id', tx.restaurant_id)
        .single()
      return new Response(
        JSON.stringify({ status: 'SUCCESS', alreadyFulfilled: true, restaurant }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    let verifyUrl = ''
    if (tx.saspay_payment_id) {
      verifyUrl = `${SASPAY_BASE_URL}/payments/${tx.saspay_payment_id}/verify/`
    } else if (tx.saspay_session_id) {
      verifyUrl = `${SASPAY_BASE_URL}/checkout-sessions/${tx.saspay_session_id}/status/`
    } else {
      return new Response(
        JSON.stringify({ error: 'Référence SasPay manquante.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const verifyResp = await fetch(verifyUrl, {
      headers: { Authorization: `Bearer ${saspayApiKey}` },
    })

    if (verifyResp.status === 429) {
      return new Response(
        JSON.stringify({ status: 'PENDING', rateLimited: true }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const verifyJson = await verifyResp.json()
    if (!verifyResp.ok) {
      return new Response(
        JSON.stringify({
          error: verifyJson?.error?.message || 'Vérification impossible.',
        }),
        { status: verifyResp.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const data = verifyJson?.data || verifyJson
    const rawStatus = String(data.status || 'PENDING').toUpperCase()
    const normalizedStatus =
      rawStatus === 'SUCCESS' || rawStatus === 'COMPLETED'
        ? 'SUCCESS'
        : rawStatus === 'FAILED'
        ? 'FAILED'
        : 'PENDING'

    if (normalizedStatus === 'SUCCESS') {
      // Vérification stricte du montant et de la devise retournés par SasPay
      const verifiedAmount = data.amount ?? data.charged
      if (verifiedAmount != null && Number(verifiedAmount) < Number(tx.amount)) {
        return new Response(
          JSON.stringify({ error: 'Montant encaissé inférieur au tarif requis.' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }
      if (data.currency && String(data.currency).toUpperCase() !== 'XOF') {
        return new Response(
          JSON.stringify({ error: 'Devise transaction invalide.' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }

      const now = new Date()
      const { data: updatedTx } = await supabaseAdmin
        .from('subscription_payments')
        .update({
          status: 'SUCCESS',
          charged: data.charged ? String(data.charged) : tx.amount,
          net_amount: data.net_amount ? String(data.net_amount) : null,
          fulfilled_at: now.toISOString(),
          updated_at: now.toISOString(),
        })
        .eq('id', tx.id)
        .is('fulfilled_at', null)
        .select()
        .maybeSingle()

      if (updatedTx) {
        const durationDays = PLAN_DURATIONS[tx.plan] || 30
        const endsAt = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000)
        const graceEndsAt = new Date(endsAt.getTime() + 2 * 24 * 60 * 60 * 1000)

        await supabaseAdmin
          .from('restaurants')
          .update({
            subscription_status: 'active',
            subscription_plan: tx.plan,
            subscription_ends_at: endsAt.toISOString(),
            grace_period_ends_at: graceEndsAt.toISOString(),
            is_active: true,
            suspension_reason: null,
          })
          .eq('id', tx.restaurant_id)

        await supabaseAdmin.from('activity_logs').insert({
          restaurant_id: tx.restaurant_id,
          action_type: 'subscription_renewed',
          description: `Abonnement ${tx.plan.toUpperCase()} activé via SasPay (${tx.amount} XOF)`,
          metadata: {
            saspay_payment_id: tx.saspay_payment_id || tx.saspay_session_id,
            net_amount: data.net_amount || null,
            charged: data.charged || null,
          },
        })
      }

      const { data: restaurant } = await supabaseAdmin
        .from('restaurants')
        .select('*')
        .eq('id', tx.restaurant_id)
        .single()

      return new Response(
        JSON.stringify({
          status: 'SUCCESS',
          charged: data.charged || tx.amount,
          net_amount: data.net_amount || null,
          currency: data.currency || 'XOF',
          restaurant,
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    if (normalizedStatus === 'FAILED') {
      await supabaseAdmin
        .from('subscription_payments')
        .update({ status: 'FAILED', updated_at: new Date().toISOString() })
        .eq('id', tx.id)
    }

    return new Response(
      JSON.stringify({ status: normalizedStatus }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch {
    return new Response(
      JSON.stringify({ error: 'Erreur interne serveur.' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
