import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
  allowedHosts: ['all']  // geçici olarak tüm host'lara izin ver (test için)
}
});
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { nodePolyfills } from 'vite-plugin-node-polyfills'

export default defineConfig({
  plugins: [
    react(),
    nodePolyfills({
      include: ['buffer'],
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
  server: {
    mimeTypes: {
      'js': 'application/javascript',
      'mjs': 'application/javascript',
    },
  },
  optimizeDeps: {
    include: ['@solana/web3.js', '@solana/spl-token'],
  },
})