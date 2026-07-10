import { useMemo, useState } from 'react'
import type { AppState } from '../types'
import { LEGAL_LABEL, baht, daysUntil, thaiDate } from '../utils'
import ReceiveModal from './ReceiveModal'
import { adjustLot } from '../store'

export default function StockView({ app }: { app: AppState }) {
  const [receiving, setReceiving] = useState(false)
  const [filter, setFilter] = useState('')
  const [onlyWarning, setOnlyWarning] = useState(false)
  const warnDays = app.settings.expiryWarnDays

  const rows = useMemo(() => {
    const q = filter.trim().toLowerCase()
    return app.products
      .filter((p) => !q || p.name.toLowerCase().includes(q) || p.genericName.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q))
      .map((p) => {
        const lots = app.lots
          .filter((l) => l.productId === p.id && l.qtyOnHand > 0)
          .sort((a, b) => (a.expDate < b.expDate ? -1 : 1))
        const totalQty = lots.reduce((s, l) => s + l.qtyOnHand, 0)
        const nearest = lots[0]
        const hasWarning =
          totalQty < app.settings.lowStockMin || lots.some((l) => daysUntil(l.expDate) <= warnDays)
        return { p, lots, totalQty, nearest, hasWarning }
      })
      .filter((r) => !onlyWarning || r.hasWarning)
  }, [app, filter, onlyWarning, warnDays])

  const expiringValue = app.lots
    .filter((l) => l.qtyOnHand > 0 && daysUntil(l.expDate) <= warnDays)
    .reduce((s, l) => s + l.qtyOnHand * l.unitCost, 0)

  return (
    <div>
      <div className="flex items-center gap-2 flex-wrap">
        <input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="กรองชื่อยา / generic / SKU"
          className="border border-slate-300 rounded px-3 py-1.5 w-64"
        />
        <label className="text-sm flex items-center gap-1">
          <input type="checkbox" checked={onlyWarning} onChange={(e) => setOnlyWarning(e.target.checked)} />
          เฉพาะที่ต้องจัดการ (ใกล้หมดอายุ/สต็อกต่ำ)
        </label>
        <span className="text-sm text-slate-500 ml-auto">
          มูลค่าทุนเสี่ยงหมดอายุใน {warnDays} วัน: <b className="text-amber-700">{baht(expiringValue)} ฿</b>
        </span>
        <button onClick={() => setReceiving(true)} className="px-4 py-1.5 rounded-lg bg-teal-600 text-white font-semibold hover:bg-teal-700">
          ＋ รับของเข้า
        </button>
      </div>

      <div className="mt-3 space-y-2">
        {rows.map(({ p, lots, totalQty }) => {
          const legal = LEGAL_LABEL[p.legalCategory]
          const low = totalQty < app.settings.lowStockMin
          return (
            <div key={p.id} className="bg-white rounded-lg shadow-sm p-3">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold">{p.name}</span>
                <span className="text-xs text-slate-500">{p.genericName} · {p.sku}</span>
                <span className={`px-1.5 py-0.5 rounded text-[10px] ${legal.cls}`}>{legal.label}</span>
                <span className={`ml-auto text-sm tabular-nums ${low ? 'text-red-600 font-bold' : 'text-slate-600'}`}>
                  รวม {totalQty} {p.baseUnit} {low && '⚠️ ต่ำกว่า min'}
                </span>
              </div>
              {lots.length > 0 ? (
                <table className="mt-1.5 w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-slate-400">
                      <th className="font-normal">Lot</th>
                      <th className="font-normal">วันหมดอายุ</th>
                      <th className="font-normal text-right">คงเหลือ</th>
                      <th className="font-normal text-right">ทุน/หน่วย</th>
                      <th className="font-normal text-right">ปรับยอด</th>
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
      </div>

      {receiving && <ReceiveModal app={app} onClose={() => setReceiving(false)} />}
    </div>
  )
}
