import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    proxy: {
      '/api/saavn': {
        target: 'https://saavn.sumit.co',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/saavn/, ''),
      },
      '/api/audius': {
        target: 'https://api.audius.co',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/audius/, ''),
      },
      '/api/lrclib': {
        target: 'https://lrclib.net',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/lrclib/, ''),
      },
    },
  },
});
