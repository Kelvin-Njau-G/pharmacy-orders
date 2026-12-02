// api/mpesa/callback.js

async function getSupabase() {
  const { createClient } = await import('@supabase/supabase-js')
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('Supabase env vars not configured')
  return createClient(url, key, { auth: { persistSession: false } })
}

function item(items, name) {
  return items?.find(i => i.Name === name)?.Value ?? null
}

function parseDarajaDate(val) {
  const s = String(val ?? '')
  if (s.length !== 14) return new Date().toISOString()
  const iso = `${s.slice(0,4)}-${s.slice(4,6)}-${s.slice(6,8)}` +
              `T${s.slice(8,10)}:${s.slice(10,12)}:${s.slice(12,14)}+03:00`
  const d = new Date(iso)
  return isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString()
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(200).end()

  const expected = process.env.MPESA_CALLBACK_SECRET
  if (!expected || req.query.secret !== expected) {
    console.warn('[mpesa/callback] rejected: invalid secret')
    return res.status(200).end()
  }

  try {
    const cb = req.body?.Body?.stkCallback
    if (!cb) { console.warn('[mpesa/callback] missing stkCallback'); return res.status(200).end() }

    const checkoutId = cb.CheckoutRequestID
    const resultCode = Number(cb.ResultCode)
    const resultDesc = cb.ResultDesc ?? ''
    const success    = resultCode === 0
    const items      = cb.CallbackMetadata?.Item ?? []

    const receipt = success ? String(item(items, 'MpesaReceiptNumber') || '').trim() : null
    const amount  = success ? Number(item(items, 'Amount') || 0) : null
    const phone   = success ? String(item(items, 'PhoneNumber') || '') : null
    const paidAt  = success ? parseDarajaDate(item(items, 'TransactionDate')) : null

    const supabase = await getSupabase()
    const { data: attempt } = await supabase
      .from('mpesa_attempts')
      .select('id, branch_id, status')
      .eq('checkout_request_id', checkoutId)
      .single()

    if (!attempt) { console.warn('[mpesa/callback] attempt not found:', checkoutId); return res.status(200).end() }
    if (attempt.status !== 'pending') return res.status(200).end()

    await supabase.from('mpesa_attempts').update({
      status:      success ? 'success' : 'failed',
      result_code: String(resultCode),
      result_desc: resultDesc,
      updated_at:  new Date().toISOString(),
    }).eq('id', attempt.id)

    if (success && receipt) {
      await supabase.from('mpesa_transactions').upsert({
        branch_id: attempt.branch_id, receipt_number: receipt,
        amount, phone: phone || null, customer_name: null, account_number: null,
        source: 'stk', paid_at: paidAt,
      }, { onConflict: 'receipt_number', ignoreDuplicates: true })
      console.log(`[mpesa/callback] success ref=${receipt}`)
    } else {
      console.log(`[mpesa/callback] failed code=${resultCode} "${resultDesc}"`)
    }
  } catch (err) {
    console.error('[mpesa/callback]', err?.message || err)
  }
  return res.status(200).end()
}
