import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3847',
      '/mcp': 'http://localhost:3847',
      '/oauth': 'http://localhost:3847',
      '/.well-known': 'http://localhost:3847'
    }
  },
  build: {
    outDir: 'dist',
    sourcemap: false
  }
});
