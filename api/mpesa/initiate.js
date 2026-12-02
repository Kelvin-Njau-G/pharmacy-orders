// api/mpesa/initiate.js
// Uses dynamic import() for @supabase/supabase-js — works in both
// CommonJS and ES module projects.

async function getSupabase() {
  const { createClient } = await import('@supabase/supabase-js')
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('Supabase env vars not configured')
  return createClient(url, key, { auth: { persistSession: false } })
}

function darajaBase() {
  return process.env.MPESA_ENV === 'sandbox'
    ? 'https://sandbox.safaricom.co.ke'
    : 'https://api.safaricom.co.ke'
}

async function getToken() {
  const creds = Buffer.from(
    `${process.env.MPESA_CONSUMER_KEY}:${process.env.MPESA_CONSUMER_SECRET}`
  ).toString('base64')
  const r = await fetch(
    `${darajaBase()}/oauth/v1/generate?grant_type=client_credentials`,
    { headers: { Authorization: `Basic ${creds}` } }
  )
  if (!r.ok) throw new Error(`Daraja token request failed: ${r.status}`)
  const j = await r.json()
  if (!j.access_token) throw new Error('No access_token in Daraja response')
  return j.access_token
}

function mkTimestamp() {
  return new Date().toISOString().replace(/[^0-9]/g, '').slice(0, 14)
}

function formatPhone(raw) {
  return String(raw).trim().replace(/^\+/, '').replace(/^0/, '254')
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end()

  const { phone, amount, branch_id, user_id, account_number } = req.body ?? {}
  if (!phone || !amount || !branch_id) {
    return res.status(400).json({ error: 'phone, amount and branch_id are required' })
  }

  const shortcode = process.env.MPESA_SHORTCODE_DEFAULT
  const passkey   = process.env.MPESA_PASSKEY
  if (!shortcode || !passkey) {
    return res.status(500).json({ error: 'M-Pesa env vars missing — check Vercel settings' })
  }

  const ts  = mkTimestamp()
  const pwd = Buffer.from(`${shortcode}${passkey}${ts}`).toString('base64')
  const host     = req.headers.host
  const protocol = host?.startsWith('localhost') ? 'http' : 'https'
  const secret   = encodeURIComponent(process.env.MPESA_CALLBACK_SECRET || '')
  const cbUrl    = `${protocol}://${host}/api/mpesa/callback?secret=${secret}`

  try {
    const token  = await getToken()
    const stkRes = await fetch(`${darajaBase()}/mpesa/stkpush/v1/processrequest`, {
      method:  'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        BusinessShortCode: shortcode,
        Password:          pwd,
        Timestamp:         ts,
        TransactionType:   'CustomerPayBillOnline',
        Amount:            Math.max(1, Math.round(Number(amount))),
        PartyA:            formatPhone(phone),
        PartyB:            shortcode,
        PhoneNumber:       formatPhone(phone),
        CallBackURL:       cbUrl,
        AccountReference:  account_number || 'AfyaNzima',
        TransactionDesc:   'AfyaNzima Payment',
      }),
    })

    const stk = await stkRes.json()
    if (stk.ResponseCode !== '0') {
      console.error('[mpesa/initiate] Daraja error:', JSON.stringify(stk))
      return res.status(400).json({
        error: stk.errorMessage || stk.ResponseDescription || 'STK Push request failed',
      })
    }

    const supabase = await getSupabase()
    const { data: attempt, error: dbErr } = await supabase
      .from('mpesa_attempts')
      .insert({
        branch_id,
        user_id:             user_id ?? null,
        phone:               formatPhone(phone),
        amount:              Math.round(Number(amount)),
        checkout_request_id: stk.CheckoutRequestID,
        status:              'pending',
      })
      .select('id')
      .single()

    if (dbErr) throw dbErr

    return res.status(200).json({
      attempt_id:          attempt.id,
      checkout_request_id: stk.CheckoutRequestID,
    })
  } catch (err) {
    console.error('[mpesa/initiate]', err?.message || err)
    return res.status(500).json({ error: 'Failed to initiate payment. Please try again.' })
  }
}
