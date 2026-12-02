/**
 * Moves the site to another domain in one step.
 *
 *   npm run set-domain -- example.com
 *
 * It does two things:
 *
 *   1. rewrites SITE_URL in src/constants/site.js, which every canonical tag,
 *      Open Graph URL, sitemap entry and JSON-LD block is built from;
 *   2. adds a permanent redirect to vercel.json that sends every address on the
 *      old host to the same address on the new one, so links and rankings the
 *      old host has earned follow the site.
 *
 * The domain itself still has to be added to the Vercel project first — see
 * "Moving to your own domain" in the README. Running it again with another
 * domain chains correctly: every former host redirects straight to the new one.
 */

import { fileURLToPath } from "node:url";
import path from "node:path";
import { readFileSync, writeFileSync } from "node:fs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SITE_FILE = path.join(ROOT, "src", "constants", "site.js");
const VERCEL_FILE = path.join(ROOT, "vercel.json");
const SITE_URL_LINE = /^export const SITE_URL = "https:\/\/([^"/]+)";$/m;

// Marks the redirects this script owns, so a later run can retarget them.
const isHostRedirect = (r) =>
  r.source === "/:path*" && Array.isArray(r.has) && r.has.length === 1 && r.has[0].type === "host";

/** Accepts "example.com", "https://example.com/" and the like; returns the bare host. */
export function normaliseHost(input) {
  const raw = String(input || "").trim().toLowerCase();
  const host = raw.replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  // Labels of letters, digits and hyphens, at least one dot, no port or path.
  if (!/^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/.test(host)) {
    throw new Error(`"${input}" is not a domain name. Pass something like example.com.`);
  }
  return host;
}

/** The new contents of site.js and vercel.json for a move to `host`. Pure, for the tests. */
export function planMove(siteSource, vercelConfig, host) {
  const match = siteSource.match(SITE_URL_LINE);
  if (!match) throw new Error("Could not find the SITE_URL line in src/constants/site.js.");
  const oldHost = match[1];
  if (oldHost === host) return { changed: false, oldHost };

  const redirects = vercelConfig.redirects ?? [];
  const formerHosts = redirects.filter(isHostRedirect).map((r) => r.has[0].value);
  // The host being moved to must not keep a redirect pointing away from itself.
  const hosts = [...new Set([...formerHosts, oldHost])].filter((h) => h !== host);

  const hostRedirects = hosts.map((value) => ({
    source: "/:path*",
    has: [{ type: "host", value }],
    destination: `https://${host}/:path*`,
    permanent: true,
  }));

  return {
    changed: true,
    oldHost,
    siteSource: siteSource.replace(SITE_URL_LINE, `export const SITE_URL = "https://${host}";`),
    // Host redirects go first: they must win before any path-only rule runs.
    vercelConfig: { ...vercelConfig, redirects: [...hostRedirects, ...redirects.filter((r) => !isHostRedirect(r))] },
  };
}

function main() {
  const host = normaliseHost(process.argv[2]);
  const plan = planMove(
    readFileSync(SITE_FILE, "utf8"),
    JSON.parse(readFileSync(VERCEL_FILE, "utf8")),
    host
  );
  if (!plan.changed) {
    console.log(`The site already uses ${host}. Nothing to change.`);
    return;
  }
  writeFileSync(SITE_FILE, plan.siteSource, "utf8");
  writeFileSync(VERCEL_FILE, JSON.stringify(plan.vercelConfig, null, 2) + "\n", "utf8");
  console.log(`Site address changed from ${plan.oldHost} to ${host}.`);
  console.log(`vercel.json now redirects ${plan.oldHost} to it. Commit both files and deploy.`);
  console.log(`Then tell Google: Search Console → Settings → Change of address.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}
