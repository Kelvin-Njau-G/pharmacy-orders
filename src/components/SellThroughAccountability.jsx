// SellThroughAccountability.jsx
// Self-contained sell-through accountability section for the staff dashboard.
// All data is filtered to `facilityName` (the staff member's currently selected facility).

import { useState, useEffect, useMemo } from 'react'
import { supabase } from '../lib/supabase'
import { fetchSellThrough, computeMetrics } from '../lib/sellThrough'

const kes = new Intl.NumberFormat('en-KE', {
  style: 'currency', currency: 'KES', minimumFractionDigits: 0, maximumFractionDigits: 0,
})
function fmt(n) { return kes.format(Number(n) || 0) }
function fmtDate(str) {
  if (!str) return '—'
  return new Date(str).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' })
}

const PERIODS = [
  { id: 30,  label: '30d' },
  { id: 90,  label: '90d' },
  { id: 180, label: '6mo' },
  { id: 0,   label: 'All' },
]

function Spinner() {
  return (
    <div className="flex justify-center py-16">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand" />
    </div>
  )
}

function Empty({ title, body }) {
  return (
    <div className="border border-dashed border-gray-300 rounded-lg py-14 px-6 text-center">
      <p className="text-sm font-bold text-gray-700">{title}</p>
      {body && <p className="text-sm text-gray-500 mt-1 max-w-md mx-auto">{body}</p>}
    </div>
  )
}

// ── Sell-through % cell ───────────────────────────────────────────────────────
function StPct({ v }) {
  if (v == null) return <td className="px-4 py-3 text-center text-gray-400 tabular-nums">—</td>
  const color = v >= 90 ? 'text-green-600' : v >= 60 ? 'text-amber-600' : 'text-red-500'
  return <td className={`px-4 py-3 text-center font-bold tabular-nums ${color}`}>{v}%</td>
}

// ── By Staff table ────────────────────────────────────────────────────────────
// Facility column omitted — all data is for the same facility.
function StaffTable({ rows }) {
  if (!rows.length) return <Empty title="No processed orders in this period" body="Adjust the time window above to see data." />
  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 border-b border-gray-200">
          <tr className="text-left text-[10px] uppercase tracking-wide text-gray-500">
            <th className="px-4 py-2.5 font-bold">Staff</th>
            <th className="px-4 py-2.5 font-bold text-right">Orders</th>
            <th className="px-4 py-2.5 font-bold text-right">SKUs ordered</th>
            <th className="px-4 py-2.5 font-bold text-right">Supplied</th>
            <th className="px-4 py-2.5 font-bold text-right">Sold</th>
            <th className="px-4 py-2.5 font-bold text-center">Sell-through</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {rows.map((r, i) => (
            <tr key={i} className="hover:bg-gray-50">
              <td className="px-4 py-3 font-medium text-gray-800">{r.name}</td>
              <td className="px-4 py-3 text-right tabular-nums text-gray-700">{r.orders}</td>
              <td className="px-4 py-3 text-right tabular-nums text-gray-700">{r.skusOrdered}</td>
              <td className="px-4 py-3 text-right tabular-nums text-gray-600">{r.skusSupplied}</td>
              <td className="px-4 py-3 text-right tabular-nums text-gray-600">{r.skusSold}</td>
              <StPct v={r.sellThrough} />
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ── By Reason table ───────────────────────────────────────────────────────────
function ReasonTable({ rows }) {
  if (!rows.length) return <Empty title="No processed orders in this period" body="Adjust the time window above to see data." />
  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 border-b border-gray-200">
          <tr className="text-left text-[10px] uppercase tracking-wide text-gray-500">
            <th className="px-4 py-2.5 font-bold">Reason for ordering</th>
            <th className="px-4 py-2.5 font-bold text-right">SKUs ordered</th>
            <th className="px-4 py-2.5 font-bold text-right">Supplied</th>
            <th className="px-4 py-2.5 font-bold text-right">Sold</th>
            <th className="px-4 py-2.5 font-bold text-center">Sell-through</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {rows.map((r, i) => (
            <tr key={i} className="hover:bg-gray-50">
              <td className="px-4 py-3 font-medium text-gray-800">{r.reason}</td>
              <td className="px-4 py-3 text-right tabular-nums text-gray-700">{r.skusOrdered}</td>
              <td className="px-4 py-3 text-right tabular-nums text-gray-600">{r.skusSupplied}</td>
              <td className="px-4 py-3 text-right tabular-nums text-gray-600">{r.skusSold}</td>
              <StPct v={r.sellThrough} />
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ── Unsold items ──────────────────────────────────────────────────────────────
function downloadUnsoldCsv(rows) {
  const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`
  const headers = ['SKU', 'Product', 'Ordered by', 'Reason', 'Order #', 'Date supplied', 'Qty ordered', 'Unit price (KES)', 'Value (KES)']
  const body = rows.map(r => [
    r.sku, r.name, r.staff, r.reason,
    `#${String(r.orderNo || 0).padStart(4, '0')}`,
    r.restockDate ? new Date(r.restockDate).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' }) : '—',
    r.qty, r.unitPrice, r.value,
  ].map(esc).join(','))
  const csv  = [headers.map(esc).join(','), ...body].join('\n')
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' })
  const url  = URL.createObjectURL(blob)
  const a    = Object.assign(document.createElement('a'), {
    href: url,
    download: `unsold-items-${new Date().toISOString().slice(0, 10)}.csv`,
  })
  document.body.appendChild(a); a.click(); document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

function UnsoldTable({ rows, onDownload }) {
  if (!rows.length) {
    return (
      <div className="border border-dashed border-green-200 rounded-lg py-14 px-6 text-center bg-green-50">
        <p className="text-sm font-bold text-green-700">No unsold items supplied 30+ days ago 🎉</p>
        <p className="text-sm text-green-600 mt-1">All supplied SKUs (restocked at least 30 days ago) have recorded at least one sale.</p>
      </div>
    )
  }
  const totalValue = rows.reduce((s, r) => s + (r.value || 0), 0)
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <p className="text-xs text-gray-500">
          Supplied 30+ days ago with zero sales.{' '}
          <span className="font-bold text-gray-700">{rows.length} SKU{rows.length !== 1 ? 's' : ''}</span>
          {totalValue > 0 && <> · <span className="font-bold text-red-600">{fmt(totalValue)}</span> locked up</>}
        </p>
        <button onClick={onDownload}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border border-gray-300
            bg-white text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-brand transition-colors">
          ↓ Download CSV
        </button>
      </div>
      <div className="overflow-x-auto rounded-lg border border-gray-200">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr className="text-left text-[10px] uppercase tracking-wide text-gray-500">
              <th className="px-4 py-2.5 font-bold">SKU</th>
              <th className="px-4 py-2.5 font-bold">Product</th>
              <th className="px-4 py-2.5 font-bold">Ordered by</th>
              <th className="px-4 py-2.5 font-bold">Reason</th>
              <th className="px-4 py-2.5 font-bold">Order</th>
              <th className="px-4 py-2.5 font-bold">Date supplied</th>
              <th className="px-4 py-2.5 font-bold text-right">Qty</th>
              <th className="px-4 py-2.5 font-bold text-right">Unit price</th>
              <th className="px-4 py-2.5 font-bold text-right">Value</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {rows.map((r, i) => (
              <tr key={i} className="hover:bg-amber-50">
                <td className="px-4 py-2.5 font-mono text-xs text-gray-500">{r.sku}</td>
                <td className="px-4 py-2.5 font-medium text-gray-800">{r.name}</td>
                <td className="px-4 py-2.5 text-gray-700">{r.staff}</td>
                <td className="px-4 py-2.5 text-gray-500">{r.reason}</td>
                <td className="px-4 py-2.5 font-mono text-xs text-gray-500">
                  #{String(r.orderNo || 0).padStart(4, '0')}
                </td>
                <td className="px-4 py-2.5 text-gray-500">{fmtDate(r.restockDate)}</td>
                <td className="px-4 py-2.5 text-right tabular-nums text-gray-700">{r.qty || '—'}</td>
                <td className="px-4 py-2.5 text-right tabular-nums text-gray-600">{r.unitPrice ? fmt(r.unitPrice) : '—'}</td>
                <td className="px-4 py-2.5 text-right tabular-nums font-bold text-gray-800">{r.value ? fmt(r.value) : '—'}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="bg-gray-50 border-t-2 border-gray-200">
            <tr>
              <td colSpan={8} className="px-4 py-2.5 text-xs font-bold text-gray-600 text-right">Total value locked up</td>
              <td className="px-4 py-2.5 text-right tabular-nums font-bold text-red-600">{fmt(totalValue)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </>
  )
}

// ── Main component ────────────────────────────────────────────────────────────
export default function SellThroughAccountability({ facilityName }) {
  const [orders,  setOrders]  = useState([])
  const [skuMaps, setSkuMaps] = useState({})
  const [loading, setLoading] = useState(false)
  const [period,  setPeriod]  = useState(30)      // days; 0 = all time
  const [tab,     setTab]     = useState('staff')

  useEffect(() => {
    if (facilityName) load(period)
  }, [facilityName, period])

  async function load(days) {
    setLoading(true)
    try {
      let q = supabase
        .from('orders')
        .select('id, order_number, pharmacy_location, submitted_at, profiles(full_name)')
        .eq('status', 'Processed')
        .eq('pharmacy_location', facilityName)
        .order('submitted_at', { ascending: false })
        .limit(500)
      if (days > 0) {
        q = q.gte('submitted_at', new Date(Date.now() - days * 86400000).toISOString())
      }

      const { data: ordersData } = await q
      if (!ordersData?.length) { setOrders([]); setSkuMaps({}); setLoading(false); return }

      const { data: items } = await supabase
        .from('order_items')
        .select('order_id, sku, product_name, reason_for_ordering, order_quantity, unit_price')
        .in('order_id', ordersData.map(o => o.id))

      const iMap = {}
      for (const it of (items || [])) {
        if (!iMap[it.order_id]) iMap[it.order_id] = []
        iMap[it.order_id].push(it)
      }
      setOrders(ordersData.map(o => ({ ...o, order_items: iMap[o.id] || [] })))

      // Single facility — one sell-through fetch
      const skuMap = await fetchSellThrough(facilityName)
      setSkuMaps({ [facilityName]: skuMap })
    } finally {
      setLoading(false)
    }
  }

  // ── Computed views ──────────────────────────────────────────────────────────
  const byStaff = useMemo(() => {
    const map = {}
    for (const o of orders) {
      const name = o.profiles?.full_name || 'Unknown'
      if (!map[name]) map[name] = { name, orders: 0, skusOrdered: 0, skusSupplied: 0, skusSold: 0 }
      const m = computeMetrics(o.order_items, skuMaps[facilityName], o.submitted_at)
      map[name].orders++
      map[name].skusOrdered  += m.skusOrdered
      map[name].skusSupplied += m.skusSupplied
      map[name].skusSold     += m.skusSold
    }
    return Object.values(map)
      .map(v => ({ ...v, sellThrough: v.skusSupplied > 0 ? Math.round(v.skusSold / v.skusSupplied * 100) : null }))
      .sort((a, b) => (a.sellThrough ?? -1) - (b.sellThrough ?? -1))
  }, [orders, skuMaps, facilityName])

  const byReason = useMemo(() => {
    const map = {}
    const skuMap = skuMaps[facilityName]
    for (const o of orders) {
      for (const it of o.order_items) {
        const reason = it.reason_for_ordering || 'Not specified'
        if (!map[reason]) map[reason] = { reason, skusOrdered: 0, skusSupplied: 0, skusSold: 0 }
        map[reason].skusOrdered++
        if (skuMap && o.submitted_at) {
          const d = skuMap[it.sku]
          if (d?.lastRestockDate && new Date(d.lastRestockDate) >= new Date(o.submitted_at)) {
            map[reason].skusSupplied++
            if (d.salesSinceRestock > 0) map[reason].skusSold++
          }
        }
      }
    }
    return Object.values(map)
      .map(v => ({ ...v, sellThrough: v.skusSupplied > 0 ? Math.round(v.skusSold / v.skusSupplied * 100) : null }))
      .sort((a, b) => b.skusOrdered - a.skusOrdered)
  }, [orders, skuMaps, facilityName])

  const unsoldItems = useMemo(() => {
    const out = []
    const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000)
    const skuMap = skuMaps[facilityName]
    for (const o of orders) {
      if (!skuMap || !o.submitted_at) continue
      for (const it of o.order_items) {
        const d = skuMap[it.sku]
        if (!d?.lastRestockDate) continue
        if (new Date(d.lastRestockDate) > thirtyDaysAgo) continue
        if (new Date(d.lastRestockDate) < new Date(o.submitted_at)) continue
        if (d.salesSinceRestock === 0) {
          const qty      = Number(it.order_quantity) || 0
          const unitPrice = Number(it.unit_price)    || 0
          out.push({
            sku:         it.sku || '—',
            name:        it.product_name || '—',
            staff:       o.profiles?.full_name || 'Unknown',
            orderNo:     o.order_number,
            reason:      it.reason_for_ordering || '—',
            restockDate: d.lastRestockDate,
            qty,
            unitPrice,
            value:       qty * unitPrice,
          })
        }
      }
    }
    return out.sort((a, b) => (a.name || '').localeCompare(b.name || ''))
  }, [orders, skuMaps, facilityName])

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <div>
      {/* Header: title + period selector */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="text-base font-extrabold text-gray-900">Sell-through accountability</h2>
          <p className="text-xs text-gray-400 mt-0.5 font-medium">{facilityName}</p>
        </div>
        <div className="flex rounded-lg border border-gray-300 overflow-hidden">
          {PERIODS.map(p => (
            <button key={p.id} onClick={() => setPeriod(p.id)}
              className={`px-3.5 py-1.5 text-xs font-bold transition-colors focus:outline-none
                ${period === p.id ? 'bg-brand text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}>
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex border-b border-gray-200 mb-5">
        {[
          ['staff',  'By staff'],
          ['reason', 'By reason'],
          ['unsold', 'Unsold items'],
        ].map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)}
            className={`px-4 py-2.5 text-sm font-bold border-b-2 -mb-px transition-colors focus:outline-none
              ${tab === id ? 'border-brand text-brand' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            {label}
            {id === 'unsold' && unsoldItems.length > 0 && (
              <span className="ml-1.5 inline-flex items-center justify-center min-w-[1.1rem] h-4 px-1
                rounded-full bg-amber-500 text-white text-[9px] font-bold">
                {unsoldItems.length > 99 ? '99+' : unsoldItems.length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Content */}
      {loading ? <Spinner /> : (
        <>
          {tab === 'staff'  && <StaffTable  rows={byStaff} />}
          {tab === 'reason' && <ReasonTable rows={byReason} />}
          {tab === 'unsold' && <UnsoldTable rows={unsoldItems} onDownload={() => downloadUnsoldCsv(unsoldItems)} />}
        </>
      )}
    </div>
  )
}
