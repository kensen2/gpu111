import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { nodePolyfills } from 'vite-plugin-node-polyfills'

export default defineConfig({
  base: '/',  // ← Bu satırı ekle veya varsa '/' olarak değiştir
  plugins: [
    react(),
    nodePolyfills({
      include: ['buffer', 'process', 'util'],
    }),
  ],
  define: {
    global: 'globalThis',
  },
  build: {
    target: 'esnext',  // modern browser'lar için
    minify: 'esbuild',
  },
  server: {
    mimeTypes: {
      'js': 'application/javascript',  // MIME type'ı zorla düzelt
    },
  },
})