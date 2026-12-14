import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  plugins: [
    vue({
      template: {
        compilerOptions: {
          // <voice-widget> là Web Component của Webphone SDK, không phải component Vue
          isCustomElement: (tag) => tag === 'voice-widget',
        },
      },
    }),
  ],
  server: {
    port: 5173,
  },
});
