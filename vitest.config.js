import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config.js'

// Vitest runs on its own bundled Vite, which does not pick up the automatic JSX
// runtime from the app's React plugin. test/prerender.test.jsx renders the app,
// so the transform is switched on here; everything else comes from vite.config.js.
export default mergeConfig(
  viteConfig({ isSsrBuild: false }),
  defineConfig({
    esbuild: { jsx: 'automatic' },
    test: { environment: 'node' },
  })
)
