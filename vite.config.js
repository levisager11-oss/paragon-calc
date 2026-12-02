import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readdirSync } from 'node:fs'
import { SITE_URL, SITE_HOST } from './src/constants/site.js'
import { PARAGONS, GAME_VERSION, POWER_LIMITS } from './src/constants/paragons.js'
import { MAX_POWER } from './src/utils/calculator.js'

const root = fileURLToPath(new URL('.', import.meta.url))

// Which Paragons actually have artwork in public/paragon-art/, resolved once at
// build time. Without this the app would request every PNG and fall back on a
// 404, costing a failed request per Paragon on every load while the set is
// incomplete. Slugs only — the filenames themselves stay in public/.
const artSlugs = (() => {
  try {
    return readdirSync(resolve(root, 'public/paragon-art'))
      .filter((f) => f.endsWith('.png'))
      .map((f) => f.slice(0, -4))
  } catch {
    return []
  }
})()

// index.html and embed.html are static files, but the address, game version and
// caps they quote must not be typed twice. These tokens are swapped in for both
// `vite dev` and `vite build`, from the same constants the app imports.
const n = (v) => v.toLocaleString('en-US')
const HTML_TOKENS = {
  __SITE_URL__: SITE_URL,
  __SITE_HOST__: SITE_HOST,
  __GAME_UPDATE__: GAME_VERSION.replace(/\.0$/, ''),
  __GAME_VERSION__: GAME_VERSION,
  __PARAGON_COUNT__: String(Object.keys(PARAGONS).length),
  __MAX_POWER__: n(MAX_POWER),
  __POPS_CAP__: n(POWER_LIMITS.pops.maxPower),
  __CASH_CAP__: n(POWER_LIMITS.cash.maxPower),
  __T5_CAP__: n(POWER_LIMITS.t5.maxPower),
}
const htmlTokens = () => ({
  name: 'site-html-tokens',
  transformIndexHtml: {
    order: 'pre',
    handler: (html) =>
      html.replace(/__[A-Z0-9_]+__/g, (token) => HTML_TOKENS[token] ?? token),
  },
})

// https://vite.dev/config/
export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react(), htmlTokens()],
  define: {
    __PARAGON_ART__: JSON.stringify(artSlugs),
  },
  build: isSsrBuild
    ? {}
    : {
        rollupOptions: {
          // Multi-page build: the main app + the standalone embeddable widget.
          input: {
            main: resolve(root, 'index.html'),
            embed: resolve(root, 'embed.html'),
          },
        },
      },
}))
