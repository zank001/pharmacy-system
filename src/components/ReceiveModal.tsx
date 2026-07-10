import { useMemo, useState } from 'react'
import type { AppState } from '../types'
import { receiveStock } from '../store'
import { todayISO } from '../utils'

export default function ReceiveModal({ app, onClose }: { app: AppState; onClose: () => void }) {
  const [query, setQuery] = useState('')
  const [productId, setProductId] = useState('')
  const [lotNo, setLotNo] = useState('')
  const [expDate, setExpDate] = useState('')
  const [qty, setQty] = useState(0)
  const [unitCost, setUnitCost] = useState(0)
  const [done, setDone] = useState('')

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return []
    return app.products.filter((p) => p.name.toLowerCase().includes(q) || p.genericName.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)).slice(0, 6)
  }, [query, app.products])

  const product = app.products.find((p) => p.id === productId)
  const valid = productId && lotNo.trim() && expDate > todayISO() && qty > 0 && unitCost >= 0

  function save() {
    if (!valid) return
    receiveStock({ productId, lotNo: lotNo.trim(), expDate, unitCost, qty })
    setDone(`รับ ${product?.name} lot ${lotNo} จำนวน ${qty} ${product?.baseUnit} แล้ว`)
    setLotNo('')
    setExpDate('')
    setQty(0)
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-40 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-5">
        <h3 className="font-bold text-lg">รับของเข้าคลัง</h3>

        {!product ? (
          <div className="mt-2">
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ค้นหาสินค้าที่รับเข้า"
              className="w-full border border-slate-300 rounded px-3 py-2"
            />
            <ul className="mt-1 divide-y divide-slate-100">
              {results.map((p) => (
                <li key={p.id} onClick={() => setProductId(p.id)} className="p-2 cursor-pointer hover:bg-teal-50 rounded">
                  <span className="font-medium">{p.name}</span> <span className="text-xs text-slate-500">{p.genericName}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="mt-2 space-y-2 text-sm">
            <div className="flex items-center justify-between bg-teal-50 rounded p-2">
              <span className="font-semibold">{product.name}</span>
              <button onClick={() => setProductId('')} className="text-xs underline text-slate-500">เปลี่ยน</button>
            </div>
            <label className="block">
              Lot No. <span className="text-red-500">*</span>
              <input value={lotNo} onChange={(e) => setLotNo(e.target.value)} className="mt-0.5 w-full border border-slate-300 rounded px-2 py-1.5" />
            </label>
            <label className="block">
              วันหมดอายุ <span className="text-red-500">*</span>
              <input type="date" min={todayISO()} value={expDate} onChange={(e) => setExpDate(e.target.value)} className="mt-0.5 w-full border border-slate-300 rounded px-2 py-1.5" />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                จำนวน ({product.baseUnit}) <span className="text-red-500">*</span>
                <input type="number" min={1} value={qty || ''} onChange={(e) => setQty(Number(e.target.value) || 0)} className="mt-0.5 w-full border border-slate-300 rounded px-2 py-1.5" />
              </label>
              <label className="block">
                ทุน/หน่วย (฿)
                <input type="number" min={0} step="0.01" value={unitCost || ''} onChange={(e) => setUnitCost(Number(e.target.value) || 0)} className="mt-0.5 w-full border border-slate-300 rounded px-2 py-1.5" />
              </label>
            </div>
          </div>
        )}

        {done && <div className="mt-3 text-sm text-emerald-700 bg-emerald-50 rounded p-2">✅ {done}</div>}

        <div className="mt-4 flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 rounded-lg border border-slate-300 hover:bg-slate-50">ปิด</button>
          <button onClick={save} disabled={!valid} className="px-6 py-2 rounded-lg bg-teal-600 text-white font-semibold hover:bg-teal-700 disabled:opacity-40">
            บันทึกรับของ
          </button>
        </div>
      </div>
    </div>
  )
}
