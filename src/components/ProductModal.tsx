import { useState } from 'react'
import type { AppState, LegalCategory, Product } from '../types'
import { saveProduct } from '../store'
import { LEGAL_LABEL, uid } from '../utils'

const inputCls = 'mt-0.5 w-full border border-slate-300 rounded px-2 py-1.5'

/** เพิ่ม/แก้ไขทะเบียนสินค้า (master data) รวมจุดสั่งซื้อและผู้จำหน่ายหลัก */
export default function ProductModal({ app, product, onClose }: { app: AppState; product?: Product; onClose: () => void }) {
  const [form, setForm] = useState<Product>(
    product ?? { id: uid(), sku: '', name: '', genericName: '', isDrug: true, legalCategory: 'NON_DANGEROUS', baseUnit: 'เม็ด', sellingPrice: 0, barcode: '', defaultLabelInstruction: '' },
  )
  const [error, setError] = useState('')
  const set = (p: Partial<Product>) => setForm((prev) => ({ ...prev, ...p }))
  const num = (v: string) => (v === '' ? undefined : Math.max(0, Number(v) || 0))

  function save() {
    const err = saveProduct({ ...form, sku: form.sku.trim(), name: form.name.trim(), barcode: form.barcode.trim() })
    if (err) return setError(err)
    onClose()
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-40 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[92vh] overflow-auto p-5">
        <h3 className="font-bold text-lg">{product ? `แก้ไขสินค้า — ${product.name}` : 'เพิ่มสินค้าใหม่'}</h3>
        <div className="mt-2 grid sm:grid-cols-2 gap-2 text-sm">
          <label>SKU <span className="text-red-500">*</span><input value={form.sku} onChange={(e) => set({ sku: e.target.value })} className={inputCls} /></label>
          <label>บาร์โค้ด<input value={form.barcode} onChange={(e) => set({ barcode: e.target.value })} className={inputCls} /></label>
          <label>ชื่อการค้า <span className="text-red-500">*</span><input value={form.name} onChange={(e) => set({ name: e.target.value })} className={inputCls} /></label>
          <label>ชื่อสามัญ (generic) + ความแรง<input value={form.genericName} onChange={(e) => set({ genericName: e.target.value })} className={inputCls} /></label>
          <label>
            ประเภทตามกฎหมาย
            <select value={form.legalCategory} onChange={(e) => set({ legalCategory: e.target.value as LegalCategory })} className={inputCls}>
              {Object.entries(LEGAL_LABEL).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2 sm:mt-5">
            <input type="checkbox" checked={form.isDrug} onChange={(e) => set({ isDrug: e.target.checked })} /> เป็นยา (พิมพ์ฉลากยา)
          </label>
          <label>หน่วยนับ <span className="text-red-500">*</span><input value={form.baseUnit} onChange={(e) => set({ baseUnit: e.target.value })} className={inputCls} /></label>
          <label>ราคาขาย/หน่วย (฿)<input type="number" min={0} step="0.01" value={form.sellingPrice} onChange={(e) => set({ sellingPrice: Number(e.target.value) || 0 })} className={inputCls} /></label>
          <label className="sm:col-span-2">วิธีใช้บนฉลาก (ค่าเริ่มต้น)<input value={form.defaultLabelInstruction} onChange={(e) => set({ defaultLabelInstruction: e.target.value })} className={inputCls} /></label>
          <label className="sm:col-span-2">คำเตือน<input value={form.warningText ?? ''} onChange={(e) => set({ warningText: e.target.value || undefined })} className={inputCls} /></label>
        </div>

        <h4 className="font-semibold mt-4 text-sm">การสั่งซื้อ</h4>
        <div className="mt-1 grid sm:grid-cols-3 gap-2 text-sm">
          <label>
            จุดสั่งซื้อ ({form.baseUnit})
            <input type="number" min={0} value={form.reorderPoint ?? ''} placeholder={`ใช้ค่าร้าน: ${app.settings.lowStockMin}`} onChange={(e) => set({ reorderPoint: num(e.target.value) })} className={inputCls} />
          </label>
          <label>
            จำนวนสั่งต่อครั้ง
            <input type="number" min={0} value={form.reorderQty ?? ''} placeholder="2 เท่าของจุดสั่งซื้อ" onChange={(e) => set({ reorderQty: num(e.target.value) })} className={inputCls} />
          </label>
          <label>
            ผู้จำหน่ายหลัก
            <select value={form.preferredSupplierId ?? ''} onChange={(e) => set({ preferredSupplierId: e.target.value || undefined })} className={inputCls}>
              <option value="">— ไม่ระบุ —</option>
              {app.suppliers.filter((s) => s.active || s.id === form.preferredSupplierId).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
        </div>

        {error && <div className="mt-3 text-sm text-red-700 bg-red-50 rounded p-2">⚠️ {error}</div>}
        <div className="mt-4 flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 rounded-lg border border-slate-300 hover:bg-slate-50">ยกเลิก</button>
          <button onClick={save} className="px-6 py-2 rounded-lg bg-teal-600 text-white font-semibold hover:bg-teal-700">บันทึก</button>
        </div>
      </div>
    </div>
  )
}
