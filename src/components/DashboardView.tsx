import { useMemo } from 'react'
import type { AppState, Sale } from '../types'
import { isOpenPo, reorderSuggestions } from '../lib/reorder'
import { baht, daysUntil, thaiDate } from '../utils'

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function Card({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: string }) {
  return (
    <div className="bg-white rounded-lg shadow-sm px-4 py-3">
      <div className="text-xs text-slate-500">{label}</div>
      <div className={`text-xl font-bold tabular-nums ${tone ?? 'text-slate-800'}`}>{value}</div>
      {sub && <div className="text-xs text-slate-400">{sub}</div>}
    </div>
  )
}

/** ภาพรวมบริหารร้าน: ยอดขาย/กำไรขั้นต้น + สิ่งที่ต้องจัดการวันนี้ (สั่งซื้อ / ใกล้หมดอายุ / ของค้างรับ) */
export default function DashboardView({ app, onGo }: { app: AppState; onGo: (tab: 'stock' | 'purchase' | 'history') => void }) {
  const data = useMemo(() => {
    const costOfLot = new Map(app.lots.map((l) => [l.id, l.unitCost]))
    const completed = app.sales.filter((s) => s.status === 'COMPLETED')
    // กำไรขั้นต้น = ยอดสุทธิ − ต้นทุนตาม lot ที่ตัดจริง (FEFO)
    const cogs = (s: Sale) => s.items.reduce((sum, i) => sum + i.qty * (costOfLot.get(i.lotId) ?? 0), 0)
    const sum = (list: Sale[]) => ({ total: list.reduce((a, s) => a + s.total, 0), profit: list.reduce((a, s) => a + s.total - cogs(s), 0), bills: list.length })

    const now = new Date()
    const today = dayKey(now)
    const month = today.slice(0, 7)
    const keyOf = (s: Sale) => dayKey(new Date(s.soldAt))

    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(now)
      d.setDate(d.getDate() - i)
      const key = dayKey(d)
      return { key, ...sum(completed.filter((s) => keyOf(s) === key)) }
    })

    const since30 = new Date(now)
    since30.setDate(since30.getDate() - 30)
    const byProduct = new Map<string, { qty: number; amount: number }>()
    for (const s of completed.filter((x) => new Date(x.soldAt) >= since30)) {
      for (const i of s.items) {
        const cur = byProduct.get(i.productId) ?? { qty: 0, amount: 0 }
        byProduct.set(i.productId, { qty: cur.qty + i.qty, amount: cur.amount + i.lineTotal })
      }
    }
    const top = [...byProduct.entries()].sort((a, b) => b[1].amount - a[1].amount).slice(0, 8)

    const warn = app.settings.expiryWarnDays
    const expiring = app.lots.filter((l) => l.qtyOnHand > 0 && daysUntil(l.expDate) <= warn).sort((a, b) => (a.expDate < b.expDate ? -1 : 1))
    const openPos = app.purchaseOrders.filter(isOpenPo)

    return {
      today: sum(completed.filter((s) => keyOf(s) === today)),
      month: sum(completed.filter((s) => keyOf(s).startsWith(month))),
      days,
      top,
      expiring,
      expiringValue: expiring.reduce((a, l) => a + l.qtyOnHand * l.unitCost, 0),
      stockValue: app.lots.reduce((a, l) => a + l.qtyOnHand * l.unitCost, 0),
      suggestions: reorderSuggestions(app),
      openPos,
      openPoValue: openPos.reduce((a, po) => a + po.items.reduce((b, i) => b + Math.max(0, i.qtyOrdered - i.qtyReceived) * i.unitCost, 0), 0),
    }
  }, [app])

  const productOf = (id: string) => app.products.find((p) => p.id === id)
  const margin = data.month.total > 0 ? (data.month.profit / data.month.total) * 100 : 0
  const linkCls = 'text-xs text-teal-700 hover:underline ml-auto'

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card label="ยอดขายวันนี้" value={`${baht(data.today.total)} ฿`} sub={`${data.today.bills} บิล · กำไรขั้นต้น ${baht(data.today.profit)} ฿`} tone="text-teal-700" />
        <Card label="ยอดขายเดือนนี้" value={`${baht(data.month.total)} ฿`} sub={`${data.month.bills} บิล`} />
        <Card label="กำไรขั้นต้นเดือนนี้" value={`${baht(data.month.profit)} ฿`} sub={`อัตรากำไรขั้นต้น ${margin.toFixed(1)}%`} />
        <Card label="มูลค่าคลัง (ทุน)" value={`${baht(data.stockValue)} ฿`} sub={`${app.products.length} รายการสินค้า`} />
        <Card label="ถึงจุดสั่งซื้อ" value={`${data.suggestions.length} รายการ`} tone={data.suggestions.length ? 'text-red-600' : undefined} />
        <Card label={`ใกล้/หมดอายุใน ${app.settings.expiryWarnDays} วัน`} value={`${data.expiring.length} lot`} sub={`มูลค่าทุน ${baht(data.expiringValue)} ฿`} tone={data.expiring.length ? 'text-amber-700' : undefined} />
        <Card label="ใบสั่งซื้อรอรับของ" value={`${data.openPos.length} ใบ`} sub={`ค้างรับ ${baht(data.openPoValue)} ฿`} />
        <Card label="ผู้จำหน่ายที่ใช้งาน" value={`${app.suppliers.filter((s) => s.active).length} ราย`} />
      </div>

      <div className="grid lg:grid-cols-2 gap-3">
        <section className="bg-white rounded-lg shadow-sm p-3">
          <div className="flex items-center">
            <h2 className="font-semibold">ยอดขาย 7 วันล่าสุด</h2>
            <button onClick={() => onGo('history')} className={linkCls}>ดูประวัติบิล →</button>
          </div>
          <table className="w-full text-sm mt-1">
            <thead>
              <tr className="text-left text-xs text-slate-400">
                <th className="font-normal py-1">วันที่</th>
                <th className="font-normal text-right">บิล</th>
                <th className="font-normal text-right">ยอดขาย</th>
                <th className="font-normal text-right">กำไรขั้นต้น</th>
              </tr>
            </thead>
            <tbody>
              {data.days.map((d) => (
                <tr key={d.key} className="border-t border-slate-50">
                  <td className="py-1">{thaiDate(d.key)}</td>
                  <td className="text-right tabular-nums">{d.bills}</td>
                  <td className="text-right tabular-nums">{baht(d.total)}</td>
                  <td className="text-right tabular-nums">{baht(d.profit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="bg-white rounded-lg shadow-sm p-3">
          <h2 className="font-semibold">สินค้าขายดี 30 วัน</h2>
          <table className="w-full text-sm mt-1">
            <tbody>
              {data.top.map(([id, v], idx) => (
                <tr key={id} className="border-t border-slate-50">
                  <td className="py-1 w-6 text-slate-400">{idx + 1}</td>
                  <td>{productOf(id)?.name}</td>
                  <td className="text-right tabular-nums text-slate-500">{v.qty} {productOf(id)?.baseUnit}</td>
                  <td className="text-right tabular-nums font-semibold">{baht(v.amount)}</td>
                </tr>
              ))}
              {data.top.length === 0 && <tr><td className="py-6 text-center text-slate-400">ยังไม่มียอดขาย</td></tr>}
            </tbody>
          </table>
        </section>

        <section className="bg-white rounded-lg shadow-sm p-3">
          <div className="flex items-center">
            <h2 className="font-semibold">ต้องสั่งซื้อ</h2>
            <button onClick={() => onGo('purchase')} className={linkCls}>ไปหน้าจัดซื้อ →</button>
          </div>
          <table className="w-full text-sm mt-1">
            <tbody>
              {data.suggestions.slice(0, 8).map((r) => (
                <tr key={r.product.id} className="border-t border-slate-50">
                  <td className="py-1">{r.product.name}</td>
                  <td className={`text-right tabular-nums ${r.sellable === 0 ? 'text-red-600 font-bold' : ''}`}>เหลือ {r.sellable} {r.product.baseUnit}</td>
                  <td className="text-right tabular-nums text-slate-500">จุดสั่งซื้อ {r.reorderPoint}</td>
                </tr>
              ))}
              {data.suggestions.length === 0 && <tr><td className="py-6 text-center text-slate-400">ไม่มีสินค้าถึงจุดสั่งซื้อ</td></tr>}
            </tbody>
          </table>
        </section>

        <section className="bg-white rounded-lg shadow-sm p-3">
          <div className="flex items-center">
            <h2 className="font-semibold">ใกล้หมดอายุ / หมดอายุแล้ว</h2>
            <button onClick={() => onGo('stock')} className={linkCls}>ไปหน้าคลัง →</button>
          </div>
          <table className="w-full text-sm mt-1">
            <tbody>
              {data.expiring.slice(0, 8).map((l) => {
                const d = daysUntil(l.expDate)
                return (
                  <tr key={l.id} className="border-t border-slate-50">
                    <td className="py-1">{productOf(l.productId)?.name} <span className="text-xs text-slate-400">lot {l.lotNo}</span></td>
                    <td className="text-right tabular-nums">{l.qtyOnHand} {productOf(l.productId)?.baseUnit}</td>
                    <td className={`text-right ${d <= 30 ? 'text-red-600 font-bold' : 'text-amber-700'}`}>{d <= 0 ? 'หมดอายุแล้ว' : `อีก ${d} วัน`}</td>
                  </tr>
                )
              })}
              {data.expiring.length === 0 && <tr><td className="py-6 text-center text-slate-400">ไม่มี lot ใกล้หมดอายุ</td></tr>}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  )
}
