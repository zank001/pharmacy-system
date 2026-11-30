import { useMemo, useState } from 'react'
import type { AppState, Product } from '../types'
import { LEGAL_LABEL, MOVEMENT_LABEL, baht, daysUntil, matchProduct, thaiDate, thaiDateTime } from '../utils'
import ReceiveModal from './ReceiveModal'
import ProductModal from './ProductModal'
import { adjustLot, disposeLot } from '../store'
import { onOrderQty, reorderPointOf } from '../lib/reorder'

export default function StockView({ app }: { app: AppState }) {
  const [receiving, setReceiving] = useState(false)
  const [filter, setFilter] = useState('')
  const [onlyWarning, setOnlyWarning] = useState(false)
  const [mode, setMode] = useState<'stock' | 'movements'>('stock')
  const [editing, setEditing] = useState<Product | 'new' | null>(null)
  const warnDays = app.settings.expiryWarnDays

  const rows = useMemo(() => {
    return app.products
      .filter((p) => matchProduct(p, filter))
      .map((p) => {
        const lots = app.lots
          .filter((l) => l.productId === p.id && l.qtyOnHand > 0)
          .sort((a, b) => (a.expDate < b.expDate ? -1 : 1))
        const totalQty = lots.reduce((s, l) => s + l.qtyOnHand, 0)
        const nearest = lots[0]
        const low = totalQty <= reorderPointOf(p, app.settings.lowStockMin)
        const hasWarning = low || lots.some((l) => daysUntil(l.expDate) <= warnDays)
        return { p, lots, totalQty, nearest, low, hasWarning }
      })
      .filter((r) => !onlyWarning || r.hasWarning)
  }, [app, filter, onlyWarning, warnDays])

  const expiringValue = app.lots
    .filter((l) => l.qtyOnHand > 0 && daysUntil(l.expDate) <= warnDays)
    .reduce((s, l) => s + l.qtyOnHand * l.unitCost, 0)

  const stockValue = app.lots.reduce((s, l) => s + l.qtyOnHand * l.unitCost, 0)

  const movements = useMemo(() => {
    const ids = new Set(app.products.filter((p) => matchProduct(p, filter)).map((p) => p.id))
    return app.movements.filter((m) => ids.has(m.productId)).reverse().slice(0, 300)
  }, [app.movements, app.products, filter])

  return (
    <div>
      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex rounded-lg overflow-hidden border border-slate-300 text-sm">
          {([['stock', 'คงเหลือราย lot'], ['movements', 'ความเคลื่อนไหว (stock card)']] as const).map(([id, label]) => (
            <button key={id} onClick={() => setMode(id)} className={`px-3 py-1.5 ${mode === id ? 'bg-teal-600 text-white font-semibold' : 'bg-white hover:bg-slate-50'}`}>
              {label}
            </button>
          ))}
        </div>
        <input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="กรองชื่อยา / generic / SKU"
          className="border border-slate-300 rounded px-3 py-1.5 w-64"
        />
        {mode === 'stock' && (
          <label className="text-sm flex items-center gap-1">
            <input type="checkbox" checked={onlyWarning} onChange={(e) => setOnlyWarning(e.target.checked)} />
            เฉพาะที่ต้องจัดการ (ใกล้หมดอายุ/ถึงจุดสั่งซื้อ)
          </label>
        )}
        <span className="text-sm text-slate-500 ml-auto">
          มูลค่าคลัง (ทุน): <b className="text-slate-800">{baht(stockValue)} ฿</b> · เสี่ยงหมดอายุใน {warnDays} วัน: <b className="text-amber-700">{baht(expiringValue)} ฿</b>
        </span>
        <button onClick={() => setEditing('new')} className="px-4 py-1.5 rounded-lg border border-teal-600 text-teal-700 font-semibold hover:bg-teal-50">
          ＋ สินค้าใหม่
        </button>
        <button onClick={() => setReceiving(true)} className="px-4 py-1.5 rounded-lg bg-teal-600 text-white font-semibold hover:bg-teal-700">
          ＋ รับของเข้า
        </button>
      </div>

      {mode === 'movements' && (
        <div className="mt-3 bg-white rounded-lg shadow-sm overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-500 border-b">
                <th className="p-2">เวลา</th>
                <th className="p-2">สินค้า</th>
                <th className="p-2">Lot</th>
                <th className="p-2">ประเภท</th>
                <th className="p-2 text-right">จำนวน</th>
                <th className="p-2">เอกสารอ้างอิง / เหตุผล</th>
              </tr>
            </thead>
            <tbody>
              {movements.map((m) => {
                const p = app.products.find((x) => x.id === m.productId)
                return (
                  <tr key={m.id} className="border-b border-slate-50">
                    <td className="p-2 whitespace-nowrap">{thaiDateTime(m.movedAt)}</td>
                    <td className="p-2">{p?.name}</td>
                    <td className="p-2">{app.lots.find((l) => l.id === m.lotId)?.lotNo}</td>
                    <td className="p-2">{MOVEMENT_LABEL[m.movementType]}</td>
                    <td className={`p-2 text-right tabular-nums font-semibold ${m.qty < 0 ? 'text-red-600' : 'text-emerald-700'}`}>
                      {m.qty > 0 ? '+' : ''}{m.qty} {p?.baseUnit}
                    </td>
                    <td className="p-2 text-xs text-slate-500">{[m.refNo, m.reason].filter(Boolean).join(' · ')}</td>
                  </tr>
                )
              })}
              {movements.length === 0 && (
                <tr><td colSpan={6} className="p-8 text-center text-slate-400">ยังไม่มีความเคลื่อนไหว</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {mode === 'stock' && <div className="mt-3 space-y-2">
        {rows.map(({ p, lots, totalQty, low }) => {
          const legal = LEGAL_LABEL[p.legalCategory]
          const onOrder = onOrderQty(app.purchaseOrders, p.id)
          return (
            <div key={p.id} className="bg-white rounded-lg shadow-sm p-3">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold">{p.name}</span>
                <span className="text-xs text-slate-500">{p.genericName} · {p.sku}</span>
                <span className={`px-1.5 py-0.5 rounded text-[10px] ${legal.cls}`}>{legal.label}</span>
                <span className={`ml-auto text-sm tabular-nums ${low ? 'text-red-600 font-bold' : 'text-slate-600'}`}>
                  รวม {totalQty} {p.baseUnit} {low && '⚠️ ถึงจุดสั่งซื้อ'}
                </span>
                {onOrder > 0 && <span className="text-xs px-1.5 py-0.5 rounded bg-sky-100 text-sky-700">ค้างรับ {onOrder}</span>}
                <button onClick={() => setEditing(p)} className="text-xs px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200">แก้ไข</button>
              </div>
              {lots.length > 0 ? (
                <table className="mt-1.5 w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-slate-400">
                      <th className="font-normal">Lot</th>
                      <th className="font-normal">วันหมดอายุ</th>
                      <th className="font-normal text-right">คงเหลือ</th>
                      <th className="font-normal text-right">ทุน/หน่วย</th>
                      <th className="font-normal text-right">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lots.map((l) => {
                      const d = daysUntil(l.expDate)
                      const expCls = d <= 30 ? 'text-red-600 font-bold' : d <= warnDays ? 'text-amber-600 font-semibold' : ''
                      return (
                        <tr key={l.id} className="border-t border-slate-50">
                          <td>{l.lotNo}</td>
                          <td className={expCls}>
                            {thaiDate(l.expDate)} <span className="text-xs">({d <= 0 ? 'หมดอายุแล้ว' : `อีก ${d} วัน`})</span>
                          </td>
                          <td className="text-right tabular-nums">{l.qtyOnHand}</td>
                          <td className="text-right tabular-nums">{baht(l.unitCost)}</td>
                          <td className="text-right">
                            <button
                              onClick={() => {
                                const v = prompt(`ปรับยอดคงเหลือ lot ${l.lotNo} (นับจริงได้เท่าไร)`, String(l.qtyOnHand))
                                if (v === null) return
                                const qty = Number(v)
                                if (Number.isNaN(qty) || qty < 0) return
                                const reason = prompt('เหตุผลการปรับ (บังคับ)') || ''
                                if (!reason.trim()) return alert('ต้องระบุเหตุผล')
                                adjustLot(l.id, qty, reason)
                              }}
                              className="text-xs px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200"
                            >
                              นับ/ปรับ
                            </button>{' '}
                            <button
                              onClick={() => {
                                const reason = prompt(`ตัดจำหน่าย lot ${l.lotNo} ทั้งหมด ${l.qtyOnHand} ${p.baseUnit} — เหตุผล (บังคับ)`, d <= 0 ? 'หมดอายุ' : '')
                                if (reason?.trim()) disposeLot(l.id, reason.trim())
                              }}
                              className={`text-xs px-2 py-0.5 rounded ${d <= 0 ? 'bg-red-600 text-white hover:bg-red-700' : 'bg-slate-100 hover:bg-slate-200'}`}
                            >
                              ตัดจำหน่าย
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              ) : (
                <div className="text-sm text-slate-400 mt-1">ไม่มีสต็อก</div>
              )}
            </div>
          )
        })}
        {rows.length === 0 && <div className="text-center text-slate-400 py-10">ไม่พบรายการ</div>}
      </div>}

      {editing && <ProductModal app={app} product={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}

      {receiving && <ReceiveModal app={app} onClose={() => setReceiving(false)} />}
    </div>
  )
}
