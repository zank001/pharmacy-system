const THAI_MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.']

export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10)
}

/** แสดงวันที่แบบไทย พ.ศ. เช่น 10 ก.ค. 2569 */
export function thaiDate(iso: string): string {
  if (!iso) return '-'
  const d = new Date(iso.length === 10 ? iso + 'T00:00:00' : iso)
  return `${d.getDate()} ${THAI_MONTHS[d.getMonth()]} ${d.getFullYear() + 543}`
}

export function thaiDateTime(iso: string): string {
  const d = new Date(iso)
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${thaiDate(iso)} ${hh}:${mm} น.`
}

/** จำนวนเงินบาท เช่น 1,234.50 */
export function baht(n: number): string {
  return n.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/** จำนวนวันจากวันนี้ถึงวันหมดอายุ (ติดลบ = หมดอายุแล้ว) */
export function daysUntil(expDate: string): number {
  const today = new Date(todayISO() + 'T00:00:00')
  const exp = new Date(expDate + 'T00:00:00')
  return Math.round((exp.getTime() - today.getTime()) / 86400000)
}

/** งวดเลขใบเสร็จ 'YYYYMM' (ค.ศ.) ตามเวลาเครื่อง */
export function currentPeriod(): string {
  const d = new Date()
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`
}

export const LEGAL_LABEL: Record<string, { label: string; cls: string }> = {
  HOUSEHOLD: { label: 'ยาสามัญประจำบ้าน', cls: 'bg-emerald-100 text-emerald-700' },
  NON_DANGEROUS: { label: 'ยาแผนปัจจุบัน', cls: 'bg-sky-100 text-sky-700' },
  DANGEROUS: { label: 'ยาอันตราย — เภสัชกรส่งมอบ', cls: 'bg-amber-100 text-amber-800' },
  SPECIAL_CONTROL: { label: 'ยาควบคุมพิเศษ — ต้องมีใบสั่งยา', cls: 'bg-red-100 text-red-700' },
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100
}

export const PO_STATUS: Record<string, { label: string; cls: string }> = {
  DRAFT: { label: 'ร่าง', cls: 'bg-slate-100 text-slate-600' },
  ORDERED: { label: 'สั่งแล้ว รอรับของ', cls: 'bg-sky-100 text-sky-700' },
  PARTIAL: { label: 'รับบางส่วน', cls: 'bg-amber-100 text-amber-800' },
  RECEIVED: { label: 'รับครบแล้ว', cls: 'bg-emerald-100 text-emerald-700' },
  CLOSED: { label: 'ปิดรับ (ไม่ครบ)', cls: 'bg-slate-200 text-slate-700' },
  CANCELLED: { label: 'ยกเลิก', cls: 'bg-red-100 text-red-700' },
}

export const MOVEMENT_LABEL: Record<string, string> = {
  RECEIVE: 'รับเข้า',
  SALE: 'ขาย',
  ADJUST: 'ปรับยอด',
  DISPOSE: 'ตัดจำหน่าย',
}

/** ค้นหาสินค้าด้วยชื่อ / generic / SKU / บาร์โค้ด */
export function matchProduct(p: { name: string; genericName: string; sku: string; barcode: string }, query: string): boolean {
  const q = query.trim().toLowerCase()
  return !q || p.name.toLowerCase().includes(q) || p.genericName.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || p.barcode === q
}
