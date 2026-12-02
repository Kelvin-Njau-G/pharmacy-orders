import { useState, useEffect } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'
import MpesaIssuesModal from '../components/MpesaIssuesModal'

const DARAJA_SHORTCODE = '4319829'
const PHONE_RE = /^(\+?254|0)(7|1)\d{8}$/

function displayPhone(raw) {
  const clean = String(raw).trim().replace(/^\+?254/, '0')
  return clean.length === 10
    ? `${clean.slice(0, 4)} ${clean.slice(4, 7)} ${clean.slice(7)}`
    : clean
}

function fmtKES(n) {
  return `KES ${Number(n).toLocaleString('en-KE')}`
}

function fmtTime(ts) {
  return new Date(ts).toLocaleString('en-KE', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  })
}

// ── Copy button ───────────────────────────────────────────────────────────────
function CopyButton({ text, className = '' }) {
  const [copied, setCopied] = useState(false)
  async function copy() {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000) }
    catch {}
  }
  return (
    <button onClick={copy} title="Copy reference"
      className={`transition-colors flex-shrink-0 ${className}`}>
      {copied
        ? <svg className="w-4 h-4 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
          </svg>
        : <svg className="w-4 h-4 text-gray-400 hover:text-brand" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
          </svg>
      }
    </button>
  )
}

// ── STK Push form ─────────────────────────────────────────────────────────────
function StkForm({ facility, userId, initialPhone, initialAmount, onPending }) {
  const [phone,     setPhone]     = useState(initialPhone  || '')
  const [amount,    setAmount]    = useState(initialAmount ? String(initialAmount) : '')
  const [phoneErr,  setPhoneErr]  = useState('')
  const [submitErr, setSubmitErr] = useState('')
  const [sending,   setSending]   = useState(false)

  if (!facility?.paybill_number) {
    return (
      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 text-center">
        <svg className="w-8 h-8 text-amber-500 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
            d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
        </svg>
        <p className="text-sm font-bold text-amber-800 mb-1">M-Pesa not configured</p>
        <p className="text-xs text-amber-700 font-medium">
          Ask an admin to set the paybill and account number for this facility
          in Admin console → Facilities.
        </p>
      </div>
    )
  }

  if (facility.paybill_number !== DARAJA_SHORTCODE) {
    return (
      <div className="bg-blue-50 border border-blue-200 rounded-2xl p-6 text-center">
        <svg className="w-8 h-8 text-blue-400 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
            d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <p className="text-sm font-bold text-blue-800 mb-1">STK Push not available</p>
        <p className="text-xs text-blue-700 font-medium">
          This facility uses paybill <strong>{facility.paybill_number}</strong> which is not
          the Safaricom Daraja paybill. Payments are collected directly.
        </p>
      </div>
    )
  }

  async function send() {
    setPhoneErr(''); setSubmitErr('')
    if (!PHONE_RE.test(phone.trim())) {
      setPhoneErr('Enter a valid Kenyan number starting with 07 or 01')
      return
    }
    const amt = Math.round(Number(amount))
    if (!amt || amt < 1) { setSubmitErr('Enter an amount of at least KES 1'); return }
    setSending(true)
    try {
      const r = await fetch('/api/mpesa/initiate', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: phone.trim(), amount: amt,
          branch_id: facility.id, user_id: userId ?? null,
          account_number: facility.paybill_account_number ?? null,
        }),
      })
      let d = {}; try { d = await r.json() } catch {}
      if (!r.ok) { setSubmitErr(d.error || 'Failed to send prompt. Please try again.'); setSending(false); return }
      onPending({ attemptId: d.attempt_id, phone: phone.trim(), amount: amt })
    } catch {
      setSubmitErr('Network error. Please try again.')
      setSending(false)
    }
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-6">
      <h2 className="text-sm font-extrabold text-gray-800 mb-5 uppercase tracking-wide">
        Send M-Pesa prompt
      </h2>
      <div className="space-y-4">
        <div>
          <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wide">
            Customer phone <span className="text-red-400">*</span>
          </label>
          <input type="tel" value={phone}
            onChange={e => { setPhone(e.target.value); setPhoneErr('') }}
            onBlur={() => { if (phone && !PHONE_RE.test(phone.trim())) setPhoneErr('Enter a valid Kenyan number starting with 07 or 01') }}
            placeholder="e.g. 0712 345 678"
            className={`w-full px-3 py-2.5 border rounded-lg text-sm font-medium
              focus:outline-none focus:ring-2 focus:ring-brand
              ${phoneErr ? 'border-red-400 bg-red-50' : 'border-gray-300'}`}
          />
          {phoneErr && <p className="text-xs text-red-500 font-medium mt-1">{phoneErr}</p>}
        </div>
        <div>
          <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wide">
            Amount <span className="text-red-400">*</span>
          </label>
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-gray-500 whitespace-nowrap">KES</span>
            <input type="number" min="1" step="1" value={amount}
              onChange={e => { setAmount(e.target.value); setSubmitErr('') }}
              placeholder="0"
              className="flex-1 px-3 py-2.5 border border-gray-300 rounded-lg text-sm font-medium
                focus:outline-none focus:ring-2 focus:ring-brand"
            />
          </div>
        </div>
        {submitErr && (
          <p className="text-xs font-medium text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
            {submitErr}
          </p>
        )}
        <button onClick={send} disabled={sending}
          className="w-full bg-brand hover:bg-brand-dark text-white text-sm font-bold
            py-3 rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
          {sending ? 'Sending…' : 'Send M-Pesa Prompt'}
        </button>
        {facility.paybill_account_number && (
          <p className="text-[10px] text-gray-400 text-center leading-snug">
            Paybill <strong>{facility.paybill_number}</strong> · Account{' '}
            <strong>{facility.paybill_account_number}</strong>
          </p>
        )}
      </div>
    </div>
  )
}

// ── Pending ───────────────────────────────────────────────────────────────────
function PendingCard({ phone, amount, onCancel }) {
  const [seconds, setSeconds] = useState(60)
  useEffect(() => {
    if (seconds <= 0) return
    const t = setTimeout(() => setSeconds(s => s - 1), 1000)
    return () => clearTimeout(t)
  }, [seconds])

  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center">
      <div className="w-14 h-14 rounded-full border-4 border-brand border-t-transparent
        animate-spin mx-auto mb-5" />
      <p className="text-base font-extrabold text-gray-900 mb-3">Waiting for payment…</p>
      <div className="bg-gray-50 rounded-xl px-4 py-3 mb-5 text-left">
        <p className="text-xs text-gray-500 font-medium">
          Phone: <span className="text-gray-900 font-bold">{displayPhone(phone)}</span>
        </p>
        <p className="text-xs text-gray-500 font-medium mt-0.5">
          Amount: <span className="text-gray-900 font-bold">{fmtKES(amount)}</span>
        </p>
      </div>
      <p className="text-xs text-gray-400 mb-6">
        Ask the customer to check their phone and enter their M-Pesa PIN.
      </p>
      <div className="flex items-center justify-between">
        <button onClick={onCancel}
          className="text-xs text-gray-400 hover:text-gray-700 font-semibold
            border border-gray-200 px-4 py-2 rounded-lg hover:border-gray-300 transition-colors">
          Cancel
        </button>
        <span className={`text-xs font-bold tabular-nums ${seconds <= 15 ? 'text-red-500' : 'text-gray-400'}`}>
          Expires in {seconds}s
        </span>
      </div>
    </div>
  )
}

// ── Success ───────────────────────────────────────────────────────────────────
function SuccessCard({ phone, amount, receiptNumber, onReset }) {
  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center">
      <div className="w-14 h-14 rounded-full bg-green-50 flex items-center justify-center mx-auto mb-4">
        <svg className="w-7 h-7 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
        </svg>
      </div>
      <p className="text-base font-extrabold text-gray-900 mb-3">Payment received!</p>
      <div className="bg-green-50 rounded-xl px-4 py-3 mb-3 text-left">
        <p className="text-xs text-green-700 font-medium">
          Phone: <span className="font-bold">{displayPhone(phone)}</span>
        </p>
        <p className="text-xs text-green-700 font-medium mt-0.5">
          Amount: <span className="font-bold">{fmtKES(amount)}</span>
        </p>
      </div>

      {/* Receipt + copy button */}
      {receiptNumber && (
        <div className="bg-gray-50 rounded-xl px-4 py-3 mb-6 flex items-center justify-between">
          <div className="text-left">
            <p className="text-[10px] text-gray-400 font-semibold uppercase tracking-wide">M-Pesa Reference</p>
            <p className="text-sm font-bold font-mono text-gray-900 tracking-widest">{receiptNumber}</p>
          </div>
          <CopyButton text={receiptNumber} className="ml-3 p-1.5 rounded-lg hover:bg-gray-200" />
        </div>
      )}

      <button onClick={onReset}
        className="w-full bg-brand hover:bg-brand-dark text-white text-sm font-bold
          py-3 rounded-xl transition-colors">
        Send another payment
      </button>
    </div>
  )
}

// ── Failed / timeout ──────────────────────────────────────────────────────────
function FailedCard({ phone, amount, message, timedOut, onRetry, onReset }) {
  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center">
      <div className={`w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-4
        ${timedOut ? 'bg-gray-100' : 'bg-red-50'}`}>
        {timedOut
          ? <svg className="w-7 h-7 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          : <svg className="w-7 h-7 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
            </svg>
        }
      </div>
      <p className="text-base font-extrabold text-gray-900 mb-1">
        {timedOut ? 'No response' : 'Payment failed'}
      </p>
      <p className="text-xs text-gray-500 font-medium mb-4">
        {timedOut ? 'The customer did not respond within 60 seconds.' : (message || 'The payment was not completed.')}
      </p>
      <div className="bg-gray-50 rounded-xl px-4 py-3 mb-6 text-left">
        <p className="text-xs text-gray-500 font-medium">
          Phone: <span className="text-gray-900 font-bold">{displayPhone(phone)}</span>
        </p>
        <p className="text-xs text-gray-500 font-medium mt-0.5">
          Amount: <span className="text-gray-900 font-bold">{fmtKES(amount)}</span>
        </p>
      </div>
      <div className="flex gap-3">
        <button onClick={onRetry}
          className="flex-1 bg-brand hover:bg-brand-dark text-white text-sm font-bold
            py-2.5 rounded-xl transition-colors">
          Try again
        </button>
        <button onClick={onReset}
          className="flex-1 border border-gray-200 text-gray-600 hover:border-gray-300
            text-sm font-semibold py-2.5 rounded-xl transition-colors">
          Change details
        </button>
      </div>
    </div>
  )
}

// ── Transaction table ─────────────────────────────────────────────────────────
function TransactionTable({ branchId, refreshKey }) {
  const [txns,     setTxns]     = useState([])
  const [loading,  setLoading]  = useState(true)

  async function load() {
    if (!branchId) return
    setLoading(true)
    const { data } = await supabase
      .from('mpesa_transactions')
      .select('id, receipt_number, amount, source, paid_at')
      .eq('branch_id', branchId)
      .order('paid_at', { ascending: false })
      .limit(25)
    setTxns(data || [])
    setLoading(false)
  }

  useEffect(() => {
  if (!branchId) return

  load() // initial load with spinner

  // Subscribe: fires within ~1 second of any new payment for this branch
  const channel = supabase
    .channel(`mpesa-txns-${branchId}`)
    .on(
      'postgres_changes',
      {
        event:  'INSERT',
        schema: 'public',
        table:  'mpesa_transactions',
        filter: `branch_id=eq.${branchId}`,
      },
      payload => {
        // Prepend the new row instantly — no re-fetch needed
        setTxns(prev => [payload.new, ...prev].slice(0, 25))
      }
    )
    .subscribe()

  return () => { supabase.removeChannel(channel) }
}, [branchId, refreshKey])

  function sourceLabel(src) {
    if (src === 'stk')        return { label: 'STK',       cls: 'bg-brand-light text-brand' }
    if (src === 'iandm')      return { label: 'I&M Bank',  cls: 'bg-purple-50 text-purple-700' }
    return                           { label: 'Paybill',   cls: 'bg-gray-100 text-gray-600' }
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden flex flex-col">
      <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
        <h2 className="text-sm font-extrabold text-gray-800 uppercase tracking-wide">
          Recent transactions
        </h2>
        <button onClick={load} disabled={loading}
          className="text-xs text-brand hover:text-brand-dark font-semibold
            disabled:opacity-40 transition-colors">
          {loading ? 'Loading…' : '↺ Refresh'}
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <div className="animate-spin rounded-full h-7 w-7 border-b-2 border-brand" />
        </div>
      ) : txns.length === 0 ? (
        <div className="text-center py-16">
          <p className="text-sm text-gray-400 font-medium">No transactions yet.</p>
          <p className="text-xs text-gray-300 mt-1">
            Payments received will appear here within seconds.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="px-5 py-3 text-left text-xs font-extrabold text-gray-500 uppercase tracking-wider">Time</th>
                <th className="px-5 py-3 text-left text-xs font-extrabold text-gray-500 uppercase tracking-wider">Reference</th>
                <th className="px-5 py-3 text-right text-xs font-extrabold text-gray-500 uppercase tracking-wider">Amount</th>
                <th className="px-5 py-3 text-left text-xs font-extrabold text-gray-500 uppercase tracking-wider">Via</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {txns.map(tx => {
                const src = sourceLabel(tx.source)
                return (
                  <tr key={tx.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-5 py-3 text-xs text-gray-500 font-medium whitespace-nowrap">
                      {fmtTime(tx.paid_at)}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-gray-800 tracking-wide whitespace-nowrap">
                          {tx.receipt_number}
                        </span>
                        <CopyButton text={tx.receipt_number} />
                      </div>
                    </td>
                    <td className="px-5 py-3 text-right font-bold text-gray-800 whitespace-nowrap">
                      {fmtKES(tx.amount)}
                    </td>
                    <td className="px-5 py-3">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full
                        text-[10px] font-bold ${src.cls}`}>
                        {src.label}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function MpesaPage() {
  const { profile, user } = useAuth()
  const [mpesaIssuesOpen, setMpesaIssuesOpen] = useState(false)

  // Facility data (lifted here so both form + table can use it)
  const [facility, setFacility] = useState(null)
  const [facLoad,  setFacLoad]  = useState(true)

  useEffect(() => {
    if (!profile?.pharmacy_location) return
    supabase
      .from('facilities')
      .select('id, name, paybill_number, paybill_account_number')
      .eq('name', profile.pharmacy_location)
      .single()
      .then(({ data }) => { setFacility(data); setFacLoad(false) })
  }, [profile?.pharmacy_location])

  // STK flow
  const [phase,          setPhase]          = useState('idle')
  const [attemptId,      setAttemptId]      = useState(null)
  const [stkPhone,       setStkPhone]       = useState('')
  const [stkAmount,      setStkAmount]      = useState(null)
  const [errorMsg,       setErrorMsg]       = useState('')
  const [receiptNumber,  setReceiptNumber]  = useState(null)
  const [txRefreshKey,   setTxRefreshKey]   = useState(0)  // increment → table reloads

  // Poll status every 5 s while pending
  useEffect(() => {
    if (phase !== 'pending' || !attemptId) return
    const start = Date.now()
    const interval = setInterval(async () => {
      if (Date.now() - start > 70_000) { setPhase('timeout'); return }
      try {
        const r = await fetch(`/api/mpesa/status?attempt_id=${attemptId}`)
        if (!r.ok) return
        const d = await r.json()
        if (d.status === 'success') {
          setReceiptNumber(d.receipt_number ?? null)
          setPhase('success')
          setTxRefreshKey(k => k + 1)
        } else if (d.status === 'failed') {
          setErrorMsg(d.result_desc || 'The customer did not complete the payment.')
          setPhase('failed')
        }
      } catch {}
    }, 5000)
    return () => clearInterval(interval)
  }, [phase, attemptId])

  function handlePending({ attemptId, phone, amount }) {
    setAttemptId(attemptId); setStkPhone(phone); setStkAmount(amount)
    setPhase('pending')
  }
  function handleRetry() {
    setAttemptId(null); setErrorMsg(''); setPhase('idle')
  }
  function handleReset() {
    setAttemptId(null); setStkPhone(''); setStkAmount(null)
    setErrorMsg(''); setReceiptNumber(null); setPhase('idle')
  }

  return (
    <div className="max-w-6xl mx-auto px-6 py-8">

      {/* Page header */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-xl font-extrabold text-gray-900">M-Pesa</h1>
          <p className="text-sm text-gray-400 mt-0.5 font-medium">{profile?.pharmacy_location}</p>
        </div>
        <button onClick={() => setMpesaIssuesOpen(true)}
          className="inline-flex items-center gap-1.5 bg-white hover:bg-gray-50 text-gray-600
            text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors border border-gray-200
            hover:border-gray-300">
          <svg className="w-3.5 h-3.5 text-green-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
          </svg>
          M-Pesa Issue
        </button>
      </div>

      {/* Two-column layout: STK form | Transaction table */}
      <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-6 items-start">

        {/* Left: STK Push section */}
        <div>
          {facLoad ? (
            <div className="bg-white rounded-2xl border border-gray-200 flex justify-center py-16">
              <div className="animate-spin rounded-full h-7 w-7 border-b-2 border-brand" />
            </div>
          ) : phase === 'idle' ? (
            <StkForm
              facility={facility}
              userId={user?.id}
              initialPhone={stkPhone}
              initialAmount={stkAmount}
              onPending={handlePending}
            />
          ) : phase === 'pending' ? (
            <PendingCard phone={stkPhone} amount={stkAmount} onCancel={handleReset} />
          ) : phase === 'success' ? (
            <SuccessCard
              phone={stkPhone}
              amount={stkAmount}
              receiptNumber={receiptNumber}
              onReset={handleReset}
            />
          ) : (
            <FailedCard
              phone={stkPhone}
              amount={stkAmount}
              message={errorMsg}
              timedOut={phase === 'timeout'}
              onRetry={handleRetry}
              onReset={handleReset}
            />
          )}
        </div>

        {/* Right: Transaction table */}
        <TransactionTable branchId={facility?.id} refreshKey={txRefreshKey} />
      </div>

      {/* M-Pesa Issue modal */}
      {mpesaIssuesOpen && profile && (
        <MpesaIssuesModal
          profile={profile}
          userEmail={user?.email}
          onClose={() => setMpesaIssuesOpen(false)}
        />
      )}
    </div>
  )
}
