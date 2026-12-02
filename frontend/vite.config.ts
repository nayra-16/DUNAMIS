import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const srcDir = fileURLToPath(new URL('./src', import.meta.url));

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': srcDir,
      '@components': path.resolve(srcDir, 'components'),
      '@layouts': path.resolve(srcDir, 'layouts'),
      '@pages': path.resolve(srcDir, 'pages'),
      '@features': path.resolve(srcDir, 'features'),
      '@hooks': path.resolve(srcDir, 'hooks'),
      '@services': path.resolve(srcDir, 'services'),
      '@api': path.resolve(srcDir, 'api'),
      '@contexts': path.resolve(srcDir, 'contexts'),
      '@types': path.resolve(srcDir, 'types'),
      '@utils': path.resolve(srcDir, 'utils'),
      '@assets': path.resolve(srcDir, 'assets'),
      '@styles': path.resolve(srcDir, 'styles'),
      '@validation': path.resolve(srcDir, 'validation'),
    },
  },
  server: {
    port: 5173,
    host: true,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router-dom'],
          query: ['@tanstack/react-query'],
          forms: ['react-hook-form', '@hookform/resolvers', 'zod'],
          ui: ['lucide-react'],
        },
      },
    },
  },
});
