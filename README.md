# BTD6 Paragon Calculator

A free, open-source Paragon degree calculator for **Bloons TD 6** — live at
[paragon-calc.vercel.app](https://paragon-calc.vercel.app/).

Enter what you plan to sacrifice and it tells you the exact Degree (1–100) you
will get, what is being wasted, and the cheapest way to reach the next degree.
Or work backwards: set a target degree and the Goal Planner returns the minimum
inputs to hit it.

- **One design system** — a 4pt spacing scale, three radii and a single accent, shared by the app, the embed widget and the static pages
- **Goal Planner** — reverse-solves a target degree under `leastCash`, `balanced` or `leastPops`
- **Cash optimiser** — moves whole tower sacrifices off the 95%-efficient cash slider
- **Shareable builds** — every build round-trips through the URL; save, embed or export a PNG
- **Public JSON API** — `POST /api/paragon/calculate`, for Discord bots and integrations
- **Static SEO pages** — `/paragons`, `/paragons/<slug>`, `/degrees`, `/faq` and `/about` are pre-rendered HTML
- **Pre-rendered calculator** — the build renders the app into `index.html`, so the page has its content before the bundle runs
- **Co-op lobby size and Paragon Boost** — 2–4 players set the extra-Tier-5 ceiling; the perk adds 25 degrees (max 100)

## The formula

A Paragon's degree comes from **Paragon Power Points**, capped at **200,000** at
Degree 100.

| Source | Rate | Cap |
| --- | --- | --- |
| Pops & Income | 1 power per 180 pops; $1 income = 4 pops (so $45 = 1 power) | 125,000 (22.5M pops) |
| Cash invested | 20,000 power per base price spent (slider costs 5% more) | 80,000 (4× base price) |
| Extra Tier 5s | 6,000 power each, beyond the three the Paragon consumes | 50,000 |
| Geraldo's Paragon Power Totems | 2,000 power each | uncapped |

Version 57.0 reworked these. It removed the old **Sacrificed upgrade tiers**
source (100 power per tier, capped at 10,000) and raised the Pops & Income cap
from 90,000 to 125,000 and the Cash cap from 60,000 (3× the price) to 80,000 (4×).
The cash slider's limit therefore moved from 3.15× to 4.2× the base price. All
of these live in `POWER_LIMITS` and its derived constants in
`src/constants/paragons.js`; nothing else types them.

Extra Tier 5s are limited by lobby size. Every player fields three Tier 5s of
the tower and the Paragon consumes three, so the ceiling is **3 × players − 3**:
0 solo, 3 in two-player co-op, 6 in three-player and 9 in a full four-player
game. Two Paragons get one more on top, because their tower is allowed a
duplicate of a Tier 5 upgrade — the Dart Monkey via the *Master Double Cross*
Monkey Knowledge, and the Ice Monkey via a level 13+ *Silas*. Both are declared
as `soloExtraT5Source` on the paragon, not hardcoded in the engine.

Degrees 2–99 sit on the community-documented cubic:

```
power(D) = round((50·D³ + 5025·D² + 168324·D + 843000) / 600)
```

It has to be `round`: the cubic never lands on a whole number, and on 48 of the
98 degrees its fractional part is above .5, so flooring puts the threshold one
power below the published table (Degree 6 is 3,408, not 3,407) — enough to
report the wrong degree for a build sitting exactly on a boundary.

Degree 1 is 0 power and Degree 100 is a flat 200,000 — the cubic only reaches
196,542 at D=100, so the last step is larger than the curve implies. That is
real in-game behaviour, and `test/calculator.test.js` pins it against the
documented values:

| Fact (v57.0) | Value |
| --- | --- |
| Cash investment alone, maxed | 80,000 power → **Degree 65** |
| Damage & income alone, maxed | 125,000 power → **Degree 81** |
| Maxed solo Paragon, no totems | 205,000 power → **Degree 100** |
| Damage needed for Degree 100 with cash maxed | **21,600,000** |
| Cash needed for Degree 100 with damage maxed | **3.75×** the base price |

The pre-v57 solo ceilings (160,000 → Degree 91, 166,000 → Degree 92, 178,000 →
Degree 95) are kept as checks on the curve itself, which v57.0 did not change.

The whole 100-row threshold table is reproduced exactly, not just these anchors.
If a balance patch moves any of it, that test file is the place to start — and
`src/utils/calculator.js` is the single implementation. The API imports it
rather than keeping its own copy, and `test/parity.test.js` enforces that.

Difficulty scales the base price by 0.85× (Easy), 1.00× (Medium), 1.08× (Hard)
and 1.20× (Impoppable). Every Paragon's scaled price is already a whole $5, so
the rounding in `getBasePrice` never has to correct anything.

Tower prices are the exception: BTD6 applies the difficulty multiplier to each
upgrade and rounds each one (ties round up: a $350 tower is $300 on Easy), so
scaling a tower's total instead lands a few dollars off. The priciest legal non-Tier-5 sacrifice — a Tier 4 with a +2 crosspath, the
largest chunk the cash optimiser can move off the slider — is therefore stored
per difficulty as `maxT4Cost`, not derived.

Prices, power caps and the Paragon roster are current as of BTD6 **v58.0**
(1 December 2026). The power rules date from **v57.0**, which also added the
Sniper Monkey's S.P.I.D.E.R. Monkey ($800,000 on Medium); v58.0 kept them, added
no Paragon, and only moved a few upgrade prices (see the note on `GAME_VERSION`
in `src/constants/paragons.js`). Copy that says "since Update X" reads
`POWER_RULES_VERSION`, not `GAME_VERSION`.

## Design system

Every visual value lives in the token block at the top of `src/index.css`.
Nothing below that block invents its own.

| | |
| --- | --- |
| Spacing | 4pt scale, `--s-1` (4px) to `--s-20` (80px). Everything that separates two elements is a token; the only literals are optical icon alignment and slider-thumb geometry. |
| Radii | `--r-sm` 6px, `--r-md` 10px, `--r-lg` 16px, plus `--r-pill` for capsules and circles |
| Type | Space Grotesk for headings, Inter for body, self-hosted from `public/fonts/` (no Google Fonts request); seven steps, every line-height on the 4pt grid |
| Colour | Flat `#0B0D12` canvas, three text weights, one accent (`#2E7DF6`); amber/green/red carry state only |
| Tower classes | BTD6's Primary/Military/Magic/Support colours, used on 12px chips only |
| Elevation | One neutral shadow, for surfaces that float (dropdowns, dialogs). Everything else separates with a border. |
| Motion | 120ms and 200ms on one curve, on hover and focus only |

Light mode flips the tokens; no component carries a light-mode override. The
theme is applied before first paint by an inline script in `index.html`, and the
static pages read the same `localStorage` key so they match the app.

Two surfaces keep their own copy of the tokens because they build as separate
documents: `src/components/EmbedCalculator.css` (the `/embed` widget) and the
`BASE_CSS` block in `scripts/generate-pages.js` (the static pages). The values
are identical — change one, change all three.

There is one calculator, at `/`. The old `/classic` and `/ticket` addresses
redirect to it in `vercel.json`, so links shared before still open their build.

### Paragon artwork

Drop one PNG per Paragon into `public/paragon-art/` and it is picked up
everywhere — the search dropdown, the active build chip, the related-paragon
chips, saved builds, the exported result card and the static Paragon pages.
Nothing else needs editing; commit the files and redeploy.

Name each file for the Paragon's slug — the same slug as its `/paragons/<slug>`
page:

```
apex-plasma-master.png                    magus-perfectus.png
glaive-dominus.png                        goliath-doomship.png
ascended-shadow.png                       crucible-of-steel-and-flame.png
navarch-of-the-seas.png                   mega-massive-munitions-factory.png
nautic-siege-core.png                     ballistic-obliteration-missile-bunker.png
master-builder.png                        herald-of-everfrost.png
root-of-all-nature.png                    spider-monkey.png
```

**128×128 PNG, transparent, square.** That covers every size the app renders at:
the 32px tiles at 2x, and the 64px hero on a Paragon page at 2x. Art is drawn
with `object-fit: contain`, so a non-square source is letterboxed in its tile
rather than cropped.

Artwork is optional and resolves per Paragon, so a partial set is fine — any
Paragon without a file keeps its emoji. `vite.config.js` reads the folder at
build time and injects the list of slugs that have art, so the app never
requests a file that isn't there; `scripts/generate-pages.js` does the same
check on disk, so the static pages never emit a broken image.

Bloons TD 6 artwork is Ninja Kiwi's. Whatever lands here is redistributed from a
public site, so confirm you have the right to use it before shipping.

## Development

```bash
npm install
npm run dev        # vite dev server
npm run lint       # eslint
npm test           # vitest
npm run build      # vite build, pre-render the calculator, generate the static pages into dist/
npm run preview    # serve dist/
```

Two generators are dev-time only; their output is committed so production builds
stay dependency-free:

```bash
npm run gen:pages    # the static pages, 404.html, sitemap.xml, robots.txt and llms.txt (also run by `build`)
npm run gen:images   # public/og-image.png and the PWA icons — needs Chromium (see CHROME_BIN)
```

### Layout

```
src/utils/calculator.js      the engine — degree curve, power caps, reverse solver
src/constants/paragons.js    paragon roster, costs and power limits (single source of truth)
src/constants/faq.js         FAQ copy; numbers are computed from the engine, not typed
src/constants/site.js        the site's public address — the only place it is written
src/index.css                design tokens + every component style
src/App.jsx                  the calculator
src/components/              embed widget, build toolbar, Degree 100 answers, Paragon links
api/                         serverless handlers; api/_lib/shared.js re-exports the engine
scripts/prerender.js         renders the calculator into dist/index.html after `vite build`
scripts/generate-pages.js    static SEO pages, 404 page, sitemap, robots.txt, llms.txt
scripts/generate-images.js   social card + PWA icons
scripts/set-domain.js        moves the site to another domain (see below)
```

### How pages are served

`vercel.json` turns on `cleanUrls` and turns off trailing slashes, so every page
has exactly one address (`/paragons/`, `/index.html` and `/embed.html` redirect
to `/paragons`, `/` and `/embed`). There is no catch-all rewrite: an address
that matches no file gets `404.html` with a real 404 status, instead of the
calculator with a 200.

The calculator is pre-rendered but not hydrated. `src/main.jsx` mounts with
`createRoot`, which swaps the pre-rendered markup for an identical tree, so the
stored theme and shared-build links cannot cause hydration mismatches. A link
that carries a build (`?paragon=…`) shows a neutral skeleton until the bundle
has loaded, because the pre-rendered markup is the default build.

### Moving to your own domain

The address is written once, in `src/constants/site.js`. To move:

1. Add the domain to the project in Vercel (Project → Settings → Domains) and
   wait until it serves the site. Keep the old `vercel.app` domain attached.
2. Run `npm run set-domain -- example.com`. It rewrites `SITE_URL` and adds a
   permanent redirect from the old host to `vercel.json`. Commit and deploy.
3. Re-render the social card, which prints the host: `npm run gen:images`.
4. In Google Search Console, add the new domain as a property, submit its
   `sitemap.xml`, and use Settings → Change of address on the old property.

Do step 1 first: once step 2 is deployed, the old address redirects to the new
one whether or not it works yet.

## API

```bash
curl -X POST https://paragon-calc.vercel.app/api/paragon/calculate \
  -H 'Content-Type: application/json' \
  -d '{"tower":"Ninja Monkey","pops":2400000,"cash_spent":420000}'
```

`tower` accepts a tower name, a Paragon name or a Paragon id. Everything else is
optional: `pops`, `income`, `cash_spent`, `slider_cash`, `tier5_count`,
`geraldo_totems`, `player_count` (1–4), `difficulty`, `paragon_boost` (boolean;
adds 25 degrees, capped at 100 — the response then also reports `base_degree`).

`upgrade_count` is still accepted so older clients keep working, but since v57.0
it contributes nothing and the response carries an `upgrades_ignored` warning;
`breakdown.upgrades` stays in the response as a fixed zero. `formula_version` is
`2.0` and `formula_revision` is `btd6-v58.0`.

`player_count` sizes the lobby, and therefore the extra-Tier-5 ceiling: a
two-player game allows 3, not the 9 a four-player game does. The web UI has the
same 2–4 player choice in co-op.

The response carries the degree, total power, a per-source breakdown with cap
flags, warnings for anything wasted or disallowed, and the rate-limit state.

`GET /api/paragon/version` lists the valid towers, difficulties and limits.
`GET /api/health` is a liveness check.

**Rate limits:** 60 requests/minute per IP, or 300 with a valid `X-API-Key` when
`PARAGON_API_KEYS` is set. Limits are per serverless instance and therefore
best-effort — use the `X-RateLimit-*` response headers to self-throttle. The
limiter keys on `X-Forwarded-For`, which a determined caller can spoof; it is
abuse-dampening, not a security control.

## License & attribution

Not affiliated with Ninja Kiwi. Bloons TD 6 is a trademark of Ninja Kiwi.
Game data is community-documented; see the anchor values above for how the
formula is verified.
