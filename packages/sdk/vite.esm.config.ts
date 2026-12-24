import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

// Bản ESM cho npm (cài từ GitHub): sip.js và Vue được đóng gói sẵn để CRM không phải cài thêm gì
// và không đụng phiên bản Vue của CRM. Hai điểm vào: "." (SDK + widget) và "./crm" (driver CRM, không có Vue).
export default defineConfig({
  plugins: [vue({ customElement: true })],
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    outDir: 'dist/esm',
    emptyOutDir: true,
    lib: {
      entry: { index: 'src/index.ts', crm: 'src/crm.ts' },
      formats: ['es'],
      fileName: (_format, name) => `${name}.js`,
    },
    cssCodeSplit: false,
  },
});
