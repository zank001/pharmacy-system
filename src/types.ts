// ชื่อ field ตั้งให้ล้อกับตารางใน docs/02-database-schema.md เพื่อให้ย้ายขึ้น backend (Phase 1) ได้ตรง ๆ

export type LegalCategory = 'HOUSEHOLD' | 'NON_DANGEROUS' | 'DANGEROUS' | 'SPECIAL_CONTROL'

export interface Product {
  id: string
  sku: string
  name: string // ชื่อการค้า
  genericName: string
  isDrug: boolean
  legalCategory: LegalCategory
  baseUnit: string // เม็ด/แคปซูล/ขวด/หลอด/ซอง
  sellingPrice: number
  barcode: string
  defaultLabelInstruction: string
  warningText?: string
  // reorder_rules (ล้อ docs/02 — Phase 0 เก็บไว้กับ product เพราะมีสาขาเดียว)
  reorderPoint?: number // คงเหลือขายได้ + ค้างรับ <= ค่านี้ → เข้าคิวแนะนำสั่งซื้อ (ไม่ตั้ง = ใช้เกณฑ์สต็อกต่ำของร้าน)
  reorderQty?: number // จำนวนที่เสนอสั่งต่อครั้ง
  preferredSupplierId?: string
}

export interface Lot {
  id: string
  productId: string
  lotNo: string
  expDate: string // ISO yyyy-mm-dd
  unitCost: number
  qtyOnHand: number
  supplierId?: string
}

export type MovementType = 'RECEIVE' | 'SALE' | 'ADJUST' | 'DISPOSE'

export interface InventoryMovement {
  id: string
  productId: string
  lotId: string
  movementType: MovementType
  qty: number // บวก = เข้า / ลบ = ออก
  reason?: string
  refNo?: string // เลขเอกสารอ้างอิง: เลขบิลขาย / เลขใบรับของ
  movedAt: string // ISO datetime
}

// ---------- จัดซื้อ (suppliers / purchase_orders / goods_receipts) ----------

export interface Supplier {
  id: string
  code: string
  name: string
  contactName: string
  phone: string
  address: string
  taxId: string
  licenseNo: string // เลขใบอนุญาตผลิต/นำเข้า/ขายส่งยา ของผู้จำหน่าย
  paymentTermDays: number
  active: boolean
}

// DRAFT → ORDERED → PARTIAL → RECEIVED · CLOSED = ปิดรับทั้งที่ของไม่ครบ · CANCELLED = ยกเลิกก่อนรับของ
export type PoStatus = 'DRAFT' | 'ORDERED' | 'PARTIAL' | 'RECEIVED' | 'CLOSED' | 'CANCELLED'

export interface PurchaseOrderItem {
  id: string
  productId: string
  qtyOrdered: number
  unitCost: number
  qtyReceived: number
}

export interface PurchaseOrder {
  id: string
  poNo: string
  supplierId: string
  status: PoStatus
  items: PurchaseOrderItem[]
  note: string
  expectedDate: string // ISO yyyy-mm-dd หรือ ''
  createdAt: string
  orderedAt?: string
  closeReason?: string
}

export interface GoodsReceiptItem {
  productId: string
  poItemId?: string
  lotId: string
  lotNo: string
  expDate: string
  qty: number
  unitCost: number
}

export interface GoodsReceipt {
  id: string
  grnNo: string
  purchaseOrderId?: string // ไม่มี = รับตรงไม่มี PO
  supplierId: string
  invoiceNo: string // เลขใบกำกับ/ใบส่งของของผู้จำหน่าย
  items: GoodsReceiptItem[]
  total: number
  receivedAt: string
}

export interface DocCounter {
  period: string
  lastNo: number
}

export interface CartLine {
  productId: string
  qty: number
  unitPrice: number
  labelInstruction: string
}

export interface SaleItem {
  productId: string
  lotId: string
  lotNo: string
  qty: number
  unitPrice: number
  lineTotal: number
  labelInstruction: string
}

export type PaymentMethod = 'CASH' | 'TRANSFER' | 'PROMPTPAY'

export interface Sale {
  id: string
  receiptNo: string
  status: 'COMPLETED' | 'VOIDED'
  items: SaleItem[]
  subtotal: number
  billDiscount: number
  total: number
  paymentMethod: PaymentMethod
  amountReceived: number
  changeAmount: number
  soldAt: string // ISO datetime
  voidReason?: string
}

export interface Settings {
  storeName: string
  storeAddress: string
  storePhone: string
  licenseNo: string // เลขที่ใบอนุญาต ขย.5
  branchCode: string // ใช้ประกอบเลขใบเสร็จ
  pharmacistName: string
  pharmacistLicenseNo: string
  expiryWarnDays: number // เตือนยาใกล้หมดอายุภายใน N วัน
  lowStockMin: number // คงเหลือรวมต่อสินค้า < ค่านี้ = สต็อกต่ำ
}

export interface AppState {
  products: Product[]
  lots: Lot[]
  movements: InventoryMovement[]
  sales: Sale[]
  receiptCounter: DocCounter // per เดือน (YYYYMM ค.ศ.)
  suppliers: Supplier[]
  purchaseOrders: PurchaseOrder[]
  goodsReceipts: GoodsReceipt[]
  poCounter: DocCounter
  grnCounter: DocCounter
  settings: Settings
}
