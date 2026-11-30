import { useState } from 'react'
import type { AppState, Supplier } from '../types'
import { saveSupplier } from '../store'
import { uid } from '../utils'

const inputCls = 'mt-0.5 w-full border border-slate-300 rounded px-2 py-1.5'

export default function SupplierModal({ app, supplier, onClose }: { app: AppState; supplier?: Supplier; onClose: () => void }) {
  const [form, setForm] = useState<Supplier>(
    supplier ?? {
      id: uid(),
      code: `SUP-${String(app.suppliers.length + 1).padStart(3, '0')}`,
      name: '',
      contactName: '',
      phone: '',
      address: '',
      taxId: '',
      licenseNo: '',
      paymentTermDays: 0,
      active: true,
    },
  )
  const [error, setError] = useState('')
  const set = (p: Partial<Supplier>) => setForm((prev) => ({ ...prev, ...p }))

  function save() {
    const err = saveSupplier({ ...form, name: form.name.trim(), code: form.code.trim() })
    if (err) return setError(err)
    onClose()
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-40 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-xl p-5">
        <h3 className="font-bold text-lg">{supplier ? 'แก้ไขผู้จำหน่าย' : 'เพิ่มผู้จำหน่าย'}</h3>
        <div className="mt-2 grid sm:grid-cols-2 gap-2 text-sm">
          <label>รหัส<input value={form.code} onChange={(e) => set({ code: e.target.value })} className={inputCls} /></label>
          <label>ชื่อผู้จำหน่าย <span className="text-red-500">*</span><input autoFocus value={form.name} onChange={(e) => set({ name: e.target.value })} className={inputCls} /></label>
          <label>ผู้ติดต่อ<input value={form.contactName} onChange={(e) => set({ contactName: e.target.value })} className={inputCls} /></label>
          <label>โทรศัพท์<input value={form.phone} onChange={(e) => set({ phone: e.target.value })} className={inputCls} /></label>
          <label className="sm:col-span-2">ที่อยู่<input value={form.address} onChange={(e) => set({ address: e.target.value })} className={inputCls} /></label>
          <label>เลขประจำตัวผู้เสียภาษี<input value={form.taxId} onChange={(e) => set({ taxId: e.target.value })} className={inputCls} /></label>
          <label>เลขใบอนุญาต (ผลิต/นำเข้า/ขายส่งยา)<input value={form.licenseNo} onChange={(e) => set({ licenseNo: e.target.value })} className={inputCls} /></label>
          <label>เครดิต (วัน)<input type="number" min={0} value={form.paymentTermDays} onChange={(e) => set({ paymentTermDays: Number(e.target.value) || 0 })} className={inputCls} /></label>
          <label className="flex items-center gap-2 sm:mt-5"><input type="checkbox" checked={form.active} onChange={(e) => set({ active: e.target.checked })} /> ใช้งานอยู่</label>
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
