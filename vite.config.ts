import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    allowedHosts: [
      'localhost',
      '127.0.0.1',
      '.ngrok-free.dev' // ngrok subdomain'leri için
    ],
    host: true, // dışarıya açmak için (ngrok ile kullanırken önemli)
  },
  define: {
    global: 'globalThis', // Buffer hatası için polyfill
  },
  resolve: {
    alias: {
      buffer: 'buffer',
    },
  },
})