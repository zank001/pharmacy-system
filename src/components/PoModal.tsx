import { useState } from 'react'
import type { AppState, PurchaseOrder } from '../types'
import { cancelPurchaseOrder, closePurchaseOrder, confirmPurchaseOrder, savePurchaseOrder } from '../store'
import { lastCostOf } from '../lib/reorder'
import { PO_STATUS, baht, round2, thaiDate, todayISO } from '../utils'
import ProductSearch from './ProductSearch'

interface Line {
  productId: string
  qtyOrdered: number
  unitCost: number
}

const inputCls = 'w-full border border-slate-300 rounded px-2 py-1'

/** สร้าง/แก้ไข/ดูใบสั่งซื้อ — แก้ไขได้เฉพาะสถานะร่าง · หลังยืนยันแล้วเป็นหน้าดู + พิมพ์ + รับของ */
export default function PoModal({ app, po, onClose, onReceive }: { app: AppState; po?: PurchaseOrder; onClose: () => void; onReceive: (po: PurchaseOrder) => void }) {
  const editable = !po || po.status === 'DRAFT'
  const [supplierId, setSupplierId] = useState(po?.supplierId ?? '')
  const [note, setNote] = useState(po?.note ?? '')
  const [expectedDate, setExpectedDate] = useState(po?.expectedDate ?? '')
  const [lines, setLines] = useState<Line[]>(po?.items.map((i) => ({ productId: i.productId, qtyOrdered: i.qtyOrdered, unitCost: i.unitCost })) ?? [])
  const [error, setError] = useState('')

  const s = app.settings
  const supplier = app.suppliers.find((x) => x.id === supplierId)
  const productOf = (id: string) => app.products.find((p) => p.id === id)
  const patch = (productId: string, p: Partial<Line>) => setLines((prev) => prev.map((l) => (l.productId === productId ? { ...l, ...p } : l)))
  const total = round2(lines.reduce((sum, l) => sum + l.qtyOrdered * l.unitCost, 0))

  function save(confirmOrder: boolean) {
    const result = savePurchaseOrder(po?.id ?? null, { supplierId, note, expectedDate, items: lines })
    if ('error' in result) return setError(result.error)
    if (confirmOrder) confirmPurchaseOrder(result.id)
    onClose()
  }

  function withReason(title: string, action: (id: string, reason: string) => boolean) {
    const reason = prompt(`${title} ${po!.poNo} — เหตุผล (บังคับ)`)
    if (reason?.trim() && action(po!.id, reason.trim())) onClose()
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-40 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-3xl max-h-[92vh] flex flex-col p-5">
        <div className="flex items-center gap-2">
          <h3 className="font-bold text-lg">{po ? `ใบสั่งซื้อ ${po.poNo}` : 'สร้างใบสั่งซื้อ'}</h3>
          {po && <span className={`px-2 py-0.5 rounded text-xs ${PO_STATUS[po.status].cls}`}>{PO_STATUS[po.status].label}</span>}
        </div>

        <div id={editable ? undefined : 'print-root'} className="overflow-auto grow mt-2">
          {editable ? (
            <>
              <div className="grid sm:grid-cols-3 gap-2 text-sm">
                <label className="block">
                  ผู้จำหน่าย <span className="text-red-500">*</span>
                  <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className={`mt-0.5 ${inputCls} py-1.5`}>
                    <option value="">— เลือกผู้จำหน่าย —</option>
                    {app.suppliers.filter((x) => x.active || x.id === supplierId).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                  </select>
                </label>
                <label className="block">
                  กำหนดรับของ
                  <input type="date" min={todayISO()} value={expectedDate} onChange={(e) => setExpectedDate(e.target.value)} className={`mt-0.5 ${inputCls} py-1.5`} />
                </label>
                <label className="block">
                  หมายเหตุ
                  <input value={note} onChange={(e) => setNote(e.target.value)} className={`mt-0.5 ${inputCls} py-1.5`} />
                </label>
              </div>
              <div className="mt-3">
                <ProductSearch
                  products={app.products.filter((p) => !lines.some((l) => l.productId === p.id))}
                  onPick={(p) => setLines((prev) => [...prev, { productId: p.id, qtyOrdered: p.reorderQty ?? 1, unitCost: lastCostOf(app, p.id) }])}
                />
              </div>
            </>
          ) : (
            /* หัวเอกสารใบสั่งซื้อ — โหมดดู: ทั้งกล่องนี้เป็น #print-root ที่ถูกพิมพ์ */
            <div className="text-sm">
              <div className="flex justify-between gap-4">
                <div>
                  <div className="font-bold text-base">{s.storeName}</div>
                  <div>{s.storeAddress}</div>
                  <div>โทร {s.storePhone} · ใบอนุญาต {s.licenseNo}</div>
                </div>
                <div className="text-right">
                  <div className="font-bold text-base">ใบสั่งซื้อ (Purchase Order)</div>
                  <div>เลขที่ {po.poNo}</div>
                  <div>วันที่สั่ง {thaiDate(po.orderedAt ?? po.createdAt)}</div>
                  {po.expectedDate && <div>กำหนดรับของ {thaiDate(po.expectedDate)}</div>}
                </div>
              </div>
              <div className="mt-2 border-t pt-2">
                <b>ผู้จำหน่าย:</b> {supplier?.name} {supplier?.phone && `· โทร ${supplier.phone}`}
                {supplier?.address && <div>{supplier.address}</div>}
                {po.note && <div><b>หมายเหตุ:</b> {po.note}</div>}
                {po.closeReason && <div className="text-red-600"><b>เหตุผลที่ปิด/ยกเลิก:</b> {po.closeReason}</div>}
              </div>
            </div>
          )}

          <table className="w-full text-sm mt-3">
            <thead>
              <tr className="text-left text-xs text-slate-500 border-b">
                <th className="p-1 font-normal">สินค้า</th>
                <th className="p-1 font-normal w-28 text-right">จำนวนสั่ง</th>
                {!editable && <th className="p-1 font-normal w-24 text-right">รับแล้ว</th>}
                <th className="p-1 font-normal w-28 text-right">ราคา/หน่วย</th>
                <th className="p-1 font-normal w-28 text-right">รวม</th>
                {editable && <th className="p-1 w-10"></th>}
              </tr>
            </thead>
            <tbody>
              {lines.map((l) => {
                const p = productOf(l.productId)
                const received = po?.items.find((i) => i.productId === l.productId)?.qtyReceived ?? 0
                return (
                  <tr key={l.productId} className="border-b border-slate-50">
                    <td className="p-1">
                      <span className="font-medium">{p?.name}</span> <span className="text-xs text-slate-400">{p?.genericName} · {p?.baseUnit}</span>
                    </td>
                    {editable ? (
                      <>
                        <td className="p-1"><input type="number" min={1} value={l.qtyOrdered || ''} onChange={(e) => patch(l.productId, { qtyOrdered: Number(e.target.value) || 0 })} className={`${inputCls} text-right`} /></td>
                        <td className="p-1"><input type="number" min={0} step="0.01" value={l.unitCost || ''} onChange={(e) => patch(l.productId, { unitCost: Number(e.target.value) || 0 })} className={`${inputCls} text-right`} /></td>
                      </>
                    ) : (
                      <>
                        <td className="p-1 text-right tabular-nums">{l.qtyOrdered}</td>
                        <td className={`p-1 text-right tabular-nums ${received < l.qtyOrdered ? 'text-amber-700' : 'text-emerald-700'}`}>{received}</td>
                        <td className="p-1 text-right tabular-nums">{baht(l.unitCost)}</td>
                      </>
                    )}
                    <td className="p-1 text-right tabular-nums">{baht(l.qtyOrdered * l.unitCost)}</td>
                    {editable && (
                      <td className="p-1 text-right">
                        <button onClick={() => setLines((prev) => prev.filter((x) => x.productId !== l.productId))} className="text-xs text-red-500 hover:underline">ลบ</button>
                      </td>
                    )}
                  </tr>
                )
              })}
              {lines.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-slate-400">ค้นหาสินค้าด้านบนเพื่อเพิ่มรายการสั่งซื้อ</td></tr>}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={editable ? 3 : 4} className="p-1 text-right font-semibold">รวมทั้งสิ้น</td>
                <td className="p-1 text-right font-bold tabular-nums">{baht(total)}</td>
                {editable && <td></td>}
              </tr>
            </tfoot>
          </table>
        </div>

        {error && <div className="mt-2 text-sm text-red-700 bg-red-50 rounded p-2">⚠️ {error}</div>}

        <div className="mt-3 flex items-center gap-2 flex-wrap">
          {po && (po.status === 'DRAFT' || po.status === 'ORDERED') && (
            <button onClick={() => withReason('ยกเลิกใบสั่งซื้อ', cancelPurchaseOrder)} className="text-sm text-red-500 hover:underline">ยกเลิกใบสั่งซื้อ</button>
          )}
          {po?.status === 'PARTIAL' && (
            <button onClick={() => withReason('ปิดรับ (ไม่รอของที่เหลือ)', closePurchaseOrder)} className="text-sm text-red-500 hover:underline">ปิดรับ ไม่รอของที่เหลือ</button>
          )}
          <button onClick={onClose} className="ml-auto px-4 py-2 rounded-lg border border-slate-300 hover:bg-slate-50">ปิด</button>
          {editable ? (
            <>
              <button onClick={() => save(false)} className="px-4 py-2 rounded-lg border border-teal-600 text-teal-700 font-semibold hover:bg-teal-50">บันทึกร่าง</button>
              <button onClick={() => save(true)} className="px-6 py-2 rounded-lg bg-teal-600 text-white font-semibold hover:bg-teal-700">ยืนยันสั่งซื้อ</button>
            </>
          ) : (
            <>
              <button onClick={() => window.print()} className="px-4 py-2 rounded-lg border border-slate-300 hover:bg-slate-50">🖨️ พิมพ์</button>
              {(po.status === 'ORDERED' || po.status === 'PARTIAL') && (
                <button onClick={() => onReceive(po)} className="px-6 py-2 rounded-lg bg-teal-600 text-white font-semibold hover:bg-teal-700">📥 รับของ</button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
