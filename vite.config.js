import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

const devTarget = process.env.VITE_DEV_PROXY || '';

export default defineConfig({
  base: './',
  publicDir: false,
  plugins: [vue()],
  define: {
    __VUE_OPTIONS_API__: false,
    __VUE_PROD_DEVTOOLS__: false,
    __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: false,
  },
  esbuild: { legalComments: 'none' },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    emptyOutDir: true,
    sourcemap: false,
    target: 'es2020',
    rollupOptions: {
      output: {
        entryFileNames: 'assets/app-[hash].js',
        chunkFileNames: 'assets/chunk-[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]'
      }
    }
  },
  server: devTarget
    ? {
        proxy: {
          '/api/ws': { target: devTarget, ws: true, changeOrigin: true },
          '/api': { target: devTarget, changeOrigin: true },
          '/flags': { target: devTarget, changeOrigin: true },
          '/os-icons': { target: devTarget, changeOrigin: true },
          '/admin': { target: devTarget, changeOrigin: true }
        }
      }
    : undefined
});
