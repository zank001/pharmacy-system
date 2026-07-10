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
}

export interface Lot {
  id: string
  productId: string
  lotNo: string
  expDate: string // ISO yyyy-mm-dd
  unitCost: number
  qtyOnHand: number
}

export type MovementType = 'RECEIVE' | 'SALE' | 'ADJUST' | 'DISPOSE'

export interface InventoryMovement {
  id: string
  productId: string
  lotId: string
  movementType: MovementType
  qty: number // บวก = เข้า / ลบ = ออก
  reason?: string
  movedAt: string // ISO datetime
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
  receiptCounter: { period: string; lastNo: number } // per เดือน (YYYYMM ค.ศ.)
  settings: Settings
}
