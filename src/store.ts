import { useSyncExternalStore } from 'react'
import type { AppState, CartLine, InventoryMovement, Lot, PaymentMethod, Sale, SaleItem, Settings } from './types'
import { SEED_LOTS, SEED_PRODUCTS, SEED_SETTINGS } from './seed'
import { allocateFefo } from './lib/fefo'
import { currentPeriod, uid } from './utils'

const STORAGE_KEY = 'pharmacy-pos-v1'

function freshState(): AppState {
  return {
    products: structuredClone(SEED_PRODUCTS),
    lots: structuredClone(SEED_LOTS),
    movements: [],
    sales: [],
    receiptCounter: { period: currentPeriod(), lastNo: 0 },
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

export function receiveStock(input: { productId: string; lotNo: string; expDate: string; unitCost: number; qty: number }) {
  const existing = state.lots.find((l) => l.productId === input.productId && l.lotNo === input.lotNo && l.expDate === input.expDate)
  let lot: Lot
  let lots: Lot[]
  if (existing) {
    lot = { ...existing, qtyOnHand: existing.qtyOnHand + input.qty, unitCost: input.unitCost }
    lots = state.lots.map((l) => (l.id === existing.id ? lot : l))
  } else {
    lot = { id: uid(), productId: input.productId, lotNo: input.lotNo, expDate: input.expDate, unitCost: input.unitCost, qtyOnHand: input.qty }
    lots = [...state.lots, lot]
  }
  const movement: InventoryMovement = {
    id: uid(),
    productId: input.productId,
    lotId: lot.id,
    movementType: 'RECEIVE',
    qty: input.qty,
    movedAt: new Date().toISOString(),
  }
  state = { ...state, lots, movements: [...state.movements, movement] }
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
    reason: sale.receiptNo,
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
      reason: `ยกเลิกบิล ${sale.receiptNo}: ${reason}`,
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
