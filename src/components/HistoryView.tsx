import type { AppState } from '../types'
import type { PrintJob } from '../App'
import { baht, thaiDateTime } from '../utils'
import { voidSale } from '../store'

export default function HistoryView({ app, onPrint }: { app: AppState; onPrint: (j: PrintJob) => void }) {
  const sales = [...app.sales].reverse()
  const today = new Date().toDateString()
  const todaySales = app.sales.filter((s) => s.status === 'COMPLETED' && new Date(s.soldAt).toDateString() === today)
  const todayTotal = todaySales.reduce((sum, s) => sum + s.total, 0)

  return (
    <div>
      <div className="flex gap-3 flex-wrap">
        <div className="bg-white rounded-lg shadow-sm px-4 py-2">
          <div className="text-xs text-slate-500">ยอดขายวันนี้</div>
          <div className="text-xl font-bold text-teal-700 tabular-nums">{baht(todayTotal)} ฿</div>
        </div>
        <div className="bg-white rounded-lg shadow-sm px-4 py-2">
          <div className="text-xs text-slate-500">จำนวนบิลวันนี้</div>
          <div className="text-xl font-bold tabular-nums">{todaySales.length}</div>
        </div>
      </div>

      <div className="mt-3 bg-white rounded-lg shadow-sm overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-slate-500 border-b">
              <th className="p-2">เลขที่บิล</th>
              <th className="p-2">เวลา</th>
              <th className="p-2">รายการ</th>
              <th className="p-2 text-right">ยอดสุทธิ</th>
              <th className="p-2">ชำระ</th>
              <th className="p-2 text-center">พิมพ์</th>
              <th className="p-2"></th>
            </tr>
          </thead>
          <tbody>
            {sales.map((s) => (
              <tr key={s.id} className={`border-b border-slate-50 ${s.status === 'VOIDED' ? 'opacity-50 line-through' : ''}`}>
                <td className="p-2 font-mono text-xs">{s.receiptNo}</td>
                <td className="p-2 whitespace-nowrap">{thaiDateTime(s.soldAt)}</td>
                <td className="p-2 text-xs text-slate-500">
                  {s.items.map((i) => app.products.find((p) => p.id === i.productId)?.name).join(', ')}
                </td>
                <td className="p-2 text-right tabular-nums font-semibold">{baht(s.total)}</td>
                <td className="p-2 text-xs">{s.paymentMethod === 'CASH' ? 'เงินสด' : s.paymentMethod === 'PROMPTPAY' ? 'PromptPay' : 'โอน'}</td>
                <td className="p-2 text-center whitespace-nowrap">
                  <button onClick={() => onPrint({ sale: s, mode: 'receipt' })} className="text-xs px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200">🧾</button>{' '}
                  <button onClick={() => onPrint({ sale: s, mode: 'labels' })} className="text-xs px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200">🏷️</button>
                </td>
                <td className="p-2 text-right">
                  {s.status === 'COMPLETED' ? (
                    <button
                      onClick={() => {
                        const reason = prompt(`ยกเลิกบิล ${s.receiptNo} — เหตุผล (บังคับ)`)
                        if (reason?.trim()) voidSale(s.id, reason.trim())
                      }}
                      className="text-xs text-red-500 hover:underline"
                    >
                      ยกเลิกบิล
                    </button>
                  ) : (
                    <span className="text-xs text-red-400" title={s.voidReason}>ยกเลิกแล้ว</span>
                  )}
                </td>
              </tr>
            ))}
            {sales.length === 0 && (
              <tr>
                <td colSpan={7} className="p-8 text-center text-slate-400">ยังไม่มีบิลขาย</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
