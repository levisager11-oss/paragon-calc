import { describe, it, expect } from "vitest";
import { render } from "../src/entry-server.jsx";
import { PARAGONS, paragonSlug, GAME_VERSION, POWER_RULES_VERSION } from "../src/constants/paragons.js";

// The calculator is rendered to HTML in Node at build time (scripts/prerender.js).
// Any code path that touches window, document or localStorage during render
// throws there, so this is also the guard against reintroducing one.
describe("pre-rendered calculator", () => {
  const html = render();

  it("renders without a browser", () => {
    expect(html).toContain('id="calculator"');
    expect(html.match(/<h1/g)).toHaveLength(1);
  });

  it("carries the content search visitors ask for", () => {
    expect(html).toContain("Degree 100 Paragon requirements");
    expect(html).toContain("How many pops do you need for a Degree 100 Paragon?");
    expect(html).toContain("How Paragon degrees are calculated");
  });

  it("links to every Paragon's page with a real anchor", () => {
    for (const p of Object.values(PARAGONS)) {
      expect(html, p.name).toContain(`href="/paragons/${paragonSlug(p)}"`);
    }
  });

  // "Since Update X" is about when the power rules changed, not about the
  // latest patch: bumping GAME_VERSION must not rewrite history.
  it("dates the power rules to the update that changed them", () => {
    expect(html).toContain(`Update ${GAME_VERSION}`);
    expect(html).toContain(`Since Update ${POWER_RULES_VERSION} that is`);
    expect(html).not.toContain(`Since Update ${GAME_VERSION} `);
  });

  it("formats numbers the same way for every visitor", () => {
    expect(html).toContain("22,500,000");
    expect(html).not.toMatch(/22[.’\s]500[.’\s]000/);
  });
});
