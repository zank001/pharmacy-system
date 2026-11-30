import type { AppState, Product, PurchaseOrder } from '../types'
import { sellableQty } from './fefo'

/** จุดสั่งซื้อของสินค้า — ไม่ได้ตั้งรายตัว = ใช้เกณฑ์สต็อกต่ำของร้าน */
export function reorderPointOf(p: Product, lowStockMin: number): number {
  return p.reorderPoint ?? lowStockMin
}

export function isOpenPo(po: PurchaseOrder): boolean {
  return po.status === 'ORDERED' || po.status === 'PARTIAL'
}

/** จำนวนที่สั่งแล้วแต่ยังไม่ได้รับ (PO สถานะ ORDERED/PARTIAL) */
export function onOrderQty(pos: PurchaseOrder[], productId: string): number {
  return pos
    .filter(isOpenPo)
    .flatMap((po) => po.items)
    .filter((i) => i.productId === productId)
    .reduce((s, i) => s + Math.max(0, i.qtyOrdered - i.qtyReceived), 0)
}

export interface ReorderSuggestion {
  product: Product
  sellable: number
  onOrder: number
  reorderPoint: number
  suggestQty: number
  lastCost: number
}

/** ทุนล่าสุดของสินค้า = ทุนของ lot ที่รับเข้าหลังสุด */
export function lastCostOf(app: AppState, productId: string): number {
  const lots = app.lots.filter((l) => l.productId === productId)
  return lots.length ? lots[lots.length - 1].unitCost : 0
}

/** สินค้าที่ (ขายได้ + ค้างรับ) <= จุดสั่งซื้อ — pure function, เป็น spec ของ job สร้าง PO อัตโนมัติใน Phase 1 */
export function reorderSuggestions(app: AppState): ReorderSuggestion[] {
  return app.products
    .map((product) => {
      const sellable = sellableQty(app.lots, product.id)
      const onOrder = onOrderQty(app.purchaseOrders, product.id)
      const reorderPoint = reorderPointOf(product, app.settings.lowStockMin)
      const suggestQty = Math.max(1, product.reorderQty ?? reorderPoint * 2)
      return { product, sellable, onOrder, reorderPoint, suggestQty, lastCost: lastCostOf(app, product.id) }
    })
    .filter((r) => r.sellable + r.onOrder <= r.reorderPoint)
    .sort((a, b) => a.sellable - b.sellable)
}
