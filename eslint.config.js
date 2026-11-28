import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['**/node_modules/**', '**/dist/**', '.turbo/**'] },
  js.configs.recommended,
  {
    files: ['apps/extension/src/**/*.js'],
    languageOptions: { globals: { ...globals.browser, ...globals.webextensions } },
  },
  {
    files: ['apps/web/src/**/*.js'],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['**/test/**/*.js', 'scripts/**/*.js', '*.js', 'apps/*/*.js'],
    languageOptions: { globals: globals.node },
  },
];
