import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { nodePolyfills } from 'vite-plugin-node-polyfills'

export default defineConfig({
  plugins: [
    react(),
    nodePolyfills({
      include: ['buffer', 'process', 'util'], // Buffer'ı tarayıcıya ekliyoruz
      globals: {
        Buffer: true,
        global: true,
        process: true,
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
    include: ['@solana/spl-token', '@solana/web3.js'], // Wallet dependency'lerini optimize et
  },
})