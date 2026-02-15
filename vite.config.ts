import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { nodePolyfills } from 'vite-plugin-node-polyfills'

export default defineConfig({
  plugins: [
    react(),
    nodePolyfills({
      include: ['buffer'], // Buffer'ı tarayıcıya ekle (spl-token için zorunlu)
      globals: {
        Buffer: true,
      },
    }),
  ],
  base: '/', // Vercel için zorunlu
  build: {
    target: 'esnext',
  },
  define: {
    global: 'globalThis',
  },
  optimizeDeps: {
    include: ['@solana/web3.js', '@solana/spl-token'], // Solana paketlerini önceden optimize et
  },
})