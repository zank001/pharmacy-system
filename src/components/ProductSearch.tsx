import { useMemo, useState } from 'react'
import type { Product } from '../types'
import { matchProduct } from '../utils'

/** ช่องค้นหาสินค้า (ชื่อ / generic / SKU / ยิงบาร์โค้ดแล้ว Enter) → เลือกแล้วเรียก onPick */
export default function ProductSearch({ products, onPick, placeholder, autoFocus }: { products: Product[]; onPick: (p: Product) => void; placeholder?: string; autoFocus?: boolean }) {
  const [query, setQuery] = useState('')
  const results = useMemo(() => (query.trim() ? products.filter((p) => matchProduct(p, query)).slice(0, 6) : []), [query, products])

  function pick(p: Product) {
    onPick(p)
    setQuery('')
  }

  return (
    <div className="relative">
      <input
        autoFocus={autoFocus}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && results[0]) {
            e.preventDefault()
            pick(results[0])
          }
        }}
        placeholder={placeholder ?? '＋ ค้นหาสินค้าเพื่อเพิ่มรายการ (ชื่อ / SKU / บาร์โค้ด)'}
        className="w-full border border-slate-300 rounded px-3 py-2 text-sm"
      />
      {results.length > 0 && (
        <ul className="absolute z-10 left-0 right-0 bg-white border border-slate-200 rounded shadow-lg mt-0.5 divide-y divide-slate-100 text-sm">
          {results.map((p) => (
            <li key={p.id} onClick={() => pick(p)} className="px-3 py-1.5 cursor-pointer hover:bg-teal-50">
              <span className="font-medium">{p.name}</span> <span className="text-xs text-slate-500">{p.genericName} · {p.sku}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
