import { useEffect, useMemo, useRef, useState } from 'react'
import type { AppState, CartLine, Product } from '../types'
import { LEGAL_LABEL, baht } from '../utils'
import { sellableQty } from '../lib/fefo'
import PaymentModal from './PaymentModal'
import type { PrintJob } from '../App'

export default function PosView({ app, onPrinted }: { app: AppState; onPrinted: (j: PrintJob) => void }) {
  const [query, setQuery] = useState('')
  const [highlight, setHighlight] = useState(0)
  const [cart, setCart] = useState<CartLine[]>([])
  const [billDiscount, setBillDiscount] = useState(0)
  const [paying, setPaying] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return []
    return app.products
      .filter((p) => p.name.toLowerCase().includes(q) || p.genericName.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || p.barcode === q)
      .slice(0, 8)
  }, [query, app.products])

  useEffect(() => setHighlight(0), [query])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'F8') {
        e.preventDefault()
        if (cart.length > 0) setPaying(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [cart.length])

  function addToCart(p: Product) {
    const available = sellableQty(app.lots, p.id)
    setCart((prev) => {
      const existing = prev.find((l) => l.productId === p.id)
      const currentQty = existing?.qty ?? 0
      if (currentQty + 1 > available) return prev // สต็อกขายได้ไม่พอ — ไม่เพิ่ม
      if (existing) return prev.map((l) => (l.productId === p.id ? { ...l, qty: l.qty + 1 } : l))
      return [...prev, { productId: p.id, qty: 1, unitPrice: p.sellingPrice, labelInstruction: p.defaultLabelInstruction }]
    })
    setQuery('')
    searchRef.current?.focus()
  }

  function onSearchKey(e: React.KeyboardEvent) {
    if (e.key === 'Enter') {
      e.preventDefault()
      // ยิงบาร์โค้ด = exact match ก่อน ไม่งั้นหยิบรายการที่ไฮไลต์
      const exact = app.products.find((p) => p.barcode === query.trim() || p.sku.toLowerCase() === query.trim().toLowerCase())
      if (exact) addToCart(exact)
      else if (results[highlight]) addToCart(results[highlight])
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setHighlight((h) => Math.min(h + 1, results.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setHighlight((h) => Math.max(h - 1, 0))
    } else if (e.key === 'Escape') {
      setQuery('')
    }
  }

  function setQty(productId: string, qty: number) {
    const available = sellableQty(app.lots, productId)
    if (qty <= 0) setCart((prev) => prev.filter((l) => l.productId !== productId))
    else if (qty <= available) setCart((prev) => prev.map((l) => (l.productId === productId ? { ...l, qty } : l)))
  }

  const subtotal = cart.reduce((s, l) => s + l.qty * l.unitPrice, 0)
  const total = Math.max(0, subtotal - billDiscount)
  const hasDangerous = cart.some((l) => {
    const p = app.products.find((x) => x.id === l.productId)
    return p && (p.legalCategory === 'DANGEROUS' || p.legalCategory === 'SPECIAL_CONTROL')
  })

  return (
    <div className="grid lg:grid-cols-5 gap-3">
      {/* ค้นหา + ผลลัพธ์ */}
      <section className="lg:col-span-2 bg-white rounded-lg shadow p-3">
        <label className="text-sm font-semibold">สแกนบาร์โค้ด / ค้นหายา (ชื่อการค้า · generic · SKU)</label>
        <input
          id="pos-search"
          ref={searchRef}
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onSearchKey}
          placeholder="เช่น para, amoxi หรือยิงบาร์โค้ดแล้ว Enter"
          className="mt-1 w-full border border-slate-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-teal-500"
        />
        <ul className="mt-2 divide-y divide-slate-100">
          {results.map((p, i) => {
            const available = sellableQty(app.lots, p.id)
            const legal = LEGAL_LABEL[p.legalCategory]
            return (
              <li
                key={p.id}
                onClick={() => addToCart(p)}
                onMouseEnter={() => setHighlight(i)}
                className={`p-2 cursor-pointer rounded ${i === highlight ? 'bg-teal-50 ring-1 ring-teal-300' : 'hover:bg-slate-50'}`}
              >
                <div className="flex justify-between gap-2">
                  <span className="font-medium">{p.name}</span>
                  <span className="tabular-nums">{baht(p.sellingPrice)} ฿</span>
                </div>
                <div className="text-xs text-slate-500 flex items-center gap-2 flex-wrap">
                  <span>{p.genericName}</span>
                  <span className={`px-1.5 py-0.5 rounded text-[10px] ${legal.cls}`}>{legal.label}</span>
                  <span className={available <= 0 ? 'text-red-600 font-semibold' : ''}>คงเหลือขายได้ {available} {p.baseUnit}</span>
                </div>
              </li>
            )
          })}
          {query && results.length === 0 && <li className="p-2 text-sm text-slate-400">ไม่พบสินค้า</li>}
        </ul>
      </section>

      {/* ตะกร้า */}
      <section className="lg:col-span-3 bg-white rounded-lg shadow p-3 flex flex-col">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">ตะกร้า ({cart.length} รายการ)</h2>
          {hasDangerous && (
            <span className="text-xs bg-amber-100 text-amber-800 px-2 py-1 rounded">
              ⚕️ บิลนี้มียาอันตราย — เภสัชกรเป็นผู้ส่งมอบ
            </span>
          )}
        </div>
        <table className="mt-2 w-full text-sm">
          <thead>
            <tr className="text-left text-slate-500 border-b">
              <th className="py-1">รายการ</th>
              <th className="w-28 text-center">จำนวน</th>
              <th className="w-24 text-right">ราคา/หน่วย</th>
              <th className="w-24 text-right">รวม</th>
              <th className="w-8"></th>
            </tr>
          </thead>
          <tbody>
            {cart.map((l) => {
              const p = app.products.find((x) => x.id === l.productId)!
              return (
                <tr key={l.productId} className="border-b border-slate-100">
                  <td className="py-1.5">
                    <div className="font-medium">{p.name}</div>
                    <input
                      value={l.labelInstruction}
                      onChange={(e) => setCart((prev) => prev.map((x) => (x.productId === l.productId ? { ...x, labelInstruction: e.target.value } : x)))}
                      className="mt-0.5 w-full text-xs text-slate-500 border border-transparent hover:border-slate-200 focus:border-teal-400 rounded px-1 focus:outline-none"
                      title="วิธีใช้ (พิมพ์ลงฉลากยา — แก้ได้)"
                    />
                  </td>
                  <td className="text-center whitespace-nowrap">
                    <button onClick={() => setQty(l.productId, l.qty - 1)} className="px-2 rounded bg-slate-100 hover:bg-slate-200">−</button>
                    <span className="inline-block w-10 tabular-nums">{l.qty}</span>
                    <button onClick={() => setQty(l.productId, l.qty + 1)} className="px-2 rounded bg-slate-100 hover:bg-slate-200">+</button>
                  </td>
                  <td className="text-right tabular-nums">{baht(l.unitPrice)}</td>
                  <td className="text-right tabular-nums">{baht(l.qty * l.unitPrice)}</td>
                  <td className="text-center">
                    <button onClick={() => setQty(l.productId, 0)} className="text-red-400 hover:text-red-600" title="ลบรายการ">✕</button>
                  </td>
                </tr>
              )
            })}
            {cart.length === 0 && (
              <tr>
                <td colSpan={5} className="py-8 text-center text-slate-400">
                  ยังไม่มีรายการ — ค้นหา/สแกนสินค้าทางซ้าย (กด F2 เพื่อโฟกัสช่องค้นหา)
                </td>
              </tr>
            )}
          </tbody>
        </table>

        <div className="mt-auto pt-3 border-t flex items-end justify-between gap-4 flex-wrap">
          <div className="text-sm">
            <label className="block text-slate-500">ส่วนลดท้ายบิล (฿)</label>
            <input
              type="number"
              min={0}
              value={billDiscount || ''}
              onChange={(e) => setBillDiscount(Math.max(0, Number(e.target.value) || 0))}
              className="w-28 border border-slate-300 rounded px-2 py-1"
            />
          </div>
          <div className="text-right">
            <div className="text-sm text-slate-500">
              รวม {baht(subtotal)} − ส่วนลด {baht(billDiscount)}
            </div>
            <div className="text-3xl font-bold text-teal-700 tabular-nums">{baht(total)} ฿</div>
            <button
              disabled={cart.length === 0}
              onClick={() => setPaying(true)}
              className="mt-1 px-6 py-2 rounded-lg bg-teal-600 text-white font-semibold hover:bg-teal-700 disabled:opacity-40"
            >
              ชำระเงิน (F8)
            </button>
          </div>
        </div>
      </section>

      {paying && (
        <PaymentModal
          app={app}
          cart={cart}
          billDiscount={billDiscount}
          total={total}
          onClose={() => setPaying(false)}
          onCompleted={(sale) => {
            setCart([])
            setBillDiscount(0)
            setPaying(false)
            onPrinted({ sale, mode: 'receipt' })
            searchRef.current?.focus()
          }}
        />
      )}
    </div>
  )
}
