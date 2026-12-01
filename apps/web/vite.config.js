import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import { changelogPage } from './changelog-plugin.js';

export default defineConfig({
  // The site's logo and favicon are the extension's own icons, served from the site root.
  plugins: [changelogPage(resolve(import.meta.dirname, '../../CHANGELOG.md'))],
  publicDir: resolve(import.meta.dirname, '../extension/src/icons'),
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        privacy: resolve(import.meta.dirname, 'privacy/index.html'),
        support: resolve(import.meta.dirname, 'support/index.html'),
        whatsNew: resolve(import.meta.dirname, 'whats-new/index.html'),
      },
    },
  },
});
