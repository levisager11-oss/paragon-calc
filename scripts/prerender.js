/**
 * Pre-renders the calculator into dist/index.html.
 *
 * `vite build` emits an index.html whose #root holds only a loading skeleton,
 * so everything on the page — the guide, the Degree 100 answers, the links to
 * every Paragon — existed only after the bundle had run. This step renders the
 * app once in Node, in its default state, and writes that markup into #root:
 * the content is in the HTML a crawler or a slow phone receives first.
 *
 * The client does not hydrate. src/main.jsx still mounts with createRoot, which
 * replaces the pre-rendered markup with an identical tree in one frame; that
 * sidesteps every hydration mismatch (stored theme, shared-build URLs) at the
 * cost of rebuilding a DOM that is cheap to build.
 *
 * Run after `vite build` (see package.json).
 *
 * Usage:  node scripts/prerender.js [outDir]   (outDir defaults to dist)
 */

import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import { readFileSync, writeFileSync, rmSync } from "node:fs";
import { build } from "vite";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = path.resolve(ROOT, process.argv[2] || "dist");
// Inside the project but outside node_modules, so the bundle is covered by the
// root package.json's "type": "module" on every Node version.
const SSR_DIR = path.join(ROOT, ".prerender");
const MARKER = "<!--prerender-->";

async function main() {
  const indexPath = path.join(OUT_DIR, "index.html");
  const html = readFileSync(indexPath, "utf8");
  if (!html.includes(MARKER)) {
    throw new Error(`${path.relative(ROOT, indexPath)} has no ${MARKER} marker — was it already pre-rendered?`);
  }

  // A throwaway server build of the app, using the project's own Vite config so
  // the JSX transform and the __PARAGON_ART__ define match the client bundle.
  await build({
    root: ROOT,
    logLevel: "warn",
    build: {
      ssr: "src/entry-server.jsx",
      outDir: SSR_DIR,
      emptyOutDir: true,
      copyPublicDir: false,
    },
  });

  let markup;
  try {
    const { render } = await import(pathToFileURL(path.join(SSR_DIR, "entry-server.js")).href);
    markup = render();
  } finally {
    rmSync(SSR_DIR, { recursive: true, force: true });
  }

  // A render that silently produced an error page or an empty shell must fail
  // the build rather than ship: check for content only the full page has.
  for (const needle of ["<h1", 'id="calculator"', 'id="degree-100"', 'href="/paragons/']) {
    if (!markup.includes(needle)) {
      throw new Error(`Pre-rendered markup is missing ${needle}; refusing to write it.`);
    }
  }

  writeFileSync(indexPath, html.replace(MARKER, () => `<div class="prerendered">${markup}</div>`), "utf8");
  console.log(`Pre-rendered the calculator into ${path.relative(ROOT, indexPath)} (${(markup.length / 1024).toFixed(1)} kB of markup)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
