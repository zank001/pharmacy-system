import { useEffect, useState } from 'react'
import { useAppState } from './store'
import type { Sale } from './types'
import PosView from './components/PosView'
import StockView from './components/StockView'
import HistoryView from './components/HistoryView'
import PurchaseView from './components/PurchaseView'
import DashboardView from './components/DashboardView'
import SettingsView from './components/SettingsView'
import PrintSheet from './components/PrintSheet'

type Tab = 'dashboard' | 'pos' | 'stock' | 'purchase' | 'history' | 'settings'

const TABS: { id: Tab; label: string; hotkey?: string }[] = [
  { id: 'dashboard', label: '📊 ภาพรวม' },
  { id: 'pos', label: '🛒 ขายหน้าร้าน', hotkey: 'F2' },
  { id: 'stock', label: '📦 คลังสินค้า', hotkey: 'F6' },
  { id: 'purchase', label: '🚚 จัดซื้อ', hotkey: 'F7' },
  { id: 'history', label: '🧾 ประวัติบิล' },
  { id: 'settings', label: '⚙️ ตั้งค่า' },
]

export interface PrintJob {
  sale: Sale
  mode: 'receipt' | 'labels'
}

export default function App() {
  const app = useAppState()
  const [tab, setTab] = useState<Tab>('pos')
  const [printJob, setPrintJob] = useState<PrintJob | null>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault()
        setTab('pos')
        document.getElementById('pos-search')?.focus()
      } else if (e.key === 'F6') {
        e.preventDefault()
        setTab('stock')
      } else if (e.key === 'F7') {
        e.preventDefault()
        setTab('purchase')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800">
      <div id="app-root">
        <header className="bg-teal-700 text-white px-4 py-2 flex items-center gap-x-4 gap-y-2 flex-wrap shadow">
          <h1 className="font-bold text-lg">💊 {app.settings.storeName}</h1>
          <span className="text-teal-100 text-xs hidden xl:inline">
            Prototype (Phase 0) — ข้อมูลเก็บในเครื่องนี้เท่านั้น (localStorage)
          </span>
          <nav className="ml-auto flex gap-1 flex-wrap">
            {TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`px-3 py-1.5 rounded text-sm transition ${
                  tab === t.id ? 'bg-white text-teal-800 font-semibold' : 'bg-teal-600/60 hover:bg-teal-600 text-white'
                }`}
              >
                {t.label}
                {t.hotkey && <span className="ml-1 text-[10px] opacity-70">{t.hotkey}</span>}
              </button>
            ))}
          </nav>
        </header>

        <main className="p-3 max-w-7xl mx-auto">
          {tab === 'dashboard' && <DashboardView app={app} onGo={setTab} />}
          {tab === 'purchase' && <PurchaseView app={app} />}
          {tab === 'pos' && <PosView app={app} onPrinted={setPrintJob} />}
          {tab === 'stock' && <StockView app={app} />}
          {tab === 'history' && <HistoryView app={app} onPrint={setPrintJob} />}
          {tab === 'settings' && <SettingsView app={app} />}
        </main>

        <footer className="text-center text-xs text-slate-400 pb-4">
          เดโมเพื่อทดลอง UX — ห้ามใช้แทนบัญชี/เอกสารตามกฎหมายจริง · เอกสารออกแบบระบบเต็มอยู่ใน{' '}
          <a className="underline" href="https://github.com/zank001/pharmacy-system/tree/main/docs" target="_blank" rel="noreferrer">
            docs/
          </a>
        </footer>
      </div>

      {printJob && <PrintSheet job={printJob} app={app} onClose={() => setPrintJob(null)} />}
    </div>
  )
}
