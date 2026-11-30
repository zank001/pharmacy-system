import { useRef, useState } from 'react'
import type { AppState, Settings } from '../types'
import { exportJson, importJson, resetToSeed, updateSettings } from '../store'

const FIELDS: { key: keyof Settings; label: string; type?: 'number' }[] = [
  { key: 'storeName', label: 'ชื่อร้าน' },
  { key: 'storeAddress', label: 'ที่อยู่' },
  { key: 'storePhone', label: 'โทรศัพท์' },
  { key: 'licenseNo', label: 'เลขที่ใบอนุญาตขายยา (ข.ย.5)' },
  { key: 'branchCode', label: 'รหัสสาขา (ประกอบเลขใบเสร็จ)' },
  { key: 'pharmacistName', label: 'ชื่อเภสัชกรผู้มีหน้าที่ปฏิบัติการ' },
  { key: 'pharmacistLicenseNo', label: 'เลขที่ใบประกอบวิชาชีพ' },
  { key: 'expiryWarnDays', label: 'เตือนยาใกล้หมดอายุล่วงหน้า (วัน)', type: 'number' },
  { key: 'lowStockMin', label: 'จุดสั่งซื้อเริ่มต้น (ใช้กับสินค้าที่ไม่ได้ตั้งรายตัว)', type: 'number' },
]

export default function SettingsView({ app }: { app: AppState }) {
  const [form, setForm] = useState<Settings>({ ...app.settings })
  const [saved, setSaved] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  function save() {
    updateSettings(form)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  function download() {
    const blob = new Blob([exportJson()], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `pharmacy-pos-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  async function upload(file: File) {
    const err = importJson(await file.text())
    if (err) alert(err)
    else location.reload()
  }

  return (
    <div className="grid md:grid-cols-2 gap-3 max-w-4xl">
      <section className="bg-white rounded-lg shadow-sm p-4">
        <h2 className="font-semibold">ข้อมูลร้านและเกณฑ์แจ้งเตือน</h2>
        <div className="mt-2 space-y-2">
          {FIELDS.map((f) => (
            <label key={f.key} className="block text-sm">
              {f.label}
              <input
                type={f.type ?? 'text'}
                value={form[f.key] as string | number}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, [f.key]: f.type === 'number' ? Number(e.target.value) || 0 : e.target.value }))
                }
                className="mt-0.5 w-full border border-slate-300 rounded px-2 py-1.5"
              />
            </label>
          ))}
        </div>
        <button onClick={save} className="mt-3 px-6 py-2 rounded-lg bg-teal-600 text-white font-semibold hover:bg-teal-700">
          บันทึกการตั้งค่า
        </button>
        {saved && <span className="ml-2 text-sm text-emerald-600">✅ บันทึกแล้ว</span>}
      </section>

      <section className="bg-white rounded-lg shadow-sm p-4">
        <h2 className="font-semibold">ข้อมูล (localStorage)</h2>
        <p className="text-sm text-slate-500 mt-1">
          ข้อมูลทั้งหมดอยู่ในเบราว์เซอร์เครื่องนี้เท่านั้น — เดโมนี้ใช้ทดลอง UX ไม่ใช่ระบบเก็บข้อมูลถาวร
          ควร export JSON เก็บไว้เป็นระยะระหว่างทดลองใช้
        </p>
        <div className="mt-3 flex flex-col gap-2">
          <button onClick={download} className="px-4 py-2 rounded-lg border border-teal-600 text-teal-700 hover:bg-teal-50 text-left">
            ⬇️ Export ข้อมูลทั้งหมด (JSON)
          </button>
          <button onClick={() => fileRef.current?.click()} className="px-4 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-left">
            ⬆️ Import จากไฟล์ JSON
          </button>
          <input ref={fileRef} type="file" accept=".json" hidden onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
          <button
            onClick={() => {
              if (confirm('ล้างข้อมูลทั้งหมดแล้วกลับไปใช้ข้อมูลตัวอย่าง?')) {
                resetToSeed()
                location.reload()
              }
            }}
            className="px-4 py-2 rounded-lg border border-red-300 text-red-600 hover:bg-red-50 text-left"
          >
            🗑️ ล้างข้อมูล → กลับไปใช้ seed ตัวอย่าง
          </button>
        </div>
        <div className="mt-4 text-xs text-slate-400">
          <div className="font-semibold text-slate-500">Hotkeys</div>
          F2 = ไปช่องค้นหาขาย · F6 = คลังสินค้า · F7 = จัดซื้อ · F8 = ชำระเงิน · Esc = ปิดหน้าต่าง
        </div>
      </section>
    </div>
  )
}
