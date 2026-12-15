import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages serves project sites from /<repo>/; set BASE_PATH=/cooling_cities/ in CI (see workflow).
export default defineConfig({
  base: process.env.BASE_PATH ?? './',
  plugins: [react()],
  define: { __BUILD_DATE__: JSON.stringify(new Date().toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })) },
  build: { target: 'es2022', chunkSizeWarningLimit: 900, manifest: true },
  server: { host: '127.0.0.1', port: 5173 },
});
