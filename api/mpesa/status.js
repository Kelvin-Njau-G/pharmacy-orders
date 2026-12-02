// api/mpesa/status.js
// GET /api/mpesa/status?attempt_id=<uuid>
// Returns the current status of one STK Push attempt.
// Polled by the UI every 5 s while pending.

'use strict'

const { createClient } = require('@supabase/supabase-js')

function getSupabase() {
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('Supabase env vars not configured')
  return createClient(url, key, { auth: { persistSession: false } })
}

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end()

  const { attempt_id } = req.query
  if (!attempt_id) return res.status(400).json({ error: 'attempt_id required' })

  try {
    const supabase = getSupabase()
    const { data, error } = await supabase
      .from('mpesa_attempts')
      .select('id, status, result_code, result_desc, phone, amount, created_at')
      .eq('id', attempt_id)
      .single()

    if (error || !data) return res.status(404).json({ error: 'Attempt not found' })

    // No-cache headers so the browser always gets a fresh read
    res.setHeader('Cache-Control', 'no-store')
    return res.status(200).json(data)
  } catch (err) {
    console.error('[mpesa/status]', err?.message || err)
    return res.status(500).json({ error: 'Internal error' })
  }
}
