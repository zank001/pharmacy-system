import { useEffect, useRef, useState } from 'react'
import type { AppState, CartLine, PaymentMethod, Sale } from '../types'
import { baht } from '../utils'
import { commitSale } from '../store'

const METHODS: { id: PaymentMethod; label: string }[] = [
  { id: 'CASH', label: '💵 เงินสด' },
  { id: 'PROMPTPAY', label: '📱 PromptPay QR' },
  { id: 'TRANSFER', label: '🏦 โอนเงิน' },
]

export default function PaymentModal({
  app: _app,
  cart,
  billDiscount,
  total,
  onClose,
  onCompleted,
}: {
  app: AppState
  cart: CartLine[]
  billDiscount: number
  total: number
  onClose: () => void
  onCompleted: (sale: Sale) => void
}) {
  const [method, setMethod] = useState<PaymentMethod>('CASH')
  const [received, setReceived] = useState<number>(0)
  const [error, setError] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => inputRef.current?.focus(), [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const change = method === 'CASH' ? received - total : 0

  function confirm() {
    const result = commitSale(cart, billDiscount, method, method === 'CASH' ? received : total)
    if ('error' in result) setError(result.error)
    else onCompleted(result)
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-40 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-5">
        <h3 className="font-bold text-lg">ชำระเงิน</h3>
        <div className="mt-2 text-center">
          <div className="text-sm text-slate-500">ยอดที่ต้องชำระ</div>
          <div className="text-4xl font-bold text-teal-700 tabular-nums">{baht(total)} ฿</div>
        </div>

        <div className="mt-3 flex gap-2">
          {METHODS.map((m) => (
            <button
              key={m.id}
              onClick={() => setMethod(m.id)}
              className={`flex-1 py-2 rounded-lg border text-sm ${method === m.id ? 'border-teal-600 bg-teal-50 font-semibold' : 'border-slate-200 hover:bg-slate-50'}`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {method === 'CASH' && (
          <div className="mt-3">
            <label className="text-sm text-slate-600">รับเงินมา (฿)</label>
            <input
              id="pay-received"
              ref={inputRef}
              type="number"
              min={0}
              value={received || ''}
              onChange={(e) => setReceived(Number(e.target.value) || 0)}
              onKeyDown={(e) => e.key === 'Enter' && confirm()}
              className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 text-xl text-right tabular-nums focus:ring-2 focus:ring-teal-500 focus:outline-none"
            />
            <div className="mt-1 flex gap-2 flex-wrap">
              {[total, Math.ceil(total / 100) * 100, Math.ceil(total / 500) * 500, Math.ceil(total / 1000) * 1000]
                .filter((v, i, a) => v > 0 && a.indexOf(v) === i)
                .map((v) => (
                  <button key={v} onClick={() => setReceived(v)} className="px-2 py-1 text-xs rounded bg-slate-100 hover:bg-slate-200 tabular-nums">
                    {baht(v)}
                  </button>
                ))}
            </div>
            <div className={`mt-2 text-right text-lg font-semibold tabular-nums ${change < 0 ? 'text-red-500' : 'text-emerald-600'}`}>
              เงินทอน {baht(Math.max(0, change))} ฿
            </div>
          </div>
        )}

        {method === 'PROMPTPAY' && (
          <div className="mt-3 text-center text-sm text-slate-500 border border-dashed rounded-lg p-4">
            [ เดโม: แสดง QR จำลอง — Phase 1 จึงต่อ PromptPay จริง ]<br />
            ยืนยันเมื่อลูกค้าโอนสำเร็จ
          </div>
        )}
        {method === 'TRANSFER' && (
          <div className="mt-3 text-center text-sm text-slate-500 border border-dashed rounded-lg p-4">ยืนยันเมื่อตรวจสลิปโอนแล้ว</div>
        )}

        {error && <div className="mt-3 text-sm text-red-600 bg-red-50 rounded p-2">{error}</div>}

        <div className="mt-4 flex gap-2 justify-end">
          <button onClick={onClose} className="px-4 py-2 rounded-lg border border-slate-300 hover:bg-slate-50">
            ยกเลิก (Esc)
          </button>
          <button
            onClick={confirm}
            disabled={method === 'CASH' && received < total}
            className="px-6 py-2 rounded-lg bg-teal-600 text-white font-semibold hover:bg-teal-700 disabled:opacity-40"
          >
            ยืนยันปิดบิล
          </button>
        </div>
      </div>
    </div>
  )
}
