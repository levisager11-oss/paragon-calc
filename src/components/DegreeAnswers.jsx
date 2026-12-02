import { Trophy } from "lucide-react";
import {
  POWER_LIMITS, CASH_POWER_PER_BASE_PRICE, MAX_EQUIVALENT_POPS, CASH_CAP_MULTIPLE,
  POWER_RULES_VERSION,
} from "../constants/paragons.js";
import {
  MAX_POWER, getBasePrice, cashForPower, calculateDegreeFromPower, maxT5sFor,
} from "../utils/calculator.js";
import { degreeStats } from "../utils/degreeStats.js";

const n = (v) => Math.round(v).toLocaleString("en-US");
const TOTEM_POWER = 2000;

// Every figure below is worked out from the engine's own limits, so a balance
// patch that changes POWER_LIMITS rewrites these answers with it.
const POPS_CAP_DEGREE = calculateDegreeFromPower(POWER_LIMITS.pops.maxPower);
const TOTEMS_ALONE = Math.ceil(MAX_POWER / TOTEM_POWER);
const POPS_PER_TOTEM = TOTEM_POWER * POWER_LIMITS.pops.popDivisor;
const TOP = degreeStats(100);

/**
 * The questions people actually arrive with — what Degree 100 takes in pops,
 * cash and totems — answered in plain text under the calculator. The cash
 * figures follow the Paragon and difficulty chosen above.
 */
export default function DegreeAnswers({ paragon, difficulty, difficultyName }) {
  const basePrice = getBasePrice(paragon.mediumCost, difficulty);
  const cashToFill = basePrice * CASH_CAP_MULTIPLE;
  const coopT5s = maxT5sFor(paragon, "coop", 4);

  // What is left for pops once cash is maxed, and for cash once pops are
  // maxed, in solo play. The Dart Monkey and Ice Monkey can absorb one extra
  // Tier 5 solo, which the Goal Planner above counts — so both answers have to
  // count it too, or they would disagree with the planner and with each other.
  const soloT5s = maxT5sFor(paragon, "solo");
  const soloT5Power = Math.min(POWER_LIMITS.t5.maxPower, soloT5s * POWER_LIMITS.t5.pointsPerExtra);
  const soloT5Clause = soloT5s > 0 ? ` and the one extra Tier 5 the ${paragon.tower} can absorb solo` : "";
  const popsWithMaxCash =
    (MAX_POWER - POWER_LIMITS.cash.maxPower - soloT5Power) * POWER_LIMITS.pops.popDivisor;
  const cashPowerLeft = MAX_POWER - POWER_LIMITS.pops.maxPower - soloT5Power;
  const cashMultipleLeft = +(cashPowerLeft / CASH_POWER_PER_BASE_PRICE).toFixed(2);
  const cashWithMaxPops = cashForPower(cashPowerLeft, CASH_POWER_PER_BASE_PRICE / basePrice);
  const totemsInsteadOfCash = Math.ceil(cashPowerLeft / TOTEM_POWER);

  return (
    <section className="guide-card" aria-labelledby="degree-100-title" id="degree-100">
      <h2 className="paragon-selector-title" id="degree-100-title">
        <Trophy size={20} aria-hidden="true" /> Degree 100 Paragon requirements
      </h2>
      <p className="section-lede">
        Degree 100 is the highest Paragon degree in Bloons TD 6, and it takes{" "}
        <strong>{n(MAX_POWER)} Paragon power</strong>. Since Update {POWER_RULES_VERSION} that is
        within reach in solo play without Geraldo. This is what fills each source:
      </p>

      <div className="table-scroll">
        <table className="req-table">
          <thead>
            <tr>
              <th scope="col">Source</th>
              <th scope="col">What fills it</th>
              <th scope="col">Power</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Pops &amp; income</th>
              <td>{n(MAX_EQUIVALENT_POPS)} pops, or ${n(MAX_EQUIVALENT_POPS / 4)} of cash generated</td>
              <td>{n(POWER_LIMITS.pops.maxPower)}</td>
            </tr>
            <tr>
              <th scope="row">Cash invested</th>
              <td>
                {CASH_CAP_MULTIPLE}× the Paragon&rsquo;s price in sacrificed towers — ${n(cashToFill)} for{" "}
                {paragon.name} on {difficultyName}
              </td>
              <td>{n(POWER_LIMITS.cash.maxPower)}</td>
            </tr>
            <tr>
              <th scope="row">Extra Tier 5s</th>
              <td>
                {n(POWER_LIMITS.t5.pointsPerExtra)} power each; a four-player co-op game allows {coopT5s} for
                the {paragon.tower}
              </td>
              <td>{n(POWER_LIMITS.t5.maxPower)}</td>
            </tr>
            <tr>
              <th scope="row">Geraldo&rsquo;s totems</th>
              <td>{n(TOTEM_POWER)} power per Paragon Power Totem</td>
              <td>No cap</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="answers-grid">
        <div className="answer">
          <h3>How many pops do you need for a Degree 100 Paragon?</h3>
          <p>
            <strong>{n(popsWithMaxCash)} pops</strong> with cash maxed{soloT5Clause}. Pops on their own are
            not enough: the category stops counting at {n(MAX_EQUIVALENT_POPS)} pops
            ({n(POWER_LIMITS.pops.maxPower)} power), which is Degree {POPS_CAP_DEGREE}. Cash the
            sacrificed towers generated counts too, at 4 pops per $1.
          </p>
        </div>

        <div className="answer">
          <h3>How much money does a Degree 100 Paragon need?</h3>
          <p>
            With pops maxed{soloT5Clause}, the rest is {n(cashPowerLeft)} power of cash:{" "}
            <strong>{cashMultipleLeft}× the Paragon&rsquo;s price</strong> spent on the towers you
            sacrifice. For {paragon.name} on {difficultyName} that is{" "}
            <strong>${n(cashWithMaxPops)}</strong>, on top of the ${n(basePrice)} Paragon itself.
            Money pushed in on the in-game slider costs 5% more for the same power.
          </p>
        </div>

        <div className="answer">
          <h3>How many Paragon Power Totems for Degree 100?</h3>
          <p>
            Each of Geraldo&rsquo;s totems is worth {n(TOTEM_POWER)} power, the same as{" "}
            {n(POPS_PER_TOTEM)} pops. <strong>{TOTEMS_ALONE} totems</strong> would reach Degree 100 with
            nothing else; with pops already maxed, {totemsInsteadOfCash} totems replace all of the
            cash for the {paragon.tower}.
          </p>
        </div>

        <div className="answer">
          <h3>What do Paragon degrees do?</h3>
          <p>
            Every degree adds 1% damage and pierce, and shortens the time between attacks. A Degree
            100 Paragon deals <strong>double damage</strong> plus {TOP.damageFlat} flat damage, attacks
            in {TOP.cooldownPct.toFixed(1)}% of the Degree 1 cooldown, and hits Boss Bloons for
            ×{TOP.boss}. The <a href="/degrees">degree table</a> lists all 100 degrees and the formula
            behind them.
          </p>
        </div>
      </div>
    </section>
  );
}
