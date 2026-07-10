import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// base ต้องตรงกับชื่อ repo เพราะ deploy บน GitHub Pages ใต้ path /pharmacy-system/
export default defineConfig({
  base: '/pharmacy-system/',
  plugins: [react(), tailwindcss()],
})
