import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist', '.prerender']),
  {
    files: ['**/*.{js,jsx}'],
    ignores: ['scripts/**', 'api/**', 'test/**'],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      // __PARAGON_ART__ is injected by vite.config.js (see `define`).
      globals: { ...globals.browser, __PARAGON_ART__: 'readonly' },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
  },
  {
    // Build scripts, serverless functions and tests all run on Node, not in the
    // browser — they need `process`, `console` and friends.
    files: ['scripts/**/*.js', 'api/**/*.js', 'test/**/*.js'],
    extends: [js.configs.recommended],
    languageOptions: {
      globals: globals.node,
    },
  },
])
