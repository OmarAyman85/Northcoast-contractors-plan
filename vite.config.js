import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: '/Northcoast-contractors-plan/',
  plugins: [react()],
  test: { environment: 'jsdom', setupFiles: './tests/setup.js', env: { VITE_EMULATOR: '1' } },
})
