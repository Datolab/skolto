import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  // The site's logo and favicon are the extension's own icons, served from the site root.
  publicDir: resolve(import.meta.dirname, '../extension/src/icons'),
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        privacy: resolve(import.meta.dirname, 'privacy/index.html'),
        support: resolve(import.meta.dirname, 'support/index.html'),
      },
    },
  },
});
