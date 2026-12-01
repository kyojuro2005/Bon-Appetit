import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const PLAN_DURATIONS: Record<string, number> = {
  monthly: 30,
  quarterly: 90,
  yearly: 365,
}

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

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  }
  return diff === 0
}

async function verifySasPaySignature(
  rawBody: string,
  signature: string,
  timestamp: string,
  secret: string
): Promise<boolean> {
  const ts = Number(timestamp)
  if (!Number.isFinite(ts)) return false
  const nowSec = Math.floor(Date.now() / 1000)
  if (Math.abs(nowSec - ts) > 300) return false

  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )
  const signedPayload = encoder.encode(`${timestamp}.${rawBody}`)
  const sigBuffer = await crypto.subtle.sign('HMAC', key, signedPayload)
  const expectedHex = Array.from(new Uint8Array(sigBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')

  return constantTimeEqual(expectedHex.toLowerCase(), signature.trim().toLowerCase())
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 })
  }

  try {
    const secret = Deno.env.get('SASPAY_WEBHOOK_SECRET')
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

    if (!secret || !supabaseUrl || !supabaseServiceKey) {
      return new Response('Server misconfigured', { status: 500 })
    }

    const rawBody = await req.text()
    const signature = req.headers.get('X-Webhook-Signature') || ''
    const timestamp = req.headers.get('X-Webhook-Timestamp') || ''
    const eventHeader = req.headers.get('X-Webhook-Event') || ''

    const isValid = await verifySasPaySignature(rawBody, signature, timestamp, secret)
    if (!isValid) {
      return new Response('Invalid webhook signature', { status: 401 })
    }

    const payload = JSON.parse(rawBody)
    const eventName = payload?.event || eventHeader
    const data = payload?.data || {}

    if (eventName === 'webhook.test') {
      return new Response(JSON.stringify({ received: true, test: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey)
    const saspayApiKey = Deno.env.get('SASPAY_API_KEY')
    const paymentId = data.id || data.payment_id
    const idempotencyKey = data?.metadata?.idempotency_key
    const txType = data?.metadata?.type

    if (txType === 'client_order' && eventName === 'transaction.success' && (paymentId || idempotencyKey)) {
      let orderQuery = supabaseAdmin.from('order_payments').select('*')
      if (idempotencyKey) orderQuery = orderQuery.eq('idempotency_key', idempotencyKey)
      else orderQuery = orderQuery.eq('saspay_payment_id', paymentId)

      const { data: orderTx } = await orderQuery.maybeSingle()
      if (orderTx && !orderTx.fulfilled_at) {
        const verifiedAmount = data.amount ?? data.charged
        if (verifiedAmount != null && Number(verifiedAmount) < Number(orderTx.amount)) {
          return new Response(JSON.stringify({ error: 'Amount mismatch' }), {
            status: 400,
            headers: { 'Content-Type': 'application/json' },
          })
        }
        if (data.currency && String(data.currency).toUpperCase() !== 'XOF') {
          return new Response(JSON.stringify({ error: 'Currency mismatch' }), {
            status: 400,
            headers: { 'Content-Type': 'application/json' },
          })
        }

        const now = new Date()
        const { data: updatedOrderTx } = await supabaseAdmin
          .from('order_payments')
          .update({
            status: 'SUCCESS',
            saspay_payment_id: paymentId || orderTx.saspay_payment_id,
            charged: data.charged ? String(data.charged) : orderTx.amount,
            net_amount: data.net_amount ? String(data.net_amount) : orderTx.amount,
            fulfilled_at: now.toISOString(),
            updated_at: now.toISOString(),
          })
          .eq('id', orderTx.id)
          .is('fulfilled_at', null)
          .select()
          .maybeSingle()

        if (updatedOrderTx) {
          const op = updatedOrderTx.order_payload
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
              payment_reference: paymentId || orderTx.idempotency_key,
            })
            .select()
            .single()

          if (newOrder) {
            await supabaseAdmin.from('order_payments').update({ order_id: newOrder.id }).eq('id', orderTx.id)
            const orderItems = (op.items || []).map((item: any) => ({
              order_id: newOrder.id,
              menu_item_id: item.menuItemId,
              quantity: item.quantity,
              unit_price: item.unitPrice,
            }))
            if (orderItems.length > 0) await supabaseAdmin.from('order_items').insert(orderItems)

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

          if (saspayApiKey && updatedOrderTx.recipient_phone) {
            const recipientPhone = updatedOrderTx.recipient_phone
            const rawMethod = String(updatedOrderTx.recipient_method || '').toLowerCase()
            const recipientMethod =
              rawMethod === 'flooz_tg' || rawMethod === 'flooz' || rawMethod === 'moov_tg'
                ? 'moov_tg'
                : 'togocel'
            const acceptedMethodValues =
              recipientMethod === 'moov_tg' ? ['moov_tg', 'flooz_tg'] : ['togocel', 'tmoney_tg']

            await supabaseAdmin
              .from('order_payments')
              .update({ payout_status: 'QUEUED', payout_error: null, recipient_method: recipientMethod })
              .eq('id', updatedOrderTx.id)
              .in('payout_status', ['PENDING', 'FAILED'])

            const { data: queuedList } = await supabaseAdmin
              .from('order_payments')
              .select('id, amount, net_amount')
              .eq('restaurant_id', updatedOrderTx.restaurant_id)
              .eq('recipient_phone', recipientPhone)
              .in('recipient_method', acceptedMethodValues)
              .eq('status', 'SUCCESS')
              .in('payout_status', ['QUEUED', 'FAILED'])
              .is('payout_batch_id', null)

            const totalPending = (queuedList || []).reduce(
              (sum: number, item: any) => sum + Number(item.net_amount || item.amount || 0),
              0
            )

            if (queuedList && totalPending >= MIN_PAYOUT_XOF) {
              const batchId = crypto.randomUUID()
              const { data: lockedRows } = await supabaseAdmin
                .from('order_payments')
                .update({
                  payout_batch_id: batchId,
                  payout_status: 'PROCESSING',
                  updated_at: new Date().toISOString(),
                })
                .in('id', queuedList.map((q: any) => q.id))
                .is('payout_batch_id', null)
                .select('id, amount, net_amount')

              if (lockedRows && lockedRows.length > 0) {
                const lockedTotal = lockedRows.reduce(
                  (sum: number, item: any) => sum + Number(item.net_amount || item.amount || 0),
                  0
                )
                try {
                  const pResp = await fetchWithOptionalProxy('https://api.saspay.me/api/v1/payouts/initialize/', {
                    method: 'POST',
                    headers: {
                      Authorization: `Bearer ${saspayApiKey}`,
                      'Content-Type': 'application/json',
                      'Idempotency-Key': batchId,
                    },
                    body: JSON.stringify({
                      amount: lockedTotal.toFixed(2),
                      currency: 'XOF',
                      country: 'TG',
                      method: recipientMethod,
                      description: `Reversement cumulé (${lockedRows.length} commande(s)) - ${updatedOrderTx.restaurant_id}`,
                      recipient: { msisdn: recipientPhone },
                      customer: {
                        email: 'merchant@bonappetit.tg',
                        first_name: 'Restaurant',
                        last_name: 'Partenaire',
                        phone: recipientPhone,
                      },
                      metadata: { payout_batch_id: batchId, restaurant_id: updatedOrderTx.restaurant_id },
                    }),
                  })
                  const pJson = await pResp.json()
                  await supabaseAdmin
                    .from('order_payments')
                    .update({
                      payout_id: pResp.ok ? pJson?.data?.id || null : null,
                      payout_batch_id: pResp.ok ? batchId : null,
                      payout_status: pResp.ok ? 'SUCCESS' : 'FAILED',
                      payout_error: pResp.ok ? null : pJson?.error?.message || `HTTP ${pResp.status}`,
                    })
                    .eq('payout_batch_id', batchId)
                } catch (err: any) {
                  await supabaseAdmin
                    .from('order_payments')
                    .update({
                      payout_status: 'PROCESSING',
                      payout_error: err?.message || 'Timeout réseau : vérification requise avant relance.',
                    })
                    .eq('payout_batch_id', batchId)
                }
              }
            }
          }
        }
      }
      return new Response(JSON.stringify({ received: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    if (
      txType === 'client_order' &&
      (eventName === 'transaction.failed' || eventName === 'transaction.cancelled') &&
      (paymentId || idempotencyKey)
    ) {
      const targetStatus = eventName === 'transaction.failed' ? 'FAILED' : 'CANCELLED'
      let orderFailQuery = supabaseAdmin
        .from('order_payments')
        .update({ status: targetStatus, updated_at: new Date().toISOString() })
        .is('fulfilled_at', null)

      if (idempotencyKey) orderFailQuery = orderFailQuery.eq('idempotency_key', idempotencyKey)
      else orderFailQuery = orderFailQuery.eq('saspay_payment_id', paymentId)
      await orderFailQuery

      return new Response(JSON.stringify({ received: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    if (eventName === 'transaction.success' && (paymentId || idempotencyKey)) {
      let query = supabaseAdmin.from('subscription_payments').select('*')
      if (idempotencyKey) query = query.eq('idempotency_key', idempotencyKey)
      else query = query.eq('saspay_payment_id', paymentId)

      const { data: tx } = await query.maybeSingle()

      if (tx && !tx.fulfilled_at) {
        const verifiedAmount = data.amount ?? data.charged
        if (verifiedAmount != null && Number(verifiedAmount) < Number(tx.amount)) {
          return new Response(JSON.stringify({ error: 'Amount mismatch' }), {
            status: 400,
            headers: { 'Content-Type': 'application/json' },
          })
        }
        if (data.currency && String(data.currency).toUpperCase() !== 'XOF') {
          return new Response(JSON.stringify({ error: 'Currency mismatch' }), {
            status: 400,
            headers: { 'Content-Type': 'application/json' },
          })
        }

        const now = new Date()
        const { data: updatedTx } = await supabaseAdmin
          .from('subscription_payments')
          .update({
            status: 'SUCCESS',
            saspay_payment_id: paymentId || tx.saspay_payment_id,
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
            description: `Abonnement ${tx.plan.toUpperCase()} activé via webhook SasPay (${tx.amount} XOF)`,
            metadata: { saspay_payment_id: paymentId || tx.saspay_payment_id },
          })
        }
      }
    } else if (
      (eventName === 'transaction.failed' || eventName === 'transaction.cancelled') &&
      (paymentId || idempotencyKey)
    ) {
      const targetStatus = eventName === 'transaction.failed' ? 'FAILED' : 'CANCELLED'
      let query = supabaseAdmin
        .from('subscription_payments')
        .update({ status: targetStatus, updated_at: new Date().toISOString() })
        .is('fulfilled_at', null)

      if (idempotencyKey) query = query.eq('idempotency_key', idempotencyKey)
      else query = query.eq('saspay_payment_id', paymentId)
      await query
    }

    return new Response(JSON.stringify({ received: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  } catch {
    return new Response('Webhook error', { status: 400 })
  }
})
