import type { Lot } from '../types'
import { daysUntil } from '../utils'

export interface FefoPick {
  lotId: string
  lotNo: string
  expDate: string
  qty: number
}

/**
 * ตัดสต็อกแบบ FEFO (First Expired First Out) — pure function
 * โค้ดนี้คือ spec ที่จะ port เป็น SQL (FOR UPDATE SKIP LOCKED) ใน Phase 1
 * — ห้ามหยิบ lot ที่หมดอายุแล้วเด็ดขาด
 * — คืน picks เท่าที่จัดได้ + shortage ถ้าสต็อกไม่พอ
 */
export function allocateFefo(lots: Lot[], productId: string, qtyNeeded: number): { picks: FefoPick[]; shortage: number } {
  const candidates = lots
    .filter((l) => l.productId === productId && l.qtyOnHand > 0 && daysUntil(l.expDate) > 0)
    .sort((a, b) => (a.expDate < b.expDate ? -1 : a.expDate > b.expDate ? 1 : 0))

  const picks: FefoPick[] = []
  let remaining = qtyNeeded
  for (const lot of candidates) {
    if (remaining <= 0) break
    const take = Math.min(lot.qtyOnHand, remaining)
    picks.push({ lotId: lot.id, lotNo: lot.lotNo, expDate: lot.expDate, qty: take })
    remaining -= take
  }
  return { picks, shortage: remaining > 0 ? remaining : 0 }
}

/** ยอดคงเหลือรวมที่ขายได้จริง (ไม่นับ lot หมดอายุ) */
export function sellableQty(lots: Lot[], productId: string): number {
  return lots
    .filter((l) => l.productId === productId && daysUntil(l.expDate) > 0)
    .reduce((s, l) => s + l.qtyOnHand, 0)
}
