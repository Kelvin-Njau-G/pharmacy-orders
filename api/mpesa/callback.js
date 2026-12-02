// api/mpesa/callback.js
// POST /api/mpesa/callback?secret=<MPESA_CALLBACK_SECRET>
// Safaricom calls this when an STK Push completes or fails.
// Always responds 200 — Daraja retries on any other status.

'use strict'

const { createClient } = require('@supabase/supabase-js')

function getSupabase() {
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('Supabase env vars not configured')
  return createClient(url, key, { auth: { persistSession: false } })
}

function item(items, name) {
  return items?.find(i => i.Name === name)?.Value ?? null
}

function parseDarajaDate(val) {
  // "20241015142033" (EAT) → ISO 8601 UTC
  const s = String(val ?? '')
  if (s.length !== 14) return new Date().toISOString()
  const iso = `${s.slice(0,4)}-${s.slice(4,6)}-${s.slice(6,8)}` +
              `T${s.slice(8,10)}:${s.slice(10,12)}:${s.slice(12,14)}+03:00`
  const d = new Date(iso)
  return isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString()
}

module.exports = async function handler(req, res) {
  // Always reply 200 so Daraja doesn't retry
  if (req.method !== 'POST') return res.status(200).end()

  // Validate secret
  const expected = process.env.MPESA_CALLBACK_SECRET
  if (!expected || req.query.secret !== expected) {
    console.warn('[mpesa/callback] rejected: invalid secret')
    return res.status(200).end()
  }

  try {
    const cb = req.body?.Body?.stkCallback
    if (!cb) {
      console.warn('[mpesa/callback] missing stkCallback in body')
      return res.status(200).end()
    }

    const checkoutId = cb.CheckoutRequestID
    const resultCode = Number(cb.ResultCode)
    const resultDesc = cb.ResultDesc ?? ''
    const success    = resultCode === 0
    const items      = cb.CallbackMetadata?.Item ?? []

    const receipt = success ? String(item(items, 'MpesaReceiptNumber') || '').trim() : null
    const amount  = success ? Number(item(items, 'Amount') || 0) : null
    const phone   = success ? String(item(items, 'PhoneNumber') || '') : null
    const paidAt  = success ? parseDarajaDate(item(items, 'TransactionDate')) : null

    const supabase = getSupabase()

    // Find the attempt
    const { data: attempt } = await supabase
      .from('mpesa_attempts')
      .select('id, branch_id, status')
      .eq('checkout_request_id', checkoutId)
      .single()

    if (!attempt) {
      console.warn('[mpesa/callback] attempt not found for checkout_id:', checkoutId)
      return res.status(200).end()
    }

    // Skip if already resolved (Daraja can fire twice)
    if (attempt.status !== 'pending') {
      return res.status(200).end()
    }

    // Update attempt
    await supabase
      .from('mpesa_attempts')
      .update({
        status:      success ? 'success' : 'failed',
        result_code: String(resultCode),
        result_desc: resultDesc,
        updated_at:  new Date().toISOString(),
      })
      .eq('id', attempt.id)

    // Write confirmed transaction
    if (success && receipt) {
      const { error: txErr } = await supabase
        .from('mpesa_transactions')
        .upsert({
          branch_id:      attempt.branch_id,
          receipt_number: receipt,
          amount,
          phone:          phone || null,
          customer_name:  null,
          account_number: null,
          source:         'stk',
          paid_at:        paidAt,
        }, { onConflict: 'receipt_number', ignoreDuplicates: true })

      if (txErr) console.error('[mpesa/callback] tx insert error:', txErr.message)
      else console.log(`[mpesa/callback] success: ref=${receipt} branch=${attempt.branch_id}`)
    } else {
      console.log(`[mpesa/callback] failed: code=${resultCode} desc="${resultDesc}"`)
    }
  } catch (err) {
    console.error('[mpesa/callback] unexpected error:', err?.message || err)
  }

  return res.status(200).end()
}
