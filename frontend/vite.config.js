import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The dev server proxies /api to the backend so the session cookie is same-origin (no CORS / SameSite issues).
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const moduleId = id.replaceAll('\\', '/');
          if (moduleId.includes('/node_modules/react-dom/') || moduleId.includes('/node_modules/react/')) return 'react-vendor';
          if (moduleId.includes('/node_modules/react-router')) return 'router-vendor';
          if (moduleId.includes('/node_modules/lucide-react/')) return 'icon-vendor';
          return undefined;
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': { target: process.env.VITE_PROXY_TARGET || 'http://localhost:5000', changeOrigin: false },
      // Keep relative local-media URLs on the same origin while forwarding them to Express.
      '/uploads': { target: process.env.VITE_PROXY_TARGET || 'http://localhost:5000', changeOrigin: false },
    },
  },
});
