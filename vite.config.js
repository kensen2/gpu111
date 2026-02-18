import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
server: {
  allowedHosts: ['all']  // geçici olarak tüm host'lara izin ver (test için)
}
export default defineConfig({
  plugins: [react()],
  server: {
    allowedHosts: [
      '.ngrok-free.dev',  // tüm ngrok-free.dev subdomain'lerine izin ver
      'localhost',
      '127.0.0.1'
    ]
  }
});