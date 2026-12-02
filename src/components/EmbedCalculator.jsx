import { useState, useMemo } from "react";
import { PARAGONS, DIFFICULTY_MULTIPLIERS, MAX_EQUIVALENT_POPS, SLIDER_CAP_MULTIPLE } from "../constants/paragons.js";
import { calculateParagonData, getBasePrice, maxT5sFor, MAX_POWER } from "../utils/calculator.js";
import { decodeState, buildShareUrl } from "../utils/shareState.js";
import { parseWholeNumber } from "../utils/number.js";

// The three capped power sources. Colour is not identity here: every bar is the
// accent until its source hits its ceiling, which is the one thing worth
// signalling at this size.
const BREAKDOWN = [
  { key: "pops", label: "Pops & income" },
  { key: "cash", label: "Cash invested" },
  { key: "t5", label: "Extra Tier 5s" },
];

const clampNum = (v, min, max) => {
  const n = parseWholeNumber(v);
  return Math.min(max, Math.max(min, n));
};

/**
 * Compact, ad-free calculator for embedding via <iframe> on other sites. Reads
 * its initial build from the URL (shared share-state), stays interactive, and
 * links back to the full calculator with the current build preserved.
 */
export default function EmbedCalculator() {
  const initial = useMemo(() => decodeState(window.location.search), []);
  const [paragonId, setParagonId] = useState(initial.paragon);
  const [difficulty, setDifficulty] = useState(initial.difficulty);
  const [gameMode, setGameMode] = useState(initial.gameMode);
  const [pops, setPops] = useState(initial.pops);
  const [income, setIncome] = useState(initial.income);
  const [extraT5s, setExtraT5s] = useState(initial.extraT5s);
  const [sacrificedTowerCash, setSacrificedTowerCash] = useState(initial.sacrificedTowerCash);
  const [sliderCash, setSliderCash] = useState(initial.sliderCash);
  const [totems, setTotems] = useState(initial.totems);

  const paragon = PARAGONS[paragonId] || PARAGONS.apex_plasma_master;
  // Lobby size and the Paragon Boost perk come from the shared link; the
  // widget has no room for their controls, but must not drop them.
  const { playerCount, paragonBoost } = initial;
  const maxT5 = maxT5sFor(paragon, gameMode, playerCount);
  const effT5 = Math.min(extraT5s, maxT5);
  const basePrice = getBasePrice(paragon.mediumCost, difficulty);

  const results = useMemo(
    () => calculateParagonData({
      paragon, difficulty, gameMode, playerCount, pops, income,
      extraT5s: effT5, sacrificedTowerCash, sliderCash, totems, paragonBoost,
    }),
    [paragon, difficulty, gameMode, playerCount, pops, income, effT5, sacrificedTowerCash, sliderCash, totems, paragonBoost]
  );

  const fullUrl = buildShareUrl(
    { paragon: paragonId, difficulty, gameMode, playerCount, paragonBoost, pops, income, extraT5s: effT5, sacrificedTowerCash, sliderCash, totems },
    { path: "/" }
  );

  return (
    <div className="embed">
      <div className="embed-top">
        <a className="embed-brand" href={fullUrl} target="_blank" rel="noopener noreferrer">
          <img src="/logo-96.png" alt="" width="22" height="22" /> BTD6 Paragon Calculator
        </a>
        <span className="embed-deg">Degree <strong>{results.degree}</strong></span>
      </div>

      <div className="embed-grid">
        <div className="embed-gauge">
          <div
            className={`embed-ring ${results.degree === 100 ? "is-complete" : ""}`}
            style={{ "--pct": Math.min(100, (results.totalPower / MAX_POWER) * 100) }}
            role="img"
            aria-label={`Degree ${results.degree}. ${results.totalPower.toLocaleString("en-US")} of ${MAX_POWER.toLocaleString("en-US")} power points.`}
          >
            <span className="embed-ring-deg">{results.degree}</span>
            <span className="embed-ring-pow">
              {results.totalPower.toLocaleString("en-US")}<br />/ {MAX_POWER.toLocaleString("en-US")}
            </span>
          </div>
          <div className="embed-bars">
            {BREAKDOWN.map((b) => {
              const pb = results.powerBreakdown[b.key];
              return (
                <div
                  key={b.key}
                  className={`embed-bar-row ${pb.capped ? "is-wasting" : pb.power >= pb.max ? "is-capped" : ""}`}
                >
                  <span className="embed-bar-label">{b.label}</span>
                  <span className="embed-bar-track">
                    <span className="embed-bar-fill" style={{ width: `${Math.min(100, pb.pct || 0)}%` }} />
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="embed-controls">
          <select className="embed-select" value={paragonId} onChange={(e) => setParagonId(e.target.value)} aria-label="Paragon">
            {Object.values(PARAGONS).map((p) => (
              <option key={p.id} value={p.id}>{p.icon} {p.name}</option>
            ))}
          </select>

          <div className="embed-row2">
            <select className="embed-select" value={difficulty} onChange={(e) => setDifficulty(e.target.value)} aria-label="Difficulty">
              {Object.keys(DIFFICULTY_MULTIPLIERS).map((k) => (
                <option key={k} value={k}>{DIFFICULTY_MULTIPLIERS[k].name}</option>
              ))}
            </select>
            <div className="embed-toggle">
              <button className={gameMode === "solo" ? "on" : ""} onClick={() => setGameMode("solo")}>Solo</button>
              <button className={gameMode === "coop" ? "on" : ""} onClick={() => setGameMode("coop")}>Co-op</button>
            </div>
          </div>

          <div className="embed-fields">
            <Field label="Pops" value={pops} onChange={(v) => setPops(clampNum(v, 0, MAX_EQUIVALENT_POPS))} />
            <Field label="Income ($)" value={income} onChange={(v) => setIncome(clampNum(v, 0, MAX_EQUIVALENT_POPS / 4))} />
            <Field label="Extra Tier 5s" value={effT5} onChange={(v) => setExtraT5s(clampNum(v, 0, maxT5))} disabled={maxT5 === 0} />
            <Field label="Sacrifice ($)" value={sacrificedTowerCash} onChange={(v) => setSacrificedTowerCash(clampNum(v, 0, 100000000))} />
            <Field label="Slider ($)" value={sliderCash} onChange={(v) => setSliderCash(clampNum(v, 0, Math.round(basePrice * SLIDER_CAP_MULTIPLE)))} />
            <Field label="Totems" value={totems} onChange={(v) => setTotems(clampNum(v, 0, 1000))} />
          </div>
        </div>
      </div>

      <a className="embed-cta" href={fullUrl} target="_blank" rel="noopener noreferrer">Open the full calculator</a>
    </div>
  );
}

function Field({ label, value, onChange, disabled }) {
  return (
    <label className={`embed-field ${disabled ? "disabled" : ""}`}>
      <span>{label}</span>
      <input
        type="text"
        inputMode="numeric"
        disabled={disabled}
        value={value.toLocaleString("en-US")}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
