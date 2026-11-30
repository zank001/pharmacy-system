import { useState } from 'react'
import type { AppState, PurchaseOrder } from '../types'
import { receiveGoods } from '../store'
import { lastCostOf } from '../lib/reorder'
import { baht, round2, todayISO, uid } from '../utils'
import ProductSearch from './ProductSearch'

interface Row {
  key: string
  productId: string
  poItemId?: string
  lotNo: string
  expDate: string
  qty: number
  unitCost: number
}

const inputCls = 'w-full border border-slate-300 rounded px-2 py-1'

/** รับของเข้าคลัง — ส่ง po มา = รับตามใบสั่งซื้อ (เติมรายการค้างรับให้) / ไม่ส่ง = รับตรงไม่มี PO */
export default function ReceiveModal({ app, po, onClose }: { app: AppState; po?: PurchaseOrder; onClose: () => void }) {
  const [supplierId, setSupplierId] = useState(po?.supplierId ?? '')
  const [invoiceNo, setInvoiceNo] = useState('')
  const [rows, setRows] = useState<Row[]>(() =>
    (po?.items ?? [])
      .filter((i) => i.qtyReceived < i.qtyOrdered)
      .map((i) => ({ key: uid(), productId: i.productId, poItemId: i.id, lotNo: '', expDate: '', qty: i.qtyOrdered - i.qtyReceived, unitCost: i.unitCost })),
  )
  const [error, setError] = useState('')
  const [done, setDone] = useState('')

  const productOf = (id: string) => app.products.find((p) => p.id === id)
  const supplier = app.suppliers.find((s) => s.id === supplierId)
  const patch = (key: string, p: Partial<Row>) => setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...p } : r)))
  const total = round2(rows.reduce((s, r) => s + r.qty * r.unitCost, 0))

  function save() {
    const result = receiveGoods({ supplierId, purchaseOrderId: po?.id, invoiceNo, lines: rows })
    if ('error' in result) return setError(result.error)
    setError('')
    if (po) return onClose()
    setDone(`บันทึกใบรับของ ${result.grnNo} แล้ว (${result.items.length} รายการ ${baht(result.total)} ฿)`)
    setRows([])
    setInvoiceNo('')
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-40 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-4xl max-h-[92vh] flex flex-col p-5">
        <h3 className="font-bold text-lg">{po ? `รับของตามใบสั่งซื้อ ${po.poNo}` : 'รับของเข้าคลัง (ไม่มีใบสั่งซื้อ)'}</h3>

        <div className="mt-2 grid sm:grid-cols-2 gap-2 text-sm">
          <label className="block">
            ผู้จำหน่าย <span className="text-red-500">*</span>
            {po ? (
              <div className="mt-0.5 px-2 py-1.5 bg-slate-50 rounded">{supplier?.name}</div>
            ) : (
              <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className={`mt-0.5 ${inputCls} py-1.5`}>
                <option value="">— เลือกผู้จำหน่าย —</option>
                {app.suppliers.filter((s) => s.active).map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            )}
          </label>
          <label className="block">
            เลขที่ใบกำกับ/ใบส่งของ
            <input value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} className={`mt-0.5 ${inputCls} py-1.5`} />
          </label>
        </div>

        {!po && (
          <div className="mt-3">
            <ProductSearch
              autoFocus
              products={app.products}
              onPick={(p) => setRows((prev) => [...prev, { key: uid(), productId: p.id, lotNo: '', expDate: '', qty: 0, unitCost: lastCostOf(app, p.id) }])}
            />
          </div>
        )}

        <div className="mt-3 overflow-auto grow">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-slate-500 border-b">
                <th className="p-1 font-normal">สินค้า</th>
                <th className="p-1 font-normal w-32">Lot No. *</th>
                <th className="p-1 font-normal w-36">วันหมดอายุ *</th>
                <th className="p-1 font-normal w-24 text-right">จำนวนรับ</th>
                <th className="p-1 font-normal w-24 text-right">ทุน/หน่วย</th>
                <th className="p-1 font-normal w-24 text-right">รวม</th>
                <th className="p-1 w-16"></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const p = productOf(r.productId)
                const poItem = po?.items.find((i) => i.id === r.poItemId)
                return (
                  <tr key={r.key} className="border-b border-slate-50 align-top">
                    <td className="p-1">
                      <div className="font-medium">{p?.name}</div>
                      <div className="text-xs text-slate-400">
                        {p?.baseUnit}
                        {poItem && ` · สั่ง ${poItem.qtyOrdered} รับแล้ว ${poItem.qtyReceived}`}
                      </div>
                    </td>
                    <td className="p-1"><input value={r.lotNo} onChange={(e) => patch(r.key, { lotNo: e.target.value })} className={inputCls} /></td>
                    <td className="p-1"><input type="date" min={todayISO()} value={r.expDate} onChange={(e) => patch(r.key, { expDate: e.target.value })} className={inputCls} /></td>
                    <td className="p-1"><input type="number" min={0} value={r.qty || ''} onChange={(e) => patch(r.key, { qty: Number(e.target.value) || 0 })} className={`${inputCls} text-right`} /></td>
                    <td className="p-1"><input type="number" min={0} step="0.01" value={r.unitCost || ''} onChange={(e) => patch(r.key, { unitCost: Number(e.target.value) || 0 })} className={`${inputCls} text-right`} /></td>
                    <td className="p-1 text-right tabular-nums pt-2">{baht(r.qty * r.unitCost)}</td>
                    <td className="p-1 text-right whitespace-nowrap pt-2">
                      <button
                        title="ของ 1 รายการมาหลาย lot → แยกบรรทัด"
                        onClick={() => setRows((prev) => prev.flatMap((x) => (x.key === r.key ? [x, { ...x, key: uid(), lotNo: '', expDate: '', qty: 0 }] : [x])))}
                        className="text-xs text-teal-700 hover:underline"
                      >
                        แยก lot
                      </button>{' '}
                      <button onClick={() => setRows((prev) => prev.filter((x) => x.key !== r.key))} className="text-xs text-red-500 hover:underline">ลบ</button>
                    </td>
                  </tr>
                )
              })}
              {rows.length === 0 && (
                <tr><td colSpan={7} className="p-6 text-center text-slate-400">{po ? 'ไม่มีรายการค้างรับ' : 'ค้นหาสินค้าด้านบนเพื่อเพิ่มรายการรับ'}</td></tr>
              )}
            </tbody>
          </table>
        </div>
        {po && <p className="text-xs text-slate-400 mt-1">บรรทัดที่จำนวนรับ = 0 จะถูกข้าม (ของยังไม่มา) — ใบสั่งซื้อจะเป็นสถานะ "รับบางส่วน" จนกว่าจะรับครบหรือปิดรับ</p>}

        {error && <div className="mt-2 text-sm text-red-700 bg-red-50 rounded p-2">⚠️ {error}</div>}
        {done && <div className="mt-2 text-sm text-emerald-700 bg-emerald-50 rounded p-2">✅ {done}</div>}

        <div className="mt-3 flex items-center gap-2">
          <span className="text-sm text-slate-500">มูลค่ารับรวม <b className="text-slate-800 tabular-nums">{baht(total)} ฿</b></span>
          <button onClick={onClose} className="ml-auto px-4 py-2 rounded-lg border border-slate-300 hover:bg-slate-50">ปิด</button>
          <button onClick={save} disabled={!rows.some((r) => r.qty > 0)} className="px-6 py-2 rounded-lg bg-teal-600 text-white font-semibold hover:bg-teal-700 disabled:opacity-40">
            บันทึกรับของ
          </button>
        </div>
      </div>
    </div>
  )
}
