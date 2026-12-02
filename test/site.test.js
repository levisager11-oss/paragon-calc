import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SITE_URL, SITE_HOST } from "../src/constants/site.js";
import { normaliseHost, planMove } from "../scripts/set-domain.js";
import { degreeStats } from "../src/utils/degreeStats.js";
import { normalizeState, DEFAULT_STATE } from "../src/utils/shareState.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8");

const walk = (dir) =>
  readdirSync(path.join(ROOT, dir)).flatMap((name) => {
    const rel = path.join(dir, name);
    return statSync(path.join(ROOT, rel)).isDirectory() ? walk(rel) : [rel];
  });

describe("the site address", () => {
  it("is an https origin with no trailing slash", () => {
    expect(SITE_URL).toMatch(/^https:\/\/[a-z0-9.-]+$/);
    expect(SITE_HOST).toBe(SITE_URL.replace("https://", ""));
  });

  // The address used to be typed into index.html, robots.txt, the page
  // generator and the share image separately, so a domain move would have left
  // canonical tags pointing at the old host. Only site.js may spell it out.
  it("is written in exactly one source file", () => {
    const sources = [
      "index.html", "embed.html", "vercel.json", "vite.config.js",
      ...walk("src"), ...walk("scripts"), ...walk("api"),
      ...walk("public").filter((f) => /\.(txt|json|xml|html|css)$/.test(f)),
    ].filter((f) => /\.(js|jsx|html|json|css|txt|xml)$/.test(f));

    const offenders = sources.filter(
      (f) => f !== path.join("src", "constants", "site.js") && read(f).includes(SITE_HOST)
    );
    expect(offenders).toEqual([]);
  });
});

describe("set-domain", () => {
  const site = 'export const SITE_URL = "https://old.example.app";\n';
  const vercel = { cleanUrls: true, redirects: [{ source: "/classic", destination: "/", permanent: true }] };

  it("accepts a bare host, a URL or mixed case, and rejects anything else", () => {
    expect(normaliseHost("Example.com")).toBe("example.com");
    expect(normaliseHost("https://btd6-paragon.example.co.uk/")).toBe("btd6-paragon.example.co.uk");
    for (const bad of ["", "localhost", "example", "exa mple.com", "example.com:8080", "-bad.com", "a..b.com"]) {
      expect(() => normaliseHost(bad), bad).toThrow();
    }
  });

  it("rewrites the address and redirects the old host first", () => {
    const plan = planMove(site, vercel, "new.example.com");
    expect(plan.changed).toBe(true);
    expect(plan.oldHost).toBe("old.example.app");
    expect(plan.siteSource).toBe('export const SITE_URL = "https://new.example.com";\n');
    expect(plan.vercelConfig.redirects).toEqual([
      {
        source: "/:path*",
        has: [{ type: "host", value: "old.example.app" }],
        destination: "https://new.example.com/:path*",
        permanent: true,
      },
      { source: "/classic", destination: "/", permanent: true },
    ]);
    expect(plan.vercelConfig.cleanUrls).toBe(true);
  });

  it("does nothing when the site is already on that host", () => {
    expect(planMove(site, vercel, "old.example.app")).toEqual({ changed: false, oldHost: "old.example.app" });
  });

  it("sends every former host straight to the newest one, never through a chain", () => {
    const first = planMove(site, vercel, "second.example.com");
    const second = planMove(first.siteSource, first.vercelConfig, "third.example.com");
    const hostRules = second.vercelConfig.redirects.filter((r) => r.has);
    expect(hostRules.map((r) => r.has[0].value)).toEqual(["old.example.app", "second.example.com"]);
    expect(hostRules.every((r) => r.destination === "https://third.example.com/:path*")).toBe(true);
  });

  it("drops the redirect for a host the site moves back to", () => {
    const away = planMove(site, vercel, "second.example.com");
    const back = planMove(away.siteSource, away.vercelConfig, "old.example.app");
    const hostRules = back.vercelConfig.redirects.filter((r) => r.has);
    expect(hostRules.map((r) => r.has[0].value)).toEqual(["second.example.com"]);
    expect(hostRules[0].destination).toBe("https://old.example.app/:path*");
  });

  it("matches the real SITE_URL line in site.js", () => {
    const plan = planMove(read("src/constants/site.js"), JSON.parse(read("vercel.json")), "example.com");
    expect(plan.changed).toBe(true);
    expect(plan.oldHost).toBe(SITE_HOST);
  });
});

describe("vercel.json", () => {
  const config = JSON.parse(read("vercel.json"));

  // A catch-all rewrite to /index.html answered every unknown address with the
  // calculator and a 200. Unknown addresses must fall through to 404.html.
  it("has no catch-all rewrite to the app shell", () => {
    const rewrites = config.rewrites ?? [];
    expect(rewrites.filter((r) => r.destination === "/index.html")).toEqual([]);
  });

  it("serves one address per page", () => {
    expect(config.cleanUrls).toBe(true);
    expect(config.trailingSlash).toBe(false);
  });
});

describe("index.html", () => {
  const html = read("index.html");

  it("keeps the marker the pre-render step fills in", () => {
    expect(html.match(/<!--prerender-->/g)).toHaveLength(1);
  });

  it("loads no advertising script", () => {
    expect(html).not.toMatch(/adsbygoogle|googlesyndication|ca-pub-/);
  });
});

describe("degreeStats", () => {
  it("is neutral at Degree 1", () => {
    expect(degreeStats(1)).toEqual({ damagePct: 0, damageFlat: 0, pierceFlat: 0, cooldownPct: 100, boss: 1 });
  });

  it("matches the documented Degree 100 values", () => {
    const top = degreeStats(100);
    expect(top.damagePct).toBe(100);
    expect(top.damageFlat).toBe(10);
    expect(top.pierceFlat).toBe(10);
    expect(top.boss).toBe(2.25);
    // 1 / (1 + 0.704) — the 0.5869 attack-cooldown multiplier players quote.
    expect(top.cooldownPct / 100).toBeCloseTo(0.5869, 4);
  });

  it("steps boss damage only on multiples of 20", () => {
    expect([19, 20, 39, 40, 59, 60, 79, 80, 99].map((d) => degreeStats(d).boss))
      .toEqual([1, 1.25, 1.25, 1.5, 1.5, 1.75, 1.75, 2, 2]);
  });
});

describe("normalizeState", () => {
  it("replaces a Paragon the roster no longer has instead of passing it through", () => {
    const out = normalizeState({ ...DEFAULT_STATE, paragon: "retired_paragon", pops: 1000 });
    expect(out.paragon).toBe(DEFAULT_STATE.paragon);
    expect(out.pops).toBe(1000);
  });

  it("turns anything that is not a build into the default build", () => {
    for (const junk of [null, undefined, "x", 7, []]) {
      expect(normalizeState(junk)).toEqual(DEFAULT_STATE);
    }
  });

  it("clamps out-of-range numbers and keeps a valid build as it is", () => {
    expect(normalizeState({ ...DEFAULT_STATE, totems: -5, extraT5s: 99 })).toMatchObject({ totems: 0, extraT5s: 9 });
    const valid = { ...DEFAULT_STATE, paragon: "glaive_dominus", difficulty: "hard", gameMode: "coop", playerCount: 2, pops: 5 };
    expect(normalizeState(valid)).toEqual(valid);
  });
});
