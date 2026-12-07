import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import elenorEngine from './vite-plugin-elenor-engine.js';

const BACKEND = process.env.ELENOR_BACKEND || 'http://127.0.0.1:8790';

export default defineConfig({
  plugins: [react(), elenorEngine({ root: import.meta.dirname })],
  build: {
    target: 'es2020',
    assetsDir: 'app',               // hashed code and styles; public/assets/v11 keeps the tour's media
    chunkSizeWarningLimit: 900,     // the engine chunk carries the plan and context data (it loads after the first paint)
    sourcemap: false,
  },
  server: {
    host: true, // exposes Network URL (http://<your-ip>:5173/)
    port: 5173,
    // `npm run dev` with the backend running: the booking form and availability use it
    proxy: {
      '/api': { target: BACKEND, changeOrigin: true },
      '/admin': { target: BACKEND, changeOrigin: true },
    },
  },
  // `npm run share`: the production build (minified, one bundle, cached) on http://<your-ip>:4173/ for phones on the same Wi-Fi.
  // Never share the dev server (5173): it sends ~6 MB of unminified engine code, React's development build and hot-reload traffic.
  preview: {
    host: true,
    port: 4173,
    strictPort: true,
    proxy: {
      '/api': { target: BACKEND, changeOrigin: true },
      '/admin': { target: BACKEND, changeOrigin: true },
    },
  },
});
