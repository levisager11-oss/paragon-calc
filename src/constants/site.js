// The one place the site's public address lives.
//
// Everything that prints an absolute URL reads it from here: the canonical and
// Open Graph tags in index.html (via the token plugin in vite.config.js), the
// static pages, sitemap.xml, robots.txt and llms.txt (scripts/generate-pages.js)
// and the exported result image.
//
// Moving to another domain is one command, which rewrites the line below and
// adds the old-host redirect to vercel.json:
//
//   npm run set-domain -- example.com
//
// See "Moving to your own domain" in the README for the two steps that follow.
export const SITE_URL = "https://paragon-calc.vercel.app";

export const SITE_HOST = new URL(SITE_URL).host;
export const SITE_NAME = "BTD6 Paragon Calculator";
export const REPO_URL = "https://github.com/levisager11-oss/paragon-calc";

// The developer's other project, linked from the home page and the static pages.
// Links to it carry rel="noopener" without "noreferrer", so that its own visitor
// statistics can tell who came from here.
export const TOKI_URL = "https://playtoki.app";
