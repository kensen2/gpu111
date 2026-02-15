import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  base: '/', // Vercel için zorunlu
  build: {
    target: 'esnext',
    minify: 'esbuild',
  },
})