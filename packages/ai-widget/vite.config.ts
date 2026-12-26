import { defineConfig } from 'vite';

// Một file IIFE duy nhất, không phụ thuộc thư viện nào để nhúng được vào mọi trang.
export default defineConfig({
  build: {
    target: 'es2020',
    lib: { entry: 'src/index.ts', name: 'KalloInsight', formats: ['iife'], fileName: () => 'kallo-insight.iife.js' },
  },
});
