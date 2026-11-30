import { useMemo, useState } from 'react'
import type { AppState, PurchaseOrder, Supplier } from '../types'
import { savePurchaseOrder } from '../store'
import { isOpenPo, reorderSuggestions } from '../lib/reorder'
import { PO_STATUS, baht, thaiDate, thaiDateTime } from '../utils'
import PoModal from './PoModal'
import ReceiveModal from './ReceiveModal'
import SupplierModal from './SupplierModal'

type Sub = 'suggest' | 'po' | 'grn' | 'suppliers'

export default function PurchaseView({ app }: { app: AppState }) {
  const [sub, setSub] = useState<Sub>('suggest')
  const [poModal, setPoModal] = useState<PurchaseOrder | 'new' | null>(null)
  const [receiving, setReceiving] = useState<PurchaseOrder | 'direct' | null>(null)
  const [supplierModal, setSupplierModal] = useState<Supplier | 'new' | null>(null)
  // แก้ค่าที่ระบบเสนอได้ต่อบรรทัด: เลือก/ไม่เลือก, จำนวน, ผู้จำหน่าย
  const [overrides, setOverrides] = useState<Record<string, { skip?: boolean; qty?: number; supplierId?: string }>>({})
  const [notice, setNotice] = useState('')

  const suggestions = useMemo(() => reorderSuggestions(app), [app])
  const activeSuppliers = app.suppliers.filter((s) => s.active)
  const supplierName = (id: string) => app.suppliers.find((s) => s.id === id)?.name ?? '-'
  const poTotal = (po: PurchaseOrder) => po.items.reduce((s, i) => s + i.qtyOrdered * i.unitCost, 0)
  const openPos = app.purchaseOrders.filter(isOpenPo)

  const rows = suggestions.map((r) => {
    const o = overrides[r.product.id] ?? {}
    const preferred = activeSuppliers.some((s) => s.id === r.product.preferredSupplierId) ? r.product.preferredSupplierId! : ''
    return { ...r, selected: !o.skip, qty: o.qty ?? r.suggestQty, supplierId: o.supplierId ?? preferred }
  })
  const picked = rows.filter((r) => r.selected && r.qty > 0)
  const setOverride = (id: string, p: (typeof overrides)[string]) => setOverrides((prev) => ({ ...prev, [id]: { ...prev[id], ...p } }))

  function createDrafts() {
    if (picked.some((r) => !r.supplierId)) return setNotice('⚠️ มีรายการที่ยังไม่ได้เลือกผู้จำหน่าย')
    const bySupplier = new Map<string, typeof picked>()
    for (const r of picked) bySupplier.set(r.supplierId, [...(bySupplier.get(r.supplierId) ?? []), r])
    const created: string[] = []
    for (const [supplierId, list] of bySupplier) {
      const result = savePurchaseOrder(null, {
        supplierId,
        note: 'สร้างจากรายการแนะนำสั่งซื้อ',
        expectedDate: '',
        items: list.map((r) => ({ productId: r.product.id, qtyOrdered: r.qty, unitCost: r.lastCost })),
      })
      if ('error' in result) return setNotice(`⚠️ ${result.error}`)
      created.push(result.poNo)
    }
    setOverrides({})
    setNotice(`✅ สร้างใบสั่งซื้อร่าง ${created.join(', ')} แล้ว — ตรวจราคา/จำนวนแล้วกด "ยืนยันสั่งซื้อ" เพื่อให้นับเป็นของค้างรับ`)
    setSub('po')
  }

  const SUBS: { id: Sub; label: string }[] = [
    { id: 'suggest', label: `แนะนำสั่งซื้อ (${suggestions.length})` },
    { id: 'po', label: `ใบสั่งซื้อ (รอรับ ${openPos.length})` },
    { id: 'grn', label: 'ประวัติรับของ' },
    { id: 'suppliers', label: 'ผู้จำหน่าย' },
  ]

  return (
    <div>
      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex rounded-lg overflow-hidden border border-slate-300 text-sm">
          {SUBS.map((t) => (
            <button key={t.id} onClick={() => setSub(t.id)} className={`px-3 py-1.5 ${sub === t.id ? 'bg-teal-600 text-white font-semibold' : 'bg-white hover:bg-slate-50'}`}>
              {t.label}
            </button>
          ))}
        </div>
        <div className="ml-auto flex gap-2">
          <button onClick={() => setReceiving('direct')} className="px-4 py-1.5 rounded-lg border border-teal-600 text-teal-700 font-semibold hover:bg-teal-50">📥 รับของไม่มี PO</button>
          <button onClick={() => setPoModal('new')} className="px-4 py-1.5 rounded-lg bg-teal-600 text-white font-semibold hover:bg-teal-700">＋ สร้างใบสั่งซื้อ</button>
        </div>
      </div>

      {notice && <div className="mt-2 text-sm bg-white rounded-lg shadow-sm p-2">{notice}</div>}

      {sub === 'suggest' && (
        <div className="mt-3 bg-white rounded-lg shadow-sm overflow-x-auto">
          <div className="p-3 flex items-center gap-2 flex-wrap border-b">
            <span className="text-sm text-slate-500">
              สินค้าที่ <b>คงเหลือขายได้ + ค้างรับ ≤ จุดสั่งซื้อ</b> (ไม่นับ lot หมดอายุ) — ตั้งจุดสั่งซื้อรายตัวได้ที่ สต็อก → แก้ไขสินค้า
            </span>
            <button onClick={createDrafts} disabled={picked.length === 0} className="ml-auto px-4 py-1.5 rounded-lg bg-teal-600 text-white font-semibold hover:bg-teal-700 disabled:opacity-40">
              สร้างใบสั่งซื้อร่างจาก {picked.length} รายการ
            </button>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-500 border-b">
                <th className="p-2 w-8"></th>
                <th className="p-2">สินค้า</th>
                <th className="p-2 text-right">ขายได้</th>
                <th className="p-2 text-right">ค้างรับ</th>
                <th className="p-2 text-right">จุดสั่งซื้อ</th>
                <th className="p-2 text-right w-28">จำนวนสั่ง</th>
                <th className="p-2 text-right">ทุนล่าสุด</th>
                <th className="p-2 text-right">ประมาณการ</th>
                <th className="p-2">ผู้จำหน่าย</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.product.id} className={`border-b border-slate-50 ${r.selected ? '' : 'opacity-50'}`}>
                  <td className="p-2"><input type="checkbox" checked={r.selected} onChange={(e) => setOverride(r.product.id, { skip: !e.target.checked })} /></td>
                  <td className="p-2">
                    <span className="font-medium">{r.product.name}</span> <span className="text-xs text-slate-400">{r.product.genericName}</span>
                  </td>
                  <td className={`p-2 text-right tabular-nums ${r.sellable === 0 ? 'text-red-600 font-bold' : ''}`}>{r.sellable} {r.product.baseUnit}</td>
                  <td className="p-2 text-right tabular-nums">{r.onOrder || '-'}</td>
                  <td className="p-2 text-right tabular-nums">{r.reorderPoint}</td>
                  <td className="p-2">
                    <input type="number" min={0} value={r.qty || ''} onChange={(e) => setOverride(r.product.id, { qty: Number(e.target.value) || 0 })} className="w-full border border-slate-300 rounded px-2 py-1 text-right" />
                  </td>
                  <td className="p-2 text-right tabular-nums">{baht(r.lastCost)}</td>
                  <td className="p-2 text-right tabular-nums">{baht(r.qty * r.lastCost)}</td>
                  <td className="p-2">
                    <select value={r.supplierId} onChange={(e) => setOverride(r.product.id, { supplierId: e.target.value })} className={`border rounded px-2 py-1 ${r.supplierId ? 'border-slate-300' : 'border-red-400'}`}>
                      <option value="">— เลือก —</option>
                      {activeSuppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && <tr><td colSpan={9} className="p-8 text-center text-slate-400">ไม่มีสินค้าถึงจุดสั่งซื้อ 🎉</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {sub === 'po' && (
        <div className="mt-3 bg-white rounded-lg shadow-sm overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-500 border-b">
                <th className="p-2">เลขที่</th>
                <th className="p-2">วันที่</th>
                <th className="p-2">ผู้จำหน่าย</th>
                <th className="p-2 text-right">รายการ</th>
                <th className="p-2 text-right">มูลค่า</th>
                <th className="p-2">กำหนดรับ</th>
                <th className="p-2">สถานะ</th>
                <th className="p-2"></th>
              </tr>
            </thead>
            <tbody>
              {[...app.purchaseOrders].reverse().map((po) => (
                <tr key={po.id} className="border-b border-slate-50 hover:bg-slate-50 cursor-pointer" onClick={() => setPoModal(po)}>
                  <td className="p-2 font-mono text-xs">{po.poNo}</td>
                  <td className="p-2 whitespace-nowrap">{thaiDate(po.orderedAt ?? po.createdAt)}</td>
                  <td className="p-2">{supplierName(po.supplierId)}</td>
                  <td className="p-2 text-right tabular-nums">{po.items.length}</td>
                  <td className="p-2 text-right tabular-nums font-semibold">{baht(poTotal(po))}</td>
                  <td className="p-2 whitespace-nowrap">{po.expectedDate ? thaiDate(po.expectedDate) : '-'}</td>
                  <td className="p-2"><span className={`px-2 py-0.5 rounded text-xs ${PO_STATUS[po.status].cls}`}>{PO_STATUS[po.status].label}</span></td>
                  <td className="p-2 text-right">
                    {isOpenPo(po) && (
                      <button onClick={(e) => { e.stopPropagation(); setReceiving(po) }} className="text-xs px-2 py-1 rounded bg-teal-600 text-white hover:bg-teal-700">📥 รับของ</button>
                    )}
                  </td>
                </tr>
              ))}
              {app.purchaseOrders.length === 0 && <tr><td colSpan={8} className="p-8 text-center text-slate-400">ยังไม่มีใบสั่งซื้อ</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {sub === 'grn' && (
        <div className="mt-3 bg-white rounded-lg shadow-sm overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-500 border-b">
                <th className="p-2">เลขที่ใบรับ</th>
                <th className="p-2">เวลา</th>
                <th className="p-2">ผู้จำหน่าย</th>
                <th className="p-2">ใบสั่งซื้อ</th>
                <th className="p-2">ใบกำกับ</th>
                <th className="p-2">รายการ (lot / หมดอายุ / จำนวน)</th>
                <th className="p-2 text-right">มูลค่า</th>
              </tr>
            </thead>
            <tbody>
              {[...app.goodsReceipts].reverse().map((g) => (
                <tr key={g.id} className="border-b border-slate-50 align-top">
                  <td className="p-2 font-mono text-xs">{g.grnNo}</td>
                  <td className="p-2 whitespace-nowrap">{thaiDateTime(g.receivedAt)}</td>
                  <td className="p-2">{supplierName(g.supplierId)}</td>
                  <td className="p-2 font-mono text-xs">{app.purchaseOrders.find((p) => p.id === g.purchaseOrderId)?.poNo ?? '-'}</td>
                  <td className="p-2 text-xs">{g.invoiceNo || '-'}</td>
                  <td className="p-2 text-xs text-slate-600">
                    {g.items.map((i, idx) => (
                      <div key={idx}>
                        {app.products.find((p) => p.id === i.productId)?.name} · {i.lotNo} · {thaiDate(i.expDate)} · {i.qty} × {baht(i.unitCost)}
                      </div>
                    ))}
                  </td>
                  <td className="p-2 text-right tabular-nums font-semibold">{baht(g.total)}</td>
                </tr>
              ))}
              {app.goodsReceipts.length === 0 && <tr><td colSpan={7} className="p-8 text-center text-slate-400">ยังไม่มีการรับของ</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {sub === 'suppliers' && (
        <div className="mt-3 bg-white rounded-lg shadow-sm overflow-x-auto">
          <div className="p-2 border-b text-right">
            <button onClick={() => setSupplierModal('new')} className="px-3 py-1 rounded-lg border border-teal-600 text-teal-700 text-sm font-semibold hover:bg-teal-50">＋ เพิ่มผู้จำหน่าย</button>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-500 border-b">
                <th className="p-2">รหัส</th>
                <th className="p-2">ชื่อ</th>
                <th className="p-2">ผู้ติดต่อ</th>
                <th className="p-2">โทร</th>
                <th className="p-2 text-right">เครดิต (วัน)</th>
                <th className="p-2 text-right">ยอดรับของสะสม</th>
                <th className="p-2"></th>
              </tr>
            </thead>
            <tbody>
              {app.suppliers.map((s) => (
                <tr key={s.id} className={`border-b border-slate-50 ${s.active ? '' : 'opacity-50'}`}>
                  <td className="p-2 font-mono text-xs">{s.code}</td>
                  <td className="p-2 font-medium">{s.name} {!s.active && <span className="text-xs text-slate-400">(ปิดใช้งาน)</span>}</td>
                  <td className="p-2">{s.contactName}</td>
                  <td className="p-2">{s.phone}</td>
                  <td className="p-2 text-right tabular-nums">{s.paymentTermDays}</td>
                  <td className="p-2 text-right tabular-nums">{baht(app.goodsReceipts.filter((g) => g.supplierId === s.id).reduce((sum, g) => sum + g.total, 0))}</td>
                  <td className="p-2 text-right"><button onClick={() => setSupplierModal(s)} className="text-xs px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200">แก้ไข</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {poModal && (
        <PoModal
          app={app}
          po={poModal === 'new' ? undefined : poModal}
          onClose={() => setPoModal(null)}
          onReceive={(po) => {
            setPoModal(null)
            setReceiving(po)
          }}
        />
      )}
      {receiving && <ReceiveModal app={app} po={receiving === 'direct' ? undefined : receiving} onClose={() => setReceiving(null)} />}
      {supplierModal && <SupplierModal app={app} supplier={supplierModal === 'new' ? undefined : supplierModal} onClose={() => setSupplierModal(null)} />}
    </div>
  )
}
