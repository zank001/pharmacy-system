import { useSyncExternalStore } from 'react'
import type {
  AppState,
  CartLine,
  DocCounter,
  GoodsReceipt,
  GoodsReceiptItem,
  InventoryMovement,
  Lot,
  PaymentMethod,
  Product,
  PurchaseOrder,
  PurchaseOrderItem,
  Sale,
  SaleItem,
  Settings,
  Supplier,
} from './types'
import { SEED_LOTS, SEED_PRODUCTS, SEED_SETTINGS, SEED_SUPPLIERS } from './seed'
import { allocateFefo } from './lib/fefo'
import { currentPeriod, round2, todayISO, uid } from './utils'

const STORAGE_KEY = 'pharmacy-pos-v1'

function freshState(): AppState {
  return {
    products: structuredClone(SEED_PRODUCTS),
    lots: structuredClone(SEED_LOTS),
    movements: [],
    sales: [],
    receiptCounter: { period: currentPeriod(), lastNo: 0 },
    suppliers: structuredClone(SEED_SUPPLIERS),
    purchaseOrders: [],
    goodsReceipts: [],
    poCounter: { period: currentPeriod(), lastNo: 0 },
    grnCounter: { period: currentPeriod(), lastNo: 0 },
    settings: structuredClone(SEED_SETTINGS),
  }
}

function load(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as AppState
      // เผื่อ state เก่าขาด field ใหม่
      return { ...freshState(), ...parsed, settings: { ...SEED_SETTINGS, ...parsed.settings } }
    }
  } catch {
    /* state เสีย → เริ่มใหม่จาก seed */
  }
  return freshState()
}

let state: AppState = load()
const listeners = new Set<() => void>()

function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

function emit() {
  persist()
  listeners.forEach((fn) => fn())
}

export function useAppState(): AppState {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    () => state,
  )
}

// ---------- Actions ----------

function nextDocNo(prefix: string, counter: DocCounter): { docNo: string; counter: DocCounter } {
  const period = currentPeriod()
  const no = (counter.period === period ? counter.lastNo : 0) + 1
  return { docNo: `${prefix}-${state.settings.branchCode}-${period}-${String(no).padStart(4, '0')}`, counter: { period, lastNo: no } }
}

export interface ReceiveLine {
  productId: string
  poItemId?: string
  lotNo: string
  expDate: string
  qty: number
  unitCost: number
}

/**
 * รับของเข้าคลัง 1 ครั้ง = ธุรกรรมเดียว (ล้อ docs/02): lots → goods_receipt → movements (RECEIVE) → อัปเดต PO
 * ไม่มี purchaseOrderId = รับตรงไม่มี PO
 */
export function receiveGoods(input: { supplierId: string; purchaseOrderId?: string; invoiceNo: string; lines: ReceiveLine[] }): GoodsReceipt | { error: string } {
  const lines = input.lines.filter((l) => l.qty > 0)
  if (!state.suppliers.some((s) => s.id === input.supplierId)) return { error: 'ต้องเลือกผู้จำหน่าย' }
  if (lines.length === 0) return { error: 'ยังไม่มีรายการรับของ' }
  const nameOf = (id: string) => state.products.find((p) => p.id === id)?.name ?? id
  for (const l of lines) {
    if (!l.lotNo.trim()) return { error: `${nameOf(l.productId)}: ต้องระบุ Lot No.` }
    if (!(l.expDate > todayISO())) return { error: `${nameOf(l.productId)}: วันหมดอายุต้องเป็นวันในอนาคต` }
    if (l.unitCost < 0) return { error: `${nameOf(l.productId)}: ทุนติดลบไม่ได้` }
  }

  const po = input.purchaseOrderId ? state.purchaseOrders.find((p) => p.id === input.purchaseOrderId) : undefined
  let poItems: PurchaseOrderItem[] = po ? po.items : []
  if (input.purchaseOrderId) {
    if (!po || (po.status !== 'ORDERED' && po.status !== 'PARTIAL')) return { error: 'ใบสั่งซื้อนี้ไม่อยู่ในสถานะรอรับของ' }
    for (const l of lines) {
      const item = poItems.find((i) => i.id === l.poItemId)
      if (!item || item.productId !== l.productId) return { error: `${nameOf(l.productId)}: ไม่อยู่ในใบสั่งซื้อ` }
      if (item.qtyReceived + l.qty > item.qtyOrdered) return { error: `${nameOf(l.productId)}: รับเกินจำนวนที่สั่ง (ของแถม/ส่งเกินให้รับแยกแบบไม่มี PO)` }
      poItems = poItems.map((i) => (i.id === item.id ? { ...i, qtyReceived: i.qtyReceived + l.qty } : i))
    }
  }

  const { docNo: grnNo, counter: grnCounter } = nextDocNo('GR', state.grnCounter)
  const receivedAt = new Date().toISOString()
  let lots = state.lots
  const items: GoodsReceiptItem[] = []
  const movements: InventoryMovement[] = []
  for (const l of lines) {
    const lotNo = l.lotNo.trim()
    const existing = lots.find((x) => x.productId === l.productId && x.lotNo === lotNo && x.expDate === l.expDate)
    let lot: Lot
    if (existing) {
      // lot เดิมรับซ้ำ → ทุนถัวเฉลี่ยถ่วงน้ำหนัก
      const qty = existing.qtyOnHand + l.qty
      const unitCost = Math.round(((existing.qtyOnHand * existing.unitCost + l.qty * l.unitCost) / qty) * 10000) / 10000
      lot = { ...existing, qtyOnHand: qty, unitCost }
      lots = lots.map((x) => (x.id === existing.id ? lot : x))
    } else {
      lot = { id: uid(), productId: l.productId, lotNo, expDate: l.expDate, unitCost: l.unitCost, qtyOnHand: l.qty, supplierId: input.supplierId }
      lots = [...lots, lot]
    }
    items.push({ productId: l.productId, poItemId: l.poItemId, lotId: lot.id, lotNo, expDate: l.expDate, qty: l.qty, unitCost: l.unitCost })
    movements.push({ id: uid(), productId: l.productId, lotId: lot.id, movementType: 'RECEIVE', qty: l.qty, refNo: grnNo, movedAt: receivedAt })
  }

  const grn: GoodsReceipt = {
    id: uid(),
    grnNo,
    purchaseOrderId: po?.id,
    supplierId: input.supplierId,
    invoiceNo: input.invoiceNo.trim(),
    items,
    total: round2(items.reduce((s, i) => s + i.qty * i.unitCost, 0)),
    receivedAt,
  }
  const purchaseOrders = po
    ? state.purchaseOrders.map((p) =>
        p.id === po.id
          ? { ...p, items: poItems, status: poItems.every((i) => i.qtyReceived >= i.qtyOrdered) ? ('RECEIVED' as const) : ('PARTIAL' as const) }
          : p,
      )
    : state.purchaseOrders
  state = { ...state, lots, purchaseOrders, goodsReceipts: [...state.goodsReceipts, grn], movements: [...state.movements, ...movements], grnCounter }
  emit()
  return grn
}

// ---------- ใบสั่งซื้อ (PO) ----------

export interface PoDraftInput {
  supplierId: string
  note: string
  expectedDate: string
  items: { productId: string; qtyOrdered: number; unitCost: number }[]
}

/** สร้าง (id ว่าง) หรือแก้ไข PO — แก้ได้เฉพาะสถานะ DRAFT */
export function savePurchaseOrder(id: string | null, input: PoDraftInput): PurchaseOrder | { error: string } {
  if (!state.suppliers.some((s) => s.id === input.supplierId)) return { error: 'ต้องเลือกผู้จำหน่าย' }
  const lines = input.items.filter((i) => i.qtyOrdered > 0)
  if (lines.length === 0) return { error: 'ต้องมีรายการสั่งซื้ออย่างน้อย 1 รายการ' }
  if (new Set(lines.map((i) => i.productId)).size !== lines.length) return { error: 'มีสินค้าซ้ำในใบสั่งซื้อ' }
  const items: PurchaseOrderItem[] = lines.map((i) => ({ id: uid(), productId: i.productId, qtyOrdered: i.qtyOrdered, unitCost: i.unitCost, qtyReceived: 0 }))

  if (id) {
    const existing = state.purchaseOrders.find((p) => p.id === id)
    if (!existing || existing.status !== 'DRAFT') return { error: 'แก้ไขได้เฉพาะใบสั่งซื้อสถานะร่าง' }
    const po: PurchaseOrder = { ...existing, supplierId: input.supplierId, note: input.note, expectedDate: input.expectedDate, items }
    state = { ...state, purchaseOrders: state.purchaseOrders.map((p) => (p.id === id ? po : p)) }
    emit()
    return po
  }
  const { docNo, counter } = nextDocNo('PO', state.poCounter)
  const po: PurchaseOrder = {
    id: uid(),
    poNo: docNo,
    supplierId: input.supplierId,
    status: 'DRAFT',
    items,
    note: input.note,
    expectedDate: input.expectedDate,
    createdAt: new Date().toISOString(),
  }
  state = { ...state, purchaseOrders: [...state.purchaseOrders, po], poCounter: counter }
  emit()
  return po
}

function patchPo(id: string, from: PurchaseOrder['status'][], patch: Partial<PurchaseOrder>): boolean {
  const po = state.purchaseOrders.find((p) => p.id === id)
  if (!po || !from.includes(po.status)) return false
  state = { ...state, purchaseOrders: state.purchaseOrders.map((p) => (p.id === id ? { ...p, ...patch } : p)) }
  emit()
  return true
}

/** ยืนยันสั่งซื้อ: DRAFT → ORDERED (หลังจากนี้แก้รายการไม่ได้) */
export function confirmPurchaseOrder(id: string) {
  return patchPo(id, ['DRAFT'], { status: 'ORDERED', orderedAt: new Date().toISOString() })
}

/** ยกเลิก PO ที่ยังไม่ได้รับของเลย */
export function cancelPurchaseOrder(id: string, reason: string) {
  return patchPo(id, ['DRAFT', 'ORDERED'], { status: 'CANCELLED', closeReason: reason })
}

/** ปิดรับ PO ที่รับมาบางส่วนแล้วผู้จำหน่ายไม่ส่งส่วนที่เหลือ */
export function closePurchaseOrder(id: string, reason: string) {
  return patchPo(id, ['PARTIAL'], { status: 'CLOSED', closeReason: reason })
}

// ---------- Master data ----------

export function saveSupplier(supplier: Supplier): string | null {
  if (!supplier.name.trim()) return 'ต้องระบุชื่อผู้จำหน่าย'
  if (state.suppliers.some((s) => s.id !== supplier.id && s.code === supplier.code)) return 'รหัสผู้จำหน่ายซ้ำ'
  const exists = state.suppliers.some((s) => s.id === supplier.id)
  state = { ...state, suppliers: exists ? state.suppliers.map((s) => (s.id === supplier.id ? supplier : s)) : [...state.suppliers, supplier] }
  emit()
  return null
}

export function saveProduct(product: Product): string | null {
  if (!product.sku.trim() || !product.name.trim()) return 'ต้องระบุ SKU และชื่อสินค้า'
  if (!product.baseUnit.trim()) return 'ต้องระบุหน่วยนับ'
  if (product.sellingPrice < 0) return 'ราคาขายติดลบไม่ได้'
  if (state.products.some((p) => p.id !== product.id && p.sku.toLowerCase() === product.sku.toLowerCase())) return 'SKU ซ้ำกับสินค้าอื่น'
  if (product.barcode && state.products.some((p) => p.id !== product.id && p.barcode === product.barcode)) return 'บาร์โค้ดซ้ำกับสินค้าอื่น'
  const exists = state.products.some((p) => p.id === product.id)
  state = { ...state, products: exists ? state.products.map((p) => (p.id === product.id ? product : p)) : [...state.products, product] }
  emit()
  return null
}

/** ตัดจำหน่ายทั้ง lot (หมดอายุ/เสื่อมสภาพ/ชำรุด) — บันทึกเป็น movement DISPOSE ไม่ลบ lot */
export function disposeLot(lotId: string, reason: string) {
  const lot = state.lots.find((l) => l.id === lotId)
  if (!lot || lot.qtyOnHand <= 0) return
  const movement: InventoryMovement = {
    id: uid(),
    productId: lot.productId,
    lotId,
    movementType: 'DISPOSE',
    qty: -lot.qtyOnHand,
    reason,
    movedAt: new Date().toISOString(),
  }
  state = {
    ...state,
    lots: state.lots.map((l) => (l.id === lotId ? { ...l, qtyOnHand: 0 } : l)),
    movements: [...state.movements, movement],
  }
  emit()
}

export function adjustLot(lotId: string, newQty: number, reason: string) {
  const lot = state.lots.find((l) => l.id === lotId)
  if (!lot) return
  const diff = newQty - lot.qtyOnHand
  if (diff === 0) return
  const movement: InventoryMovement = {
    id: uid(),
    productId: lot.productId,
    lotId,
    movementType: 'ADJUST',
    qty: diff,
    reason,
    movedAt: new Date().toISOString(),
  }
  state = {
    ...state,
    lots: state.lots.map((l) => (l.id === lotId ? { ...l, qtyOnHand: newQty } : l)),
    movements: [...state.movements, movement],
  }
  emit()
}

function nextReceiptNo(): { receiptNo: string; counter: AppState['receiptCounter'] } {
  const period = currentPeriod()
  const lastNo = state.receiptCounter.period === period ? state.receiptCounter.lastNo : 0
  const no = lastNo + 1
  return {
    receiptNo: `${state.settings.branchCode}-${period}-${String(no).padStart(6, '0')}`,
    counter: { period, lastNo: no },
  }
}

/** ปิดการขาย: FEFO ตัด lot → movements → บันทึกบิล — 1 บิลจบใน action เดียว (ล้อ transaction ของ Phase 1) */
export function commitSale(cart: CartLine[], billDiscount: number, paymentMethod: PaymentMethod, amountReceived: number): Sale | { error: string } {
  const items: SaleItem[] = []
  let lots = state.lots

  for (const line of cart) {
    const { picks, shortage } = allocateFefo(lots, line.productId, line.qty)
    if (shortage > 0) {
      const p = state.products.find((x) => x.id === line.productId)
      return { error: `สต็อกไม่พอ: ${p?.name ?? line.productId} ขาด ${shortage} ${p?.baseUnit ?? ''}` }
    }
    for (const pick of picks) {
      items.push({
        productId: line.productId,
        lotId: pick.lotId,
        lotNo: pick.lotNo,
        qty: pick.qty,
        unitPrice: line.unitPrice,
        lineTotal: Math.round(pick.qty * line.unitPrice * 100) / 100,
        labelInstruction: line.labelInstruction,
      })
      lots = lots.map((l) => (l.id === pick.lotId ? { ...l, qtyOnHand: l.qtyOnHand - pick.qty } : l))
    }
  }

  const subtotal = Math.round(items.reduce((s, i) => s + i.lineTotal, 0) * 100) / 100
  const total = Math.round((subtotal - billDiscount) * 100) / 100
  if (total < 0) return { error: 'ส่วนลดมากกว่ายอดบิล' }
  if (paymentMethod === 'CASH' && amountReceived < total) return { error: 'รับเงินน้อยกว่ายอดที่ต้องชำระ' }

  const { receiptNo, counter } = nextReceiptNo()
  const soldAt = new Date().toISOString()
  const sale: Sale = {
    id: uid(),
    receiptNo,
    status: 'COMPLETED',
    items,
    subtotal,
    billDiscount,
    total,
    paymentMethod,
    amountReceived: paymentMethod === 'CASH' ? amountReceived : total,
    changeAmount: paymentMethod === 'CASH' ? Math.round((amountReceived - total) * 100) / 100 : 0,
    soldAt,
  }
  const movements: InventoryMovement[] = items.map((i) => ({
    id: uid(),
    productId: i.productId,
    lotId: i.lotId,
    movementType: 'SALE' as const,
    qty: -i.qty,
    refNo: sale.receiptNo,
    movedAt: soldAt,
  }))

  state = { ...state, lots, sales: [...state.sales, sale], movements: [...state.movements, ...movements], receiptCounter: counter }
  emit()
  return sale
}

export function voidSale(saleId: string, reason: string) {
  const sale = state.sales.find((s) => s.id === saleId)
  if (!sale || sale.status === 'VOIDED') return
  // คืนสต็อกเข้า lot เดิม + movement ปรับคืน (append-only — ไม่ลบบิล)
  let lots = state.lots
  const movements: InventoryMovement[] = []
  for (const item of sale.items) {
    const lot = lots.find((l) => l.id === item.lotId)
    if (lot) lots = lots.map((l) => (l.id === item.lotId ? { ...l, qtyOnHand: l.qtyOnHand + item.qty } : l))
    movements.push({
      id: uid(),
      productId: item.productId,
      lotId: item.lotId,
      movementType: 'ADJUST',
      qty: item.qty,
      reason: `ยกเลิกบิล: ${reason}`,
      refNo: sale.receiptNo,
      movedAt: new Date().toISOString(),
    })
  }
  state = {
    ...state,
    lots,
    sales: state.sales.map((s) => (s.id === saleId ? { ...s, status: 'VOIDED' as const, voidReason: reason } : s)),
    movements: [...state.movements, ...movements],
  }
  emit()
}

export function updateSettings(settings: Settings) {
  state = { ...state, settings }
  emit()
}

export function exportJson(): string {
  return JSON.stringify(state, null, 2)
}

export function importJson(json: string): string | null {
  try {
    const parsed = JSON.parse(json) as AppState
    if (!Array.isArray(parsed.products) || !Array.isArray(parsed.lots)) return 'ไฟล์ไม่ใช่ข้อมูลของระบบนี้'
    state = { ...freshState(), ...parsed, settings: { ...SEED_SETTINGS, ...parsed.settings } }
    emit()
    return null
  } catch {
    return 'อ่านไฟล์ JSON ไม่สำเร็จ'
  }
}

export function resetToSeed() {
  state = freshState()
  emit()
}
