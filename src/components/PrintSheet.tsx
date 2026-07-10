import { useState } from 'react'
import type { AppState } from '../types'
import type { PrintJob } from '../App'
import { baht, thaiDate, thaiDateTime } from '../utils'

/** หน้าต่างพิมพ์หลังปิดบิล: สลับได้ระหว่างใบเสร็จ 80mm กับฉลากยา แล้วสั่ง window.print() */
export default function PrintSheet({ job, app, onClose }: { job: PrintJob; app: AppState; onClose: () => void }) {
  const [mode, setMode] = useState<PrintJob['mode']>(job.mode)
  const { sale } = job
  const s = app.settings
  const productOf = (id: string) => app.products.find((p) => p.id === id)

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] flex flex-col">
        <div className="p-3 border-b flex items-center gap-2">
          <h3 className="font-bold">พิมพ์เอกสาร — {sale.receiptNo}</h3>
          <div className="ml-auto flex gap-1">
            <button
              onClick={() => setMode('receipt')}
              className={`px-3 py-1 rounded text-sm ${mode === 'receipt' ? 'bg-teal-600 text-white' : 'bg-slate-100 hover:bg-slate-200'}`}
            >
              🧾 ใบเสร็จ
            </button>
            <button
              onClick={() => setMode('labels')}
              className={`px-3 py-1 rounded text-sm ${mode === 'labels' ? 'bg-teal-600 text-white' : 'bg-slate-100 hover:bg-slate-200'}`}
            >
              🏷️ ฉลากยา ({sale.items.length})
            </button>
          </div>
        </div>

        {/* พื้นที่ preview — เนื้อหาเดียวกันนี้คือสิ่งที่ถูกพิมพ์ (#print-root) */}
        <div className="overflow-auto p-4 bg-slate-50 grow">
          <div id="print-root">
            {mode === 'receipt' ? (
              <div className="receipt-80mm mx-auto bg-white p-3 shadow-sm">
                <div className="text-center">
                  <div className="font-bold text-sm">{s.storeName}</div>
                  <div>{s.storeAddress}</div>
                  <div>โทร {s.storePhone} · ใบอนุญาต {s.licenseNo}</div>
                  <div className="mt-1 border-t border-dashed" />
                </div>
                <div className="mt-1">
                  <div>เลขที่ {sale.receiptNo}</div>
                  <div>วันที่ {thaiDateTime(sale.soldAt)}</div>
                </div>
                <table className="w-full mt-1">
                  <tbody>
                    {sale.items.map((it, i) => {
                      const p = productOf(it.productId)
                      return (
                        <tr key={i}>
                          <td className="align-top pr-1">
                            {p?.name}
                            <span className="text-[10px]"> ({it.qty} {p?.baseUnit} · lot {it.lotNo})</span>
                          </td>
                          <td className="align-top text-right tabular-nums whitespace-nowrap">{baht(it.lineTotal)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
                <div className="border-t border-dashed mt-1 pt-1">
                  <div className="flex justify-between"><span>รวม</span><span className="tabular-nums">{baht(sale.subtotal)}</span></div>
                  {sale.billDiscount > 0 && (
                    <div className="flex justify-between"><span>ส่วนลด</span><span className="tabular-nums">−{baht(sale.billDiscount)}</span></div>
                  )}
                  <div className="flex justify-between font-bold"><span>สุทธิ</span><span className="tabular-nums">{baht(sale.total)}</span></div>
                  <div className="flex justify-between"><span>ชำระโดย {sale.paymentMethod === 'CASH' ? 'เงินสด' : sale.paymentMethod === 'PROMPTPAY' ? 'PromptPay' : 'โอน'}</span><span className="tabular-nums">{baht(sale.amountReceived)}</span></div>
                  {sale.paymentMethod === 'CASH' && (
                    <div className="flex justify-between"><span>เงินทอน</span><span className="tabular-nums">{baht(sale.changeAmount)}</span></div>
                  )}
                </div>
                <div className="text-center mt-2">
                  <div>เภสัชกร: {s.pharmacistName} ({s.pharmacistLicenseNo})</div>
                  <div className="mt-1">ขอบคุณที่ใช้บริการ 🙏</div>
                  <div className="text-[10px] mt-1">** เอกสารเดโม ไม่ใช่ใบเสร็จรับเงินตามกฎหมาย **</div>
                </div>
              </div>
            ) : (
              <div className="mx-auto w-fit">
                {sale.items.map((it, i) => {
                  const p = productOf(it.productId)
                  return (
                    <div key={i} className="drug-label bg-white">
                      <div className="flex justify-between text-[10px]">
                        <span className="font-semibold">{s.storeName}</span>
                        <span>{thaiDate(sale.soldAt)}</span>
                      </div>
                      <div className="font-bold mt-0.5">{p?.name} <span className="font-normal">({p?.genericName})</span></div>
                      <div>จำนวน {it.qty} {p?.baseUnit}</div>
                      <div className="mt-0.5">📋 {it.labelInstruction}</div>
                      {p?.warningText && <div className="text-[11px] mt-0.5">⚠️ {p.warningText}</div>}
                      <div className="text-[10px] mt-1 flex justify-between">
                        <span>เภสัชกร {s.pharmacistName}</span>
                        <span>โทร {s.storePhone}</span>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>

        <div className="p-3 border-t flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 rounded-lg border border-slate-300 hover:bg-slate-50">ปิด</button>
          <button onClick={() => window.print()} className="px-6 py-2 rounded-lg bg-teal-600 text-white font-semibold hover:bg-teal-700">
            🖨️ พิมพ์{mode === 'receipt' ? 'ใบเสร็จ' : 'ฉลากยา'}
          </button>
        </div>
      </div>
    </div>
  )
}
