import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// BASE_PATH (e.g. "/tumbler") builds the app to live under example.com/tumbler/ instead of the
// domain root. The backend must run with the same BASE_PATH (the Dockerfile passes it to both).
const base = `${(process.env.BASE_PATH || '').replace(/\/+$/, '')}/`;

export default defineConfig({
  base,
  plugins: [react()],
  server: {
    port: 5173,
    open: true,
    // In development, forward /api calls to the backend (see backend/src/server.ts).
    // 127.0.0.1, not "localhost": the backend listens on IPv4 loopback only, and localhost may resolve to IPv6 (::1).
    proxy: { '/api': 'http://127.0.0.1:8787' },
  },
});
