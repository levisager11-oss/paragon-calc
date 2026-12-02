// What a degree does to a Paragon's stats. These are the game's own scaling
// rules, shared by the /degrees table, the per-Paragon pages and the answers on
// the calculator page so the three can never quote different numbers:
//
//   damage and pierce   +1% per degree above 1; Degree 100 is a flat +100%
//   flat damage         +1 per 10 degrees above 1; +10 at Degree 100
//   flat pierce         +0.1 per degree above 1; +10 at Degree 100
//   attack cooldown     divided by 1 + sqrt(50 * (degree - 1)) / 100, with the
//                       square root rounded to one decimal place
//   boss damage         x(1 + 0.25 per 20 full degrees)
export function degreeStats(d) {
  const top = d >= 100;
  return {
    damagePct: top ? 100 : d - 1,
    damageFlat: top ? 10 : Math.floor((d - 1) / 10),
    pierceFlat: top ? 10 : (d - 1) / 10,
    cooldownPct: 100 / (1 + 0.01 * Math.round(Math.sqrt(50 * (d - 1)) * 10) / 10),
    boss: 1 + 0.25 * Math.floor(d / 20),
  };
}
