import { PARAGONS, paragonSlug } from "../constants/paragons.js";
import { getBasePrice } from "../utils/calculator.js";
import ParagonIcon from "./ParagonIcon.jsx";

const ROSTER = Object.values(PARAGONS);

/**
 * Real links to every Paragon's own page. The picker at the top of the
 * calculator is made of buttons, which neither a crawler nor "open in new tab"
 * can follow; this is the crawlable way from the calculator to the guides.
 */
export default function ParagonLinks() {
  return (
    <section className="paragon-links" aria-labelledby="paragon-links-title">
      <h2 id="paragon-links-title" className="paragon-selector-title">
        All {ROSTER.length} Paragons
      </h2>
      <p className="more-games-text">
        Prices on every difficulty, abilities and the Degree 100 requirements for each one.
      </p>
      <ul className="paragon-links-grid">
        {ROSTER.map((p) => (
          <li key={p.id}>
            <a className="paragon-link" href={`/paragons/${paragonSlug(p)}`}>
              <ParagonIcon paragon={p} size={32} />
              <span className="paragon-link-text">
                <span className="paragon-link-name">{p.name}</span>
                <span className="paragon-link-sub">
                  {p.tower} Paragon · ${getBasePrice(p.mediumCost, "medium").toLocaleString("en-US")}
                </span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
