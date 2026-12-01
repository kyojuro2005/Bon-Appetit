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
const MIN_PAYOUT_XOF = 2500

async function fetchWithOptionalProxy(url: string, init: RequestInit): Promise<Response> {
  const fixieUrl = Deno.env.get('FIXIE_URL')
  if (!fixieUrl) {
    return fetch(url, init)
  }

  const parsed = new URL(fixieUrl)
  const client = (Deno as any).createHttpClient({
    proxy: {
      url: `${parsed.protocol}//${parsed.hostname}:${parsed.port || '80'}`,
      basicAuth:
        parsed.username || parsed.password
          ? {
              username: decodeURIComponent(parsed.username),
              password: decodeURIComponent(parsed.password),
            }
          : undefined,
    },
  })
  return await fetch(url, { ...init, client } as any)
}

function normalizeTogoPhone(raw?: string | null): string | null {
  if (!raw) return null
  const compact = raw.replace(/\s+/g, '').trim()
  if (!compact) return null
  if (/^\d{8}$/.test(compact)) return `+228${compact}`
  if (/^228\d{8}$/.test(compact)) return `+${compact}`
  return compact
}

function normalizeSasPayMethod(method?: string | null): 'togocel' | 'moov_tg' {
  const m = String(method || '').toLowerCase()
  if (m === 'flooz_tg' || m === 'flooz' || m === 'moov_tg') return 'moov_tg'
  return 'togocel'
}

async function executePayoutBatch(
  supabaseAdmin: any,
  saspayApiKey: string,
  restaurantId: string,
  recipientPhone: string,
  recipientMethod: 'togocel' | 'moov_tg',
  queuedIds: string[]
): Promise<{ ok: boolean; amount: number; error?: string }> {
  const batchId = crypto.randomUUID()
  const { data: lockedRows } = await supabaseAdmin
    .from('order_payments')
    .update({
      payout_batch_id: batchId,
      payout_status: 'PROCESSING',
      updated_at: new Date().toISOString(),
    })
    .in('id', queuedIds)
    .is('payout_batch_id', null)
    .select('id, amount, net_amount')

  if (!lockedRows || lockedRows.length === 0) {
    return { ok: false, amount: 0, error: 'Lot déjà verrouillé.' }
  }

  const lockedTotal = lockedRows.reduce(
    (sum: number, item: any) => sum + Number(item.net_amount || item.amount || 0),
    0
  )
  const payoutAmountStr = lockedTotal.toFixed(2)

  try {
    const payoutResp = await fetchWithOptionalProxy(`${SASPAY_BASE_URL}/payouts/initialize/`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${saspayApiKey}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': batchId,
      },
      body: JSON.stringify({
        amount: payoutAmountStr,
        currency: 'XOF',
        country: 'TG',
        method: recipientMethod,
        description: `Reversement cumulé (${lockedRows.length} commande(s)) - Restaurant ${restaurantId}`,
        recipient: {
          msisdn: recipientPhone,
        },
        customer: {
          email: 'merchant@bonappetit.tg',
          first_name: 'Restaurant',
          last_name: 'Partenaire',
          phone: recipientPhone,
        },
        metadata: {
          payout_batch_id: batchId,
          restaurant_id: restaurantId,
          orders_count: lockedRows.length,
        },
      }),
    })

    const payoutJson = await payoutResp.json()
    if (payoutResp.ok) {
      const pData = payoutJson?.data || payoutJson
      await supabaseAdmin
        .from('order_payments')
        .update({
          payout_id: pData.id || null,
          payout_status: 'SUCCESS',
          payout_error: null,
          recipient_phone: recipientPhone,
          recipient_method: recipientMethod,
          updated_at: new Date().toISOString(),
        })
        .eq('payout_batch_id', batchId)
      return { ok: true, amount: lockedTotal }
    }

    const errMsg =
      payoutJson?.error?.message ||
      payoutJson?.message ||
      payoutJson?.error?.code ||
      `HTTP ${payoutResp.status}`

    await supabaseAdmin
      .from('order_payments')
      .update({
        payout_batch_id: null,
        payout_status: 'FAILED',
        payout_error: errMsg,
        recipient_phone: recipientPhone,
        recipient_method: recipientMethod,
        updated_at: new Date().toISOString(),
      })
      .eq('payout_batch_id', batchId)

    return { ok: false, amount: lockedTotal, error: errMsg }
  } catch (err: any) {
    const netMsg = err?.message || 'Timeout réseau : vérification requise avant relance.'
    await supabaseAdmin
      .from('order_payments')
      .update({
        payout_status: 'PROCESSING',
        payout_error: netMsg,
        updated_at: new Date().toISOString(),
      })
      .eq('payout_batch_id', batchId)
    return { ok: false, amount: lockedTotal, error: netMsg }
  }
}

async function triggerCumulativeRestaurantPayout(
  supabaseAdmin: any,
  tx: any,
  saspayApiKey: string
) {
  const recipientPhone = normalizeTogoPhone(tx.recipient_phone)
  if (!recipientPhone) {
    await supabaseAdmin
      .from('order_payments')
      .update({
        payout_status: 'SKIPPED',
        payout_error: 'Aucun numéro Mobile Money configuré pour ce restaurant.',
      })
      .eq('id', tx.id)
    return
  }

  const recipientMethod = normalizeSasPayMethod(tx.recipient_method)
  const acceptedMethodValues =
    recipientMethod === 'moov_tg' ? ['moov_tg', 'flooz_tg'] : ['togocel', 'tmoney_tg']

  // 1. Passer la transaction courante en QUEUED (en attente de cumul/reversement)
  await supabaseAdmin
    .from('order_payments')
    .update({
      payout_status: 'QUEUED',
      payout_error: null,
      recipient_phone: recipientPhone,
      recipient_method: recipientMethod,
      updated_at: new Date().toISOString(),
    })
    .eq('id', tx.id)
    .in('payout_status', ['PENDING', 'FAILED'])

  // 2. Récupérer les transactions SUCCESS en file partageant STRICTEMENT ce restaurant ET ce destinataire exact
  const { data: queuedList } = await supabaseAdmin
    .from('order_payments')
    .select('id, amount, net_amount')
    .eq('restaurant_id', tx.restaurant_id)
    .eq('recipient_phone', recipientPhone)
    .in('recipient_method', acceptedMethodValues)
    .eq('status', 'SUCCESS')
    .in('payout_status', ['QUEUED', 'FAILED'])
    .is('payout_batch_id', null)

  if (!queuedList || queuedList.length === 0) return

  const totalPending = queuedList.reduce(
    (sum: number, item: any) => sum + Number(item.net_amount || item.amount || 0),
    0
  )

  if (totalPending < MIN_PAYOUT_XOF) return

  await executePayoutBatch(
    supabaseAdmin,
    saspayApiKey,
    tx.restaurant_id,
    recipientPhone,
    recipientMethod,
    queuedList.map((q: any) => q.id)
  )
}

async function retryAllPendingPayouts(supabaseAdmin: any, saspayApiKey: string) {
  const { data: pendingRows } = await supabaseAdmin
    .from('order_payments')
    .select('id, restaurant_id, amount, net_amount, recipient_phone, recipient_method')
    .eq('status', 'SUCCESS')
    .in('payout_status', ['PENDING', 'QUEUED', 'FAILED'])
    .is('payout_batch_id', null)

  if (!pendingRows || pendingRows.length === 0) {
    return { processedBatches: 0, successCount: 0, failedCount: 0, skippedBelowThresholdCount: 0 }
  }

  const groups = new Map<
    string,
    {
      restaurantId: string
      phone: string
      method: 'togocel' | 'moov_tg'
      ids: string[]
      total: number
    }
  >()

  for (const row of pendingRows) {
    const phone = normalizeTogoPhone(row.recipient_phone)
    if (!phone) continue
    const method = normalizeSasPayMethod(row.recipient_method)
    const key = `${row.restaurant_id}|${phone}|${method}`
    const existing = groups.get(key) || {
      restaurantId: row.restaurant_id,
      phone,
      method,
      ids: [],
      total: 0,
    }
    existing.ids.push(row.id)
    existing.total += Number(row.net_amount || row.amount || 0)
    groups.set(key, existing)
  }

  let processedBatches = 0
  let successCount = 0
  let failedCount = 0
  let skippedBelowThresholdCount = 0
  let lastError: string | undefined

  for (const group of groups.values()) {
    if (group.total < MIN_PAYOUT_XOF) {
      skippedBelowThresholdCount += 1
      await supabaseAdmin
        .from('order_payments')
        .update({
          payout_status: 'QUEUED',
          payout_error: null,
          recipient_phone: group.phone,
          recipient_method: group.method,
        })
        .in('id', group.ids)
      continue
    }

    processedBatches += 1
    const res = await executePayoutBatch(
      supabaseAdmin,
      saspayApiKey,
      group.restaurantId,
      group.phone,
      group.method,
      group.ids
    )
    if (res.ok) successCount += 1
    else {
      failedCount += 1
      if (res.error) lastError = res.error
    }
  }

  return {
    processedBatches,
    successCount,
    failedCount,
    skippedBelowThresholdCount,
    lastError,
  }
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

    const body = (await req.json()) as {
      action?: string
      idempotencyKey?: string
      paymentId?: string
      sessionId?: string
    }
    const { action, idempotencyKey, paymentId, sessionId } = body

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey)

    // Action réservée au Super Admin Master : relancer les payouts en attente/échoués
    if (action === 'retry_pending_payouts') {
      const authHeader = req.headers.get('Authorization')
      if (!authHeader) {
        return new Response(
          JSON.stringify({ error: 'Authentification Master requise.' }),
          { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }
      const token = authHeader.replace('Bearer ', '')
      const {
        data: { user },
        error: authError,
      } = await supabaseAdmin.auth.getUser(token)

      const isMaster =
        !authError &&
        user &&
        (user.app_metadata?.role === 'master' ||
          (user.email || '').toLowerCase() === 'emmanuelkyojuro@gmail.com')

      if (!isMaster) {
        return new Response(
          JSON.stringify({ error: 'Accès réservé au Super Admin Master.' }),
          { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }

      const summary = await retryAllPendingPayouts(supabaseAdmin, saspayApiKey)
      return new Response(JSON.stringify(summary), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    let query = supabaseAdmin.from('order_payments').select('*')
    if (idempotencyKey && typeof idempotencyKey === 'string') {
      query = query.eq('idempotency_key', idempotencyKey)
    } else if (paymentId && typeof paymentId === 'string') {
      query = query.eq('saspay_payment_id', paymentId)
    } else if (sessionId && typeof sessionId === 'string') {
      query = query.eq('saspay_session_id', sessionId)
    } else {
      return new Response(
        JSON.stringify({ error: 'Identifiant requis.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const { data: tx, error: txError } = await query.single()
    if (txError || !tx) {
      return new Response(
        JSON.stringify({ error: 'Paiement introuvable.' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    if (tx.status === 'SUCCESS' && tx.fulfilled_at && tx.order_id) {
      return new Response(
        JSON.stringify({ status: 'SUCCESS', orderId: tx.order_id, alreadyFulfilled: true }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const verifyUrl = tx.saspay_payment_id
      ? `${SASPAY_BASE_URL}/payments/${tx.saspay_payment_id}/verify/`
      : `${SASPAY_BASE_URL}/checkout-sessions/${tx.saspay_session_id}/status/`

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
        JSON.stringify({ error: verifyJson?.error?.message || 'Vérification impossible.' }),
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
      // Vérification stricte montant et devise
      const verifiedAmount = data.amount ?? data.charged
      if (verifiedAmount != null && Number(verifiedAmount) < Number(tx.amount)) {
        return new Response(
          JSON.stringify({ error: 'Montant encaissé inférieur au montant de la commande.' }),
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
        .from('order_payments')
        .update({
          status: 'SUCCESS',
          charged: data.charged ? String(data.charged) : tx.amount,
          net_amount: data.net_amount ? String(data.net_amount) : tx.amount,
          fulfilled_at: now.toISOString(),
          updated_at: now.toISOString(),
        })
        .eq('id', tx.id)
        .is('fulfilled_at', null)
        .select()
        .maybeSingle()

      let createdOrderId = tx.order_id

      if (updatedTx) {
        const op = updatedTx.order_payload
        const { data: newOrder } = await supabaseAdmin
          .from('orders')
          .insert({
            restaurant_id: op.restaurantId,
            client_session_id: op.clientSessionId,
            customer_name: op.customerName || null,
            total_amount: op.totalAmount,
            arrival_time: op.arrivalTime,
            notes: op.notes || null,
            payment_method: op.paymentMethod || 'tmoney',
            payment_status: 'paid',
            payment_reference: tx.saspay_payment_id || tx.saspay_session_id || tx.idempotency_key,
          })
          .select()
          .single()

        if (newOrder) {
          createdOrderId = newOrder.id
          await supabaseAdmin
            .from('order_payments')
            .update({ order_id: newOrder.id })
            .eq('id', tx.id)

          const orderItems = (op.items || []).map((item: any) => ({
            order_id: newOrder.id,
            menu_item_id: item.menuItemId,
            quantity: item.quantity,
            unit_price: item.unitPrice,
          }))
          if (orderItems.length > 0) {
            await supabaseAdmin.from('order_items').insert(orderItems)
          }

          await supabaseAdmin.from('activity_logs').insert({
            restaurant_id: op.restaurantId,
            action_type: 'order_created',
            description: `Commande prépayée SasPay de ${op.totalAmount} FCFA`,
            metadata: { order_id: newOrder.id },
          })

          await supabaseAdmin.from('notifications').insert({
            restaurant_id: op.restaurantId,
            title: 'Nouvelle commande payée',
            message: `Précommande de ${op.totalAmount} FCFA réglée en ligne.`,
          })
        }

        // Décaissement cumulé automatique par restaurant + destinataire (>= 2 500 XOF)
        await triggerCumulativeRestaurantPayout(supabaseAdmin, updatedTx, saspayApiKey)
      }

      return new Response(
        JSON.stringify({
          status: 'SUCCESS',
          orderId: createdOrderId,
          reference: tx.saspay_payment_id || tx.saspay_session_id || tx.idempotency_key,
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    if (normalizedStatus === 'FAILED') {
      await supabaseAdmin
        .from('order_payments')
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
