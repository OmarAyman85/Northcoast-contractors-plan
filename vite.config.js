import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: '/Northcoast-contractors-plan/',
  plugins: [
    react(),
    VitePWA({
      filename: 'sw.js', // the old page's file name, so phones that have it get this one
      registerType: 'prompt',
      workbox: { globPatterns: ['**/*.{js,css,html,png,woff2}'], cleanupOutdatedCaches: true },
      manifest: {
        name: 'Northcoast Plan', short_name: 'Northcoast', display: 'standalone', background_color: '#eef2f5', theme_color: '#1d5f8e',
        icons: [192, 512].map((s) => ({ src: `icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png' })),
      },
    }),
  ],
  test: { environment: 'jsdom', setupFiles: './tests/setup.js', env: { VITE_EMULATOR: '1' } },
})
