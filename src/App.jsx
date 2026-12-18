import { useState, useEffect, useLayoutEffect, useMemo, useRef, useCallback } from "react";
import {
  User, Users, Wrench, Target, Crown, DollarSign, Gem,
  RotateCcw, BarChart3, AlertTriangle, Lightbulb, ArrowRight,
  Trophy, BookOpen, Search, X, Plus, Calculator, Sun, Moon, CircleCheck, Zap,
} from "lucide-react";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/react";
import {
  PARAGONS, DIFFICULTY_MULTIPLIERS, POWER_LIMITS, GAME_VERSION, POWER_RULES_VERSION,
  MAX_EQUIVALENT_POPS, CASH_CAP_MULTIPLE, SLIDER_CAP_MULTIPLE, PARAGON_BOOST_DEGREES,
  paragonSlug,
} from "./constants/paragons";
import { REPO_URL, TOKI_URL } from "./constants/site";
import {
  calculateParagonData, reverseCalculate, getBasePrice, getMaxT4Cost,
  splitIntoSacrificeTowers, maxT5sFor, soloCeilingFacts, MAX_POWER,
} from "./utils/calculator";
import ParagonIcon from "./components/ParagonIcon";
import BuildToolbar from "./components/BuildToolbar";
import DegreeAnswers from "./components/DegreeAnswers";
import ParagonLinks from "./components/ParagonLinks";
import { decodeState } from "./utils/shareState";
import { parseWholeNumber } from "./utils/number";

// Slider track fill, as a CSS percentage string for the --pct custom property.
const pct = (val, min, max) => `${Math.round(((val - min) / (max - min)) * 100)}%`;

// Solo ceiling quoted in the guide, derived from the engine so the prose can
// never contradict the calculator on the same page.
const SOLO = soloCeilingFacts(PARAGONS.ascended_shadow);

// Every cap shown in the UI is read from POWER_LIMITS, never typed.
const n = (v) => v.toLocaleString("en-US");
const MAX_INCOME = MAX_EQUIVALENT_POPS / 4;
const compact = (v) => `${+(v / 1e6).toFixed(3)}M`;

// The page is also rendered to HTML at build time (scripts/prerender.js), where
// there is no window: every browser-only read below goes through this.
const IN_BROWSER = typeof window !== "undefined";

const ICON_SM = 14;
const ICON_MD = 16;
const ICON_LG = 20;

export default function App() {
  // 1. Core State — the initial build is read from the URL (?paragon=&diff=&pops=…)
  // so shared links and the /paragons deep links open with the build preloaded.
  const initialBuild = useMemo(() => decodeState(IN_BROWSER ? window.location.search : ""), []);
  const [selectedParagonId, setSelectedParagonId] = useState(() => initialBuild.paragon);
  const [difficulty, setDifficulty] = useState(() => initialBuild.difficulty);
  const [gameMode, setGameMode] = useState(() => initialBuild.gameMode); // "solo" or "coop"
  const [playerCount, setPlayerCount] = useState(() => initialBuild.playerCount); // co-op lobby size, 2-4
  const [paragonBoost, setParagonBoost] = useState(() => initialBuild.paragonBoost); // Paragon Boost perk
  const [lightMode, setLightMode] = useState(() => {
    // localStorage throws when site data is blocked (e.g. cookies disabled in
    // Chrome); the theme is a nicety, so fall back to the OS preference.
    if (!IN_BROWSER) return false;
    try {
      const stored = localStorage.getItem("theme");
      if (stored) return stored === "light";
    } catch { /* storage unavailable */ }
    return window.matchMedia("(prefers-color-scheme: light)").matches;
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", lightMode ? "light" : "dark");
    try {
      localStorage.setItem("theme", lightMode ? "light" : "dark");
    } catch { /* storage unavailable — the theme still applies for this visit */ }
  }, [lightMode]);

  // Search state
  const [searchQuery, setSearchQuery] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);
  const searchInputRef = useRef(null);
  const dropdownRef = useRef(null);

  // Goal Planner state
  const [targetDegree, setTargetDegree]       = useState(100);
  const [goalUseExtraT5s, setGoalUseExtraT5s] = useState(true);
  const [goalCashMode, setGoalCashMode]       = useState("sacrifice"); // "none" | "sacrifice" | "slider" | "both"
  const [goalUseTotems, setGoalUseTotems]     = useState(true);
  const [goalStrategy, setGoalStrategy]       = useState("leastCash");

  // 2. Input Fields State (seeded from the URL build, if present)
  const [pops, setPops] = useState(() => initialBuild.pops);
  const [income, setIncome] = useState(() => initialBuild.income);
  const [extraT5s, setExtraT5s] = useState(() => initialBuild.extraT5s);
  const [sacrificedTowerCash, setSacrificedTowerCash] = useState(() => initialBuild.sacrificedTowerCash);
  const [sliderCash, setSliderCash] = useState(() => initialBuild.sliderCash);
  const [totems, setTotems] = useState(() => initialBuild.totems);

  // Snapshot of the current build for the share / save / embed / export toolbar.
  const currentState = useMemo(() => ({
    paragon: selectedParagonId, difficulty, gameMode, playerCount, paragonBoost, pops, income,
    extraT5s, sacrificedTowerCash, sliderCash, totems,
  }), [selectedParagonId, difficulty, gameMode, playerCount, paragonBoost, pops, income,
       extraT5s, sacrificedTowerCash, sliderCash, totems]);

  // Apply a saved or shared build (from the toolbar) to every input at once.
  const applyState = useCallback((s) => {
    setSelectedParagonId(s.paragon);
    setDifficulty(s.difficulty);
    setGameMode(s.gameMode);
    // Builds saved before these existed carry neither field.
    setPlayerCount(s.playerCount ?? 4);
    setParagonBoost(Boolean(s.paragonBoost));
    setPops(s.pops);
    setIncome(s.income);
    setExtraT5s(s.extraT5s);
    setSacrificedTowerCash(s.sacrificedTowerCash);
    setSliderCash(s.sliderCash);
    setTotems(s.totems);
  }, []);

  // Pop Count Adder state
  const [popAdderOpen, setPopAdderOpen] = useState(false);
  const [popAdderEntries, setPopAdderEntries] = useState([""]);
  const popAdderRefs = useRef([]);
  const popAdderTriggerRef = useRef(null);
  // Row that should take focus once the next render has put it in the DOM.
  const popAdderFocusRow = useRef(null);

  const popAdderTotal = useMemo(() => {
    return popAdderEntries.reduce((sum, v) => sum + parseWholeNumber(v), 0);
  }, [popAdderEntries]);

  const openPopAdder = useCallback(() => {
    setPopAdderEntries([""]);
    popAdderFocusRow.current = 0;
    setPopAdderOpen(true);
  }, []);

  // Returning focus to the trigger keeps keyboard users where they left off.
  const closePopAdder = useCallback(() => {
    setPopAdderOpen(false);
    setPopAdderEntries([""]);
    popAdderTriggerRef.current?.focus();
  }, []);

  const applyPopAdder = useCallback(() => {
    setPops(popAdderTotal);
    closePopAdder();
  }, [popAdderTotal, closePopAdder]);

  const handlePopAdderChange = useCallback((idx, val) => {
    setPopAdderEntries(prev => {
      const next = [...prev];
      next[idx] = val;
      return next;
    });
  }, []);

  const handlePopAdderKeyDown = useCallback((e, idx) => {
    if (e.key === "Enter") {
      e.preventDefault();
      popAdderFocusRow.current = idx + 1;
      setPopAdderEntries(prev => [...prev.slice(0, idx + 1), "", ...prev.slice(idx + 1)]);
    } else if (e.key === "Backspace" && popAdderEntries[idx] === "" && popAdderEntries.length > 1) {
      e.preventDefault();
      popAdderFocusRow.current = Math.max(0, idx - 1);
      setPopAdderEntries(prev => prev.filter((_, i) => i !== idx));
    }
  }, [popAdderEntries]);

  const removePopAdderEntry = useCallback((idx) => {
    setPopAdderEntries(prev => (prev.length === 1 ? [""] : prev.filter((_, i) => i !== idx)));
  }, []);

  // Move focus in the same frame the row appears. This used to wait on a timer,
  // so a quick typist's next digit after Enter still landed in the row above.
  useLayoutEffect(() => {
    if (!popAdderOpen || popAdderFocusRow.current === null) return;
    popAdderRefs.current[popAdderFocusRow.current]?.focus();
    popAdderFocusRow.current = null;
  }, [popAdderOpen, popAdderEntries]);

  useEffect(() => {
    if (!popAdderOpen) return;
    const handleKey = (e) => { if (e.key === "Escape") closePopAdder(); };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [popAdderOpen, closePopAdder]);

  // 3. Get Active Paragon Data
  const activeParagon = useMemo(() => PARAGONS[selectedParagonId], [selectedParagonId]);
  const currentBasePrice = useMemo(() => {
    return getBasePrice(activeParagon.mediumCost, difficulty);
  }, [activeParagon, difficulty]);

  const maxSliderLimit = useMemo(() => {
    return Math.round(currentBasePrice * SLIDER_CAP_MULTIPLE);
  }, [currentBasePrice]);

  // Cost of the most expensive non-T5 tower you can sacrifice (a Tier-4 with a
  // +2 crosspath), scaled to the selected difficulty. This is the largest cash
  // chunk a single sacrifice tower can absorb at 100% efficiency.
  const maxT4Cost = useMemo(
    () => getMaxT4Cost(activeParagon, difficulty),
    [activeParagon, difficulty]
  );

  // How much of the current slider cash could be re-routed into whole sacrifice
  // towers (100% efficient) instead of staying on the 95%-efficient slider.
  const sliderTowerSplit = useMemo(
    () => splitIntoSacrificeTowers(sliderCash, maxT4Cost),
    [sliderCash, maxT4Cost]
  );

  // Paragon search
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    // An empty query lists the whole roster, so the field doubles as a picker
    // for anyone who does not know a Paragon's name yet.
    if (!q) return Object.values(PARAGONS);
    return Object.values(PARAGONS).filter(p =>
      p.name.toLowerCase().includes(q) ||
      p.tower.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const suggestions = useMemo(() => {
    const all = Object.values(PARAGONS).filter(p => p.id !== selectedParagonId);
    const sameCategory = all.filter(p => p.category === activeParagon.category);
    const others = all.filter(p => p.category !== activeParagon.category);
    return [...sameCategory, ...others].slice(0, 3);
  }, [selectedParagonId, activeParagon]);

  // Goal Planner computed results
  const goalResults = useMemo(() => reverseCalculate({
    paragon:         activeParagon,
    difficulty,
    gameMode,
    playerCount,
    paragonBoost,
    targetDegree,
    useExtraT5s:      goalUseExtraT5s,
    useSacrificeCash: goalCashMode === "sacrifice" || goalCashMode === "both",
    useSliderCash:    goalCashMode === "slider"    || goalCashMode === "both",
    useTotems:        goalUseTotems,
    strategy:         goalStrategy,
  }), [activeParagon, difficulty, gameMode, playerCount, paragonBoost, targetDegree,
       goalUseExtraT5s, goalCashMode, goalUseTotems, goalStrategy]);

  const handleSelectParagon = (id) => {
    setSelectedParagonId(id);
    setSearchQuery("");
    setShowDropdown(false);
    // Drop focus so a phone's keyboard closes and the new build is visible.
    document.activeElement?.blur?.();
  };

  // 4. Enforce Game Constraints
  // These limits depend on the selected paragon, mode and difficulty, so clamp
  // during render rather than in an effect: the value is corrected before paint
  // instead of after a second, cascading render.
  const allowedT5s = maxT5sFor(activeParagon, gameMode, playerCount);
  if (extraT5s > allowedT5s) setExtraT5s(allowedT5s);
  if (sliderCash > maxSliderLimit) setSliderCash(maxSliderLimit);

  // 5. Compute Calculations
  const results = useMemo(() => {
    return calculateParagonData({
      paragon: activeParagon,
      difficulty,
      gameMode,
      playerCount,
      pops,
      income,
      extraT5s,
      sacrificedTowerCash,
      sliderCash,
      totems,
      paragonBoost
    });
  }, [activeParagon, difficulty, gameMode, playerCount, pops, income, extraT5s, sacrificedTowerCash, sliderCash, totems, paragonBoost]);

  // 6. Helper Actions
  const setMaxPops = () => setPops(MAX_EQUIVALENT_POPS);
  const setMaxIncome = () => setIncome(MAX_INCOME);
  const maxSacrificeCash = currentBasePrice * CASH_CAP_MULTIPLE;
  const resetInputs = () => {
    setPops(0);
    setIncome(0);
    setExtraT5s(0);
    setSacrificedTowerCash(0);
    setSliderCash(0);
    setTotems(0);
  };

  const handleSliderCashText = (e) => {
    const val = parseWholeNumber(e.target.value);
    setSliderCash(Math.min(maxSliderLimit, Math.max(0, val)));
  };

  const handleSacrificeCashText = (e) => {
    const val = parseWholeNumber(e.target.value);
    setSacrificedTowerCash(Math.max(0, val));
  };

  // Move whole sacrifice-tower chunks off the (95% efficient) slider and onto
  // the (100% efficient) sacrifice total, leaving only the sub-one-tower
  // remainder on the slider so no money is wasted to the 5% premium.
  const optimizeCash = () => {
    const { sacrificeCash, remainder } = splitIntoSacrificeTowers(sliderCash, maxT4Cost);
    if (sacrificeCash <= 0) return;
    setSacrificedTowerCash(prev => prev + sacrificeCash);
    setSliderCash(remainder);
  };

  const handlePopsText = (e) => {
    const val = parseWholeNumber(e.target.value);
    setPops(Math.max(0, val));
  };

  const handleIncomeText = (e) => {
    const val = parseWholeNumber(e.target.value);
    setIncome(Math.max(0, val));
  };

  const gaugePct = Math.min(100, (results.totalPower / MAX_POWER) * 100);

  // On narrow screens the gauge sits below the inputs, so a slim bar repeats
  // the degree while the gauge itself is scrolled out of view.
  const gaugeRef = useRef(null);
  const [gaugeVisible, setGaugeVisible] = useState(true);
  useEffect(() => {
    const el = gaugeRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => setGaugeVisible(entry.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Totems still needed on top of everything entered to reach Degree 100.
  const totemsToMax = Math.max(0, Math.ceil((results.powerForMaxDegree - results.totalPower) / 2000));

  // The three capped power sources, rendered as one list so every row shares the
  // same markup, bar and cap treatment.
  const breakdownRows = [
    { key: "pops",     label: "Pops & income",   Icon: Target },
    { key: "cash",     label: "Cash invested",   Icon: DollarSign },
    { key: "t5",       label: "Extra Tier 5s",   Icon: Crown },
  ];

  return (
    <>
      <a className="skip-link" href="#calculator">Skip to the calculator</a>

      <div className="container">
        <header className="site-header">
          <div className="logo-section">
            <span className="logo-icon">
              <img src="/logo-96.png" alt="" width="24" height="24" />
            </span>
            <div className="logo-text">
              <h1>BTD6 Paragon Calculator</h1>
              <p>Bloons TD 6 · Update {GAME_VERSION}</p>
            </div>
          </div>

          <nav className="site-nav" aria-label="Primary">
            <a href="/paragons">Paragons</a>
            <a href="/degrees">Degrees</a>
            <a href="/faq">FAQ</a>
            <a href={REPO_URL} target="_blank" rel="noopener noreferrer">Source</a>
          </nav>

          <div className="header-actions">
            <button
              className="theme-toggle-btn"
              onClick={() => setLightMode(prev => !prev)}
              aria-label={lightMode ? "Switch to dark theme" : "Switch to light theme"}
            >
              {/* Both icons are in the markup and the theme attribute picks
                  one, so the pre-rendered page shows the right icon before
                  the script has read the visitor's preference. */}
              <Moon size={ICON_MD} className="theme-icon-moon" aria-hidden="true" />
              <Sun size={ICON_MD} className="theme-icon-sun" aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className="page">
          {/* ── SETUP: which paragon, on what difficulty, in which mode ── */}
          <section className="setup" aria-label="Build setup" id="calculator">
            <div className="setup-row">
              {/* Close the list only when focus leaves the whole widget, so the
                  results stay reachable by Tab and arrow keys. */}
              <div
                className="paragon-search-wrapper"
                onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setShowDropdown(false); }}
              >
                <div className="paragon-search-bar">
                  <Search size={ICON_MD} className="search-icon" aria-hidden="true" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    className="paragon-search-input"
                    aria-label="Search paragons by name, tower or class"
                    placeholder="Choose a Paragon — tap to list, or type to search"
                    value={searchQuery}
                    onChange={(e) => { setSearchQuery(e.target.value); setShowDropdown(true); }}
                    onFocus={() => setShowDropdown(true)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && showDropdown && searchResults.length > 0) {
                        e.preventDefault();
                        handleSelectParagon(searchResults[0].id);
                      } else if (e.key === "Escape") {
                        setShowDropdown(false);
                      } else if (e.key === "ArrowDown" && searchResults.length > 0) {
                        e.preventDefault();
                        setShowDropdown(true);
                        // Wait for the list to render when this keypress opened it.
                        setTimeout(() => dropdownRef.current?.querySelector("button")?.focus(), 0);
                      }
                    }}
                  />
                  {searchQuery && (
                    <button
                      className="search-clear-btn"
                      aria-label="Clear search"
                      onClick={() => { setSearchQuery(""); searchInputRef.current?.focus(); }}
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>

                {showDropdown && (
                  <div
                    className="paragon-dropdown"
                    ref={dropdownRef}
                    // Keep focus in the search field while the list is pressed.
                    // Safari on iOS never focuses a tapped button, so without
                    // this the field blurs, the list unmounts and the tap
                    // selects nothing.
                    onMouseDown={(e) => e.preventDefault()}
                  >
                    {searchResults.length > 0 ? searchResults.map(p => (
                      <button
                        key={p.id}
                        type="button"
                        className="paragon-dropdown-item"
                        onClick={() => handleSelectParagon(p.id)}
                        onKeyDown={(e) => {
                          if (e.key === "ArrowDown") { e.preventDefault(); e.currentTarget.nextElementSibling?.focus(); }
                          else if (e.key === "ArrowUp") { e.preventDefault(); (e.currentTarget.previousElementSibling ?? searchInputRef.current)?.focus(); }
                          else if (e.key === "Escape") { setShowDropdown(false); searchInputRef.current?.focus(); }
                        }}
                      >
                        <span className="dropdown-icon">
                          <ParagonIcon paragon={p} size={32} />
                        </span>
                        <span className="dropdown-info">
                          <span className="dropdown-name">{p.name}</span>
                          <span className="dropdown-sub">
                            {p.tower}
                            <span className={`dropdown-tag ${p.category}`}>{p.category}</span>
                          </span>
                        </span>
                        <span className="dropdown-price">${getBasePrice(p.mediumCost, difficulty).toLocaleString("en-US")}</span>
                      </button>
                    )) : (
                      <p className="dropdown-empty">No paragon matches “{searchQuery}”.</p>
                    )}
                  </div>
                )}
              </div>

              <div className="setup-field">
                <span className="eyebrow" id="difficulty-label">Difficulty</span>
                <div className="control-group" role="group" aria-labelledby="difficulty-label">
                  {Object.keys(DIFFICULTY_MULTIPLIERS).map((key) => (
                    <button
                      key={key}
                      className={`control-btn ${difficulty === key ? "active" : ""}`}
                      aria-pressed={difficulty === key}
                      onClick={() => setDifficulty(key)}
                    >
                      {DIFFICULTY_MULTIPLIERS[key].name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="setup-field">
                <span className="eyebrow" id="mode-label">Game mode</span>
                <div className="control-group" role="group" aria-labelledby="mode-label">
                  <button
                    className={`control-btn ${gameMode === "solo" ? "active" : ""}`}
                    aria-pressed={gameMode === "solo"}
                    onClick={() => setGameMode("solo")}
                  >
                    <User size={ICON_SM} aria-hidden="true" /> Solo
                  </button>
                  <button
                    className={`control-btn ${gameMode === "coop" ? "active" : ""}`}
                    aria-pressed={gameMode === "coop"}
                    onClick={() => setGameMode("coop")}
                  >
                    <Users size={ICON_SM} aria-hidden="true" /> Co-op
                  </button>
                </div>
              </div>

              {gameMode === "coop" && (
                <div className="setup-field">
                  <span className="eyebrow" id="players-label">Players</span>
                  <div className="control-group" role="group" aria-labelledby="players-label">
                    {[2, 3, 4].map((count) => (
                      <button
                        key={count}
                        className={`control-btn ${playerCount === count ? "active" : ""}`}
                        aria-pressed={playerCount === count}
                        onClick={() => setPlayerCount(count)}
                      >
                        {count}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="setup-field">
                <span className="eyebrow" id="perk-label">Perk</span>
                <div className="control-group" role="group" aria-labelledby="perk-label">
                  <button
                    className={`control-btn ${paragonBoost ? "active" : ""}`}
                    aria-pressed={paragonBoost}
                    title={`Paragon Boost perk: the first Paragon you buy in a game gains ${PARAGON_BOOST_DEGREES} degrees`}
                    onClick={() => setParagonBoost(prev => !prev)}
                  >
                    <Zap size={ICON_SM} aria-hidden="true" /> Paragon Boost +{PARAGON_BOOST_DEGREES}
                  </button>
                </div>
              </div>
            </div>

            <div className="paragon-active-chip">
              <span className="active-chip-icon">
                <ParagonIcon paragon={activeParagon} size={32} />
              </span>
              <span className="active-chip-info">
                <span className="active-chip-name">{activeParagon.name}</span>
                <span className="active-chip-tower">{activeParagon.tower}</span>
              </span>
              <span className={`active-chip-tag ${activeParagon.category}`}>{activeParagon.category}</span>
              <span className="active-chip-price">${getBasePrice(activeParagon.mediumCost, difficulty).toLocaleString("en-US")}</span>
              <a className="active-chip-link" href={`/paragons/${paragonSlug(activeParagon)}`}>
                Costs &amp; guide <ArrowRight size={ICON_SM} aria-hidden="true" />
              </a>
            </div>

            <div className="paragon-suggestions">
              <span className="suggestions-label">Switch to</span>
              {suggestions.map(p => (
                <button
                  key={p.id}
                  className="suggestion-chip"
                  onClick={() => handleSelectParagon(p.id)}
                >
                  <ParagonIcon paragon={p} size={16} />
                  <span>{p.name}</span>
                </button>
              ))}
            </div>
          </section>

          <BuildToolbar
            state={currentState}
            results={results}
            paragon={activeParagon}
            onLoadState={applyState}
          />

          {/* ── CORE WORKSPACE ── */}
          <main>
            <div className="dashboard-grid">
              {/* Left: inputs */}
              <section className="panel" aria-label="Sacrifice inputs">
                <div className="section-head">
                  <div className="section-head-text">
                    <h2 className="panel-title">Sacrifice inputs</h2>
                    <p className="section-lede">
                      Enter what you plan to feed the Paragon. The degree updates as you type.
                    </p>
                  </div>
                  <button className="quick-btn" onClick={resetInputs}>
                    <RotateCcw size={ICON_SM} aria-hidden="true" /> Reset all
                  </button>
                </div>

                {/* Pops & income */}
                <div className="input-section">
                  <div className="input-header">
                    <span className="input-label">
                      <Target size={ICON_MD} className="input-icon" aria-hidden="true" /> Pops &amp; income
                    </span>
                    <span className="input-badge">Caps at {n(POWER_LIMITS.pops.maxPower)} power</span>
                  </div>
                  <div className="input-controls">
                    <div className="control-row">
                      <div>
                        <label className="control-label" htmlFor="pops-range">
                          Total pops across every sacrificed tower
                        </label>
                        <input
                          type="range"
                          min="0"
                          id="pops-range"
                          max={MAX_EQUIVALENT_POPS}
                          step="50000"
                          className="range-slider"
                          value={pops}
                          style={{ '--pct': pct(pops, 0, MAX_EQUIVALENT_POPS) }}
                          onChange={(e) => setPops(parseInt(e.target.value))}
                        />
                      </div>
                      <input
                        type="text"
                        inputMode="numeric"
                        className="number-input"
                        aria-label="Total tower pops"
                        value={pops.toLocaleString("en-US")}
                        onChange={handlePopsText}
                      />
                    </div>

                    <div className="control-row">
                      <div>
                        <label className="control-label" htmlFor="income-range">
                          Cash those towers generated — Buccaneers, Engineers, farms
                        </label>
                        <input
                          type="range"
                          min="0"
                          id="income-range"
                          max={MAX_INCOME}
                          step="5000"
                          className="range-slider"
                          value={income}
                          style={{ '--pct': pct(income, 0, MAX_INCOME) }}
                          onChange={(e) => setIncome(parseInt(e.target.value))}
                        />
                      </div>
                      <input
                        type="text"
                        inputMode="numeric"
                        className="number-input"
                        aria-label="Total cash generated"
                        value={income.toLocaleString("en-US")}
                        onChange={handleIncomeText}
                      />
                    </div>

                    <p className="input-note">
                      $1 of income counts as 4 pops, so {n(MAX_EQUIVALENT_POPS)} equivalent pops fills this category.
                    </p>

                    <div className="quick-buttons">
                      <button className="quick-btn" onClick={() => setPops(0)}>Clear pops</button>
                      <button className="quick-btn" onClick={setMaxPops}>Max pops ({compact(MAX_EQUIVALENT_POPS)})</button>
                      <button className="quick-btn" onClick={() => setIncome(0)}>Clear income</button>
                      <button className="quick-btn" onClick={setMaxIncome}>Max income (${compact(MAX_INCOME)})</button>
                      <button className="quick-btn" ref={popAdderTriggerRef} onClick={openPopAdder}>
                        <Calculator size={ICON_SM} aria-hidden="true" /> Add up tower pops
                      </button>
                    </div>
                  </div>
                </div>

                {/* Extra T5s */}
                <div className="input-section">
                  <div className="input-header">
                    <span className="input-label">
                      <Crown size={ICON_MD} className="input-icon" aria-hidden="true" /> Extra Tier 5s
                    </span>
                    <span className="input-badge">Caps at {n(POWER_LIMITS.t5.maxPower)} power</span>
                  </div>
                  <div className="input-controls">
                    <div className="control-row">
                      <p className="input-note input-note-tight">
                        {gameMode === "solo" ? (
                          activeParagon.soloExtraT5Source ? (
                            `Solo, the ${activeParagon.tower} can sacrifice one extra T5 — ${activeParagon.soloExtraT5Source} allows a second copy of one Tier 5 upgrade.`
                          ) : (
                            `Solo, you cannot field a fourth ${activeParagon.tower} Tier 5 — the Paragon consumes all three. Switch to Co-op to plan multiplayer sacrifices.`
                          )
                        ) : (
                          `Co-op, each of the ${playerCount} players can place three Tier 5s of their own. Three go into the Paragon, leaving up to ${allowedT5s} extra${activeParagon.soloExtraT5Source ? ` — ${allowedT5s - 1}, plus one duplicate from ${activeParagon.soloExtraT5Source}` : ""}.`
                        )}
                      </p>
                      <div>
                        <input
                          type="number"
                          className="number-input"
                          min="0"
                          aria-label="Extra Tier 5 towers sacrificed"
                          max={allowedT5s}
                          value={allowedT5s === 0 ? 0 : extraT5s}
                          disabled={allowedT5s === 0}
                          onChange={(e) => setExtraT5s(Math.min(allowedT5s, Math.max(0, parseInt(e.target.value) || 0)))}
                        />
                      </div>
                    </div>
                    {gameMode === "coop" && (
                      <div className="quick-buttons">
                        <button className="quick-btn" onClick={() => setExtraT5s(0)}>None</button>
                        <button className="quick-btn" onClick={() => setExtraT5s(Math.floor(allowedT5s / 2))}>{Math.floor(allowedT5s / 2)} extra</button>
                        <button className="quick-btn" onClick={() => setExtraT5s(allowedT5s)}>Max ({allowedT5s} extra)</button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Cash */}
                <div className="input-section">
                  <div className="input-header">
                    <span className="input-label">
                      <DollarSign size={ICON_MD} className="input-icon" aria-hidden="true" /> Cash invested
                    </span>
                    <span className="input-badge">Caps at {n(POWER_LIMITS.cash.maxPower)} power</span>
                  </div>
                  <div className="input-controls">
                    <div className="control-row">
                      <div>
                        <label className="control-label" htmlFor="sacrifice-cash-range">
                          Money spent on the towers you sacrifice — <strong>100% efficient</strong>
                        </label>
                        <input
                          type="range"
                          min="0"
                          id="sacrifice-cash-range"
                          max={maxSacrificeCash}
                          step="5000"
                          className="range-slider"
                          value={sacrificedTowerCash}
                          style={{ '--pct': pct(sacrificedTowerCash, 0, maxSacrificeCash) }}
                          onChange={(e) => setSacrificedTowerCash(parseInt(e.target.value))}
                        />
                      </div>
                      <input
                        type="text"
                        inputMode="numeric"
                        className="number-input"
                        aria-label="Value of sacrificed non-T5 towers, in dollars"
                        value={sacrificedTowerCash.toLocaleString("en-US")}
                        onChange={handleSacrificeCashText}
                      />
                    </div>

                    <div className="control-row">
                      <div>
                        <label className="control-label" htmlFor="slider-cash-range">
                          Cash pushed in on the in-game slider — <strong>95% efficient</strong>
                        </label>
                        <input
                          type="range"
                          min="0"
                          id="slider-cash-range"
                          max={maxSliderLimit}
                          step="5000"
                          className="range-slider"
                          value={sliderCash}
                          style={{ '--pct': pct(sliderCash, 0, maxSliderLimit) }}
                          onChange={(e) => setSliderCash(parseInt(e.target.value))}
                        />
                      </div>
                      <input
                        type="text"
                        inputMode="numeric"
                        className="number-input"
                        aria-label="Cash slider injection, in dollars"
                        value={sliderCash.toLocaleString("en-US")}
                        onChange={handleSliderCashText}
                      />
                    </div>

                    <p className="input-note">
                      The in-game slider stops at {SLIDER_CAP_MULTIPLE}× the base price — <strong>${maxSliderLimit.toLocaleString("en-US")}</strong> for this build.
                    </p>

                    {maxT4Cost > 0 && (
                      <div className="cash-optimize">
                        <p className="cash-optimize-info">
                          Slider cash carries a 5% premium, so buying whole sacrifice towers with it is
                          always cheaper. The priciest single sacrifice here is a{" "}
                          <strong>{activeParagon.maxT4Build} {activeParagon.tower}</strong> at{" "}
                          <strong>${maxT4Cost.toLocaleString("en-US")}</strong>.
                        </p>
                        {sliderTowerSplit.towers > 0 ? (
                          <button className="quick-btn cash-optimize-btn" onClick={optimizeCash}>
                            <Lightbulb size={ICON_SM} aria-hidden="true" />
                            Move {sliderTowerSplit.towers} tower{sliderTowerSplit.towers > 1 ? "s" : ""} (${sliderTowerSplit.sacrificeCash.toLocaleString("en-US")}) off the slider
                          </button>
                        ) : sliderCash > 0 ? (
                          <p className="cash-optimize-note">
                            The slider holds less than one full tower — there is nothing to move.
                          </p>
                        ) : null}
                      </div>
                    )}

                    <div className="quick-buttons">
                      <button
                        className="quick-btn"
                        onClick={() => { setSacrificedTowerCash(maxSacrificeCash); setSliderCash(0); }}
                      >
                        Max via sacrifices (${maxSacrificeCash.toLocaleString("en-US")})
                      </button>
                      <button
                        className="quick-btn"
                        onClick={() => { setSliderCash(maxSliderLimit); setSacrificedTowerCash(0); }}
                      >
                        Max via slider (${maxSliderLimit.toLocaleString("en-US")})
                      </button>
                      <button
                        className="quick-btn"
                        onClick={() => { setSacrificedTowerCash(0); setSliderCash(0); }}
                      >
                        Clear cash
                      </button>
                    </div>
                  </div>
                </div>

                {/* Totems */}
                <div className="input-section">
                  <div className="input-header">
                    <span className="input-label">
                      <Gem size={ICON_MD} className="input-icon" aria-hidden="true" /> Geraldo&rsquo;s totems
                    </span>
                    <span className="input-badge is-uncapped">Uncapped · 2,000 power each</span>
                  </div>
                  <div className="input-controls">
                    <div className="control-row">
                      <p className="input-note input-note-tight">
                        Paragon Power Totems from Geraldo&rsquo;s shop add flat power that ignores every cap.{" "}
                        {totemsToMax > 0
                          ? `${totemsToMax} more would take this build to Degree 100.`
                          : "This build reaches Degree 100 without any more."}
                      </p>
                      <div>
                        <input
                          type="number"
                          className="number-input"
                          min="0"
                          aria-label="Geraldo Paragon Power Totems absorbed"
                          max="100"
                          value={totems}
                          onChange={(e) => setTotems(Math.max(0, parseInt(e.target.value) || 0))}
                        />
                      </div>
                    </div>
                    <div className="quick-buttons">
                      <button className="quick-btn" onClick={() => setTotems(0)}>None</button>
                      <button className="quick-btn" onClick={() => setTotems(10)}>10</button>
                      {totemsToMax > 0 && (
                        <button className="quick-btn" onClick={() => setTotems(totems + totemsToMax)}>
                          +{totemsToMax} (to Degree 100)
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </section>

              {/* Right: results */}
              <aside className="sticky-results" aria-label="Results" id="results">
                <div className="panel">
                  <div className="gauge-container" ref={gaugeRef}>
                    <div
                      className={`circular-gauge ${results.degree === 100 ? "is-complete" : ""}`}
                      style={{ '--pct': gaugePct }}
                      role="img"
                      aria-label={`Degree ${results.degree}. ${results.totalPower.toLocaleString("en-US")} of ${MAX_POWER.toLocaleString("en-US")} power points.`}
                    >
                      <span className="degree-label">Degree</span>
                      <span className="degree-number">{results.degree}</span>
                      <span className="power-total">
                        <span className="power-label-bold">{results.totalPower.toLocaleString("en-US")}</span> / {MAX_POWER.toLocaleString("en-US")}
                      </span>
                    </div>
                    {paragonBoost && (
                      <p className="boost-note">
                        <Zap size={ICON_SM} aria-hidden="true" />
                        Degree {results.baseDegree} from power, +{results.boostDegrees} from Paragon Boost
                      </p>
                    )}
                  </div>

                  <div className="capabilities">
                    <h3>
                      <Trophy size={ICON_SM} aria-hidden="true" /> What this Paragon does
                    </h3>
                    <ul className="capabilities-list">
                      {activeParagon.abilities.map((ability, index) => (
                        <li key={index}>{ability}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {results.warnings.length > 0 && results.warnings.map((w, idx) => (
                  <div key={idx} className="waste-banner" role="status">
                    <AlertTriangle size={ICON_MD} className="waste-icon" aria-hidden="true" />
                    <p className="waste-text">{w.text}</p>
                  </div>
                ))}

                <div className="breakdown-card">
                  <h3 className="breakdown-title">
                    <BarChart3 size={ICON_MD} aria-hidden="true" /> Where the power comes from
                  </h3>

                  {breakdownRows.map(({ key, label, Icon }) => {
                    const row = results.powerBreakdown[key];
                    // Three states worth distinguishing: still has headroom,
                    // exactly at the ceiling, and past it — where the excess is
                    // being thrown away. `capped` from the engine means the
                    // third, not the second.
                    const state = row.capped ? "is-wasting"
                      : row.power >= row.max ? "is-capped"
                      : "";
                    return (
                      <div key={key} className={`breakdown-row ${state}`}>
                        <div className="breakdown-header">
                          <span className="breakdown-name">
                            <Icon size={ICON_SM} aria-hidden="true" /> {label}
                          </span>
                          <span className="breakdown-val">
                            {row.power.toLocaleString("en-US")} / {row.max.toLocaleString("en-US")}
                          </span>
                        </div>
                        <div className="progress-bar-container">
                          <div className="progress-bar-fill" style={{ width: `${Math.min(100, row.pct)}%` }} />
                        </div>
                      </div>
                    );
                  })}

                  {/* Totems have no ceiling, so there is no denominator to
                      fill — a bar here would imply a cap that does not exist. */}
                  {results.powerBreakdown.totems.power > 0 && (
                    <div className="breakdown-row breakdown-row-flat">
                      <div className="breakdown-header">
                        <span className="breakdown-name">
                          <Gem size={ICON_SM} aria-hidden="true" /> Geraldo&rsquo;s totems
                        </span>
                        <span className="breakdown-val">
                          +{results.powerBreakdown.totems.power.toLocaleString("en-US")} · uncapped
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="breakdown-legend">
                    <span className="legend-item">
                      <span className="legend-swatch accent" aria-hidden="true" /> Room to grow
                    </span>
                    <span className="legend-item">
                      <span className="legend-swatch capped" aria-hidden="true" /> Exactly maxed
                    </span>
                    <span className="legend-item">
                      <span className="legend-swatch wasting" aria-hidden="true" /> Over-invested
                    </span>
                  </div>
                </div>

                {results.degree < 100 && results.recommendations.length > 0 && (
                  <div className="diagnostics-card recommendations">
                    <h3 className="diagnostics-title rec-title">
                      <Lightbulb size={ICON_MD} aria-hidden="true" /> Cheapest way to Degree {results.nextDegree}
                    </h3>
                    <ul className="diag-list">
                      {results.recommendations.map((rec, idx) => (
                        <li key={idx} className="diag-item">
                          <ArrowRight size={ICON_SM} className="diag-bullet" aria-hidden="true" />
                          <span>{rec.text}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {results.degree === 100 && (
                  <div className="diagnostics-card maxed">
                    <h3 className="diagnostics-title maxed-title">
                      <CircleCheck size={ICON_MD} aria-hidden="true" /> Degree 100 reached
                    </h3>
                    <p className="maxed-body">
                      {results.totalPower >= MAX_POWER
                        ? `This build hits the ${MAX_POWER.toLocaleString("en-US")}-power ceiling.`
                        : `Paragon Boost carries this build from Degree ${results.baseDegree} to the Degree 100 ceiling.`}{" "}
                      Anything you add beyond it changes nothing in game.
                    </p>
                  </div>
                )}
              </aside>
            </div>

            {/* ── GOAL PLANNER ── */}
            <section className="panel goal-planner-panel" aria-label="Goal planner">
              <div className="section-head">
                <div className="section-head-text">
                  <h2 className="panel-title">Goal planner</h2>
                  <p className="section-lede">
                    Work backwards: pick the degree you want and the planner returns the smallest set of
                    inputs that reaches it.
                  </p>
                </div>
                <div className="control-group" role="group" aria-label="Planner strategy">
                  {[
                    { key: "leastCash", label: "Least cash" },
                    { key: "balanced",  label: "Balanced"   },
                    { key: "leastPops", label: "Least pops" },
                  ].map(({ key, label }) => (
                    <button
                      key={key}
                      className={`control-btn ${goalStrategy === key ? "active" : ""}`}
                      aria-pressed={goalStrategy === key}
                      onClick={() => setGoalStrategy(key)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="goal-planner-body">
                <div className="goal-controls">
                  <div className="input-section">
                    <div className="input-header">
                      <span className="input-label">
                        <Trophy size={ICON_MD} className="input-icon" aria-hidden="true" /> Target degree
                      </span>
                      <span className="input-badge">{goalResults.targetPower.toLocaleString("en-US")} power</span>
                    </div>
                    <div className="control-row">
                      <input
                        type="range" min="2" max="100"
                        aria-label="Target degree"
                        className="range-slider"
                        value={targetDegree}
                        style={{ '--pct': pct(targetDegree, 2, 100) }}
                        onChange={(e) => setTargetDegree(parseInt(e.target.value))}
                      />
                      <input
                        type="number" min="2" max="100"
                        aria-label="Target degree"
                        className="number-input"
                        value={targetDegree}
                        onChange={(e) => setTargetDegree(Math.min(100, Math.max(2, parseInt(e.target.value) || 2)))}
                      />
                    </div>
                    <div className="quick-buttons">
                      {[50, 60, 70, 80, 90, 100].map(d => (
                        <button key={d} className="quick-btn" onClick={() => setTargetDegree(d)}>{d}</button>
                      ))}
                    </div>
                  </div>

                  <div className="input-section">
                    <div className="input-header">
                      <span className="input-label">
                        <Wrench size={ICON_MD} className="input-icon" aria-hidden="true" /> Sources you can use
                      </span>
                    </div>
                    <div className="goal-toggles">
                      {[
                        { id: "t5s",      label: "Extra Tier 5s",   sub: `up to ${allowedT5s} in ${gameMode === "coop" ? `${playerCount}-player co-op` : "solo"}`, state: goalUseExtraT5s, set: setGoalUseExtraT5s },
                        { id: "totems",   label: "Geraldo totems",  sub: "2,000 power each, uncapped",     state: goalUseTotems,   set: setGoalUseTotems },
                      ].map(({ id, label, sub, state, set }) => (
                        <div key={id} className="goal-toggle-row">
                          <span className="goal-toggle-text">
                            <span className="goal-toggle-label">{label}</span>
                            <span className="goal-toggle-sub">{sub}</span>
                          </span>
                          <label className="toggle-switch">
                            <input
                              type="checkbox"
                              className="toggle-switch-input"
                              aria-label={`Use ${label} towards the target degree`}
                              checked={state}
                              onChange={(e) => set(e.target.checked)}
                            />
                            <span className="toggle-switch-label" />
                          </label>
                        </div>
                      ))}

                      <div className="goal-toggle-row">
                        <span className="goal-toggle-text">
                          <span className="goal-toggle-label">Cash investment</span>
                          <span className="goal-toggle-sub">
                            {goalCashMode === "sacrifice" ? "tower sacrifices only — 100% efficient"
                              : goalCashMode === "slider" ? "in-game slider only — 95% efficient"
                              : goalCashMode === "both"   ? "split evenly across both"
                              : "not used"}
                          </span>
                        </span>
                        <div className="control-group goal-cash-group" role="group" aria-label="Cash investment source">
                          {[
                            { key: "none",      label: "None"      },
                            { key: "sacrifice", label: "Sacrifice" },
                            { key: "slider",    label: "Slider"    },
                            { key: "both",      label: "Both"      },
                          ].map(({ key, label }) => (
                            <button
                              key={key}
                              className={`control-btn ${goalCashMode === key ? "active" : ""}`}
                              aria-pressed={goalCashMode === key}
                              onClick={() => setGoalCashMode(key)}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="goal-results">
                  {!goalResults.achievable ? (
                    <div className="goal-impossible">
                      <AlertTriangle size={ICON_MD} aria-hidden="true" />
                      <div className="goal-impossible-text">
                        <strong>Degree {targetDegree} is out of reach</strong> with the sources switched on.
                        <p>
                          You are {goalResults.remainingPower.toLocaleString("en-US")} power short. Turn on cash
                          investment or Geraldo totems to close the gap.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="goal-rows">
                      <div className="goal-row">
                        <Target size={ICON_SM} className="goal-row-icon" aria-hidden="true" />
                        <span className="goal-row-label">Pops &amp; income</span>
                        <span className="goal-row-value">{goalResults.popsNeeded.toLocaleString("en-US")}</span>
                        {goalResults.popsMaxed && <span className="goal-row-badge maxed">At cap</span>}
                      </div>
                      <div className={`goal-row ${!goalUseExtraT5s ? "goal-row-disabled" : ""}`}>
                        <Crown size={ICON_SM} className="goal-row-icon" aria-hidden="true" />
                        <span className="goal-row-label">Extra Tier 5s</span>
                        <span className="goal-row-value">{goalResults.t5sNeeded}</span>
                        {goalResults.t5sMaxed && <span className="goal-row-badge maxed">At cap</span>}
                        {!goalUseExtraT5s && <span className="goal-row-badge off">Off</span>}
                      </div>
                      {goalResults.sacrificeCashNeeded > 0 && (
                        <div className="goal-row">
                          <DollarSign size={ICON_SM} className="goal-row-icon" aria-hidden="true" />
                          <span className="goal-row-label">Cash on sacrifices</span>
                          <span className="goal-row-value">${goalResults.sacrificeCashNeeded.toLocaleString("en-US")}</span>
                        </div>
                      )}
                      {goalResults.sliderCashNeeded > 0 && (
                        <div className="goal-row">
                          <DollarSign size={ICON_SM} className="goal-row-icon" aria-hidden="true" />
                          <span className="goal-row-label">Cash on the slider</span>
                          <span className="goal-row-value">${goalResults.sliderCashNeeded.toLocaleString("en-US")}</span>
                        </div>
                      )}
                      <div className={`goal-row ${!goalUseTotems ? "goal-row-disabled" : ""}`}>
                        <Gem size={ICON_SM} className="goal-row-icon" aria-hidden="true" />
                        <span className="goal-row-label">Geraldo totems</span>
                        <span className="goal-row-value">{goalResults.totemsNeeded}</span>
                        {!goalUseTotems && <span className="goal-row-badge off">Off</span>}
                      </div>

                      <div className={`goal-total-cash ${goalResults.totalCashNeeded === 0 ? "goal-free" : ""}`}>
                        <span>{goalResults.totalCashNeeded === 0 ? "No cash needed" : "Total cash"}</span>
                        <strong>${goalResults.totalCashNeeded.toLocaleString("en-US")}</strong>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* ── DEGREE 100 ANSWERS ── */}
            <DegreeAnswers
              paragon={activeParagon}
              difficulty={difficulty}
              difficultyName={DIFFICULTY_MULTIPLIERS[difficulty].name}
            />

            {/* ── GUIDE ── */}
            <section className="guide-card" aria-label="How Paragon degrees are calculated">
              <h2 className="paragon-selector-title">
                <BookOpen size={ICON_LG} aria-hidden="true" /> How Paragon degrees are calculated
              </h2>
              <p className="section-lede">
                A Paragon&rsquo;s degree comes from Paragon Power Points, which top out at{" "}
                {MAX_POWER.toLocaleString("en-US")} at Degree 100. Three categories each have their own ceiling;
                Geraldo&rsquo;s totems sit outside all of them. These rates have applied since Update{" "}
                {POWER_RULES_VERSION}, when upgrade tiers on sacrificed towers stopped counting, and
                Update {GAME_VERSION} left them unchanged. The Xbox, PlayStation and Switch versions
                receive updates later than PC and mobile; until they have Update {POWER_RULES_VERSION}{" "}
                they use the older, lower caps, so console results can differ.
              </p>

              <div className="guide-grid">
                <div className="guide-column">
                  <h3><Target size={ICON_MD} aria-hidden="true" />Pops &amp; income — {n(POWER_LIMITS.pops.maxPower)} max</h3>
                  <p>Damage dealt and cash earned by the towers you feed in.</p>
                  <ul className="guide-list">
                    <li>1 power per <strong>180 pops</strong>.</li>
                    <li>1 power per <strong>$45 of cash generated</strong>.</li>
                    <li>$1 of income counts as 4 pops.</li>
                    <li><strong>{n(MAX_EQUIVALENT_POPS)} equivalent pops</strong> fills the category.</li>
                  </ul>
                </div>

                <div className="guide-column">
                  <h3><Crown size={ICON_MD} aria-hidden="true" />Extra Tier 5s — {n(POWER_LIMITS.t5.maxPower)} max</h3>
                  <p>Tier 5s absorbed beyond the three the Paragon is built from.</p>
                  <ul className="guide-list">
                    <li>{n(POWER_LIMITS.t5.pointsPerExtra)} power per <strong>extra Tier 5</strong>.</li>
                    <li>Solo, none — except the Dart Monkey and Ice Monkey, which get one.</li>
                    <li>Co-op allows <strong>three per extra player</strong>: 9 in a four-player game.</li>
                    <li>The cash spent on any Tier 5 does not count as cash invested.</li>
                  </ul>
                </div>

                <div className="guide-column">
                  <h3><DollarSign size={ICON_MD} aria-hidden="true" />Cash invested — {n(POWER_LIMITS.cash.maxPower)} max</h3>
                  <p>Money spent on sacrifices, or pushed in on the slider.</p>
                  <ul className="guide-list">
                    <li>Sacrificed towers: 20,000 power per base price spent — <strong>100% efficient</strong>.</li>
                    <li>Cash slider: the same power costs 5% more — <strong>95% efficient</strong>.</li>
                    <li><strong>{CASH_CAP_MULTIPLE}× base price</strong> in sacrifices fills the category.</li>
                    <li><strong>{SLIDER_CAP_MULTIPLE}× base price</strong> is the slider&rsquo;s hard limit.</li>
                  </ul>
                </div>

                <div className="guide-column">
                  <h3><Gem size={ICON_MD} aria-hidden="true" />Geraldo&rsquo;s totems — uncapped</h3>
                  <p>Each Paragon Power Totem adds a flat 2,000 power.</p>
                  <ul className="guide-list">
                    <li>Maxed pops and cash alone reach <strong>{SOLO.power.toLocaleString("en-US")} power</strong> — Degree {SOLO.degree}, solo, with no totems.</li>
                    <li>Each totem stands in for <strong>360,000 pops</strong> or 2,000 power of cash you have not spent.</li>
                    <li>They are the quickest way to a higher degree before the late rounds.</li>
                  </ul>
                </div>
              </div>
            </section>
          </main>
        </div>

        {/* ── MORE FROM THE DEVELOPER ── */}
        <section className="more-games" aria-labelledby="more-games-title">
          <h2 id="more-games-title" className="paragon-selector-title">More from the developer</h2>
          <a className="toki-card" href={TOKI_URL} target="_blank" rel="noopener">
            <span className="toki-shots" aria-hidden="true">
              {["apex", "coastr", "thaw"].map((game) => (
                <img key={game} src={`/toki/${game}.webp`} alt="" width="512" height="288" loading="lazy" decoding="async" />
              ))}
            </span>
            <span className="toki-text">
              <strong>Toki: free browser games</strong>
              <span>Race, build a theme park or skate across a frozen lake. No download, no account.</span>
            </span>
            <span className="toki-go">Play on Toki</span>
          </a>
        </section>

        <ParagonLinks />

        <footer className="site-footer">
          <nav className="footer-nav" aria-label="Footer">
            <a href="/paragons">All {Object.keys(PARAGONS).length} Paragons</a>
            <span className="footer-sep" aria-hidden="true">·</span>
            <a href="/faq">FAQ</a>
            <span className="footer-sep" aria-hidden="true">·</span>
            <a href="/degrees">Degree table</a>
            <span className="footer-sep" aria-hidden="true">·</span>
            <a href="/about">About &amp; privacy</a>
            <span className="footer-sep" aria-hidden="true">·</span>
            <a href={REPO_URL} target="_blank" rel="noopener noreferrer">Source on GitHub</a>
            <span className="footer-sep" aria-hidden="true">·</span>
            <a href={`${REPO_URL}#api`} target="_blank" rel="noopener noreferrer">JSON API</a>
          </nav>
          <p>
            An open-source degree calculator for Bloons TD 6 Paragons. The degree curve and power caps
            are community-documented, and the full 100-degree threshold table is pinned in the
            repository&rsquo;s test suite.
          </p>
          <p>
            &copy; {new Date().getFullYear()} Paragon Calculator. Bloons TD 6 is a trademark of Ninja
            Kiwi. This project is not affiliated with or endorsed by Ninja Kiwi.
          </p>
        </footer>
      </div>

      {!gaugeVisible && (
        <a className="degree-bar" href="#results" aria-label={`Degree ${results.degree}. Jump to results.`}>
          <span>Degree <strong>{results.degree}</strong></span>
          <span>{results.totalPower.toLocaleString("en-US")} / {MAX_POWER.toLocaleString("en-US")} power</span>
        </a>
      )}

      {/* ── POP COUNT ADDER ── */}
      {popAdderOpen && (
        <div className="pop-adder-overlay" onClick={(e) => { if (e.target === e.currentTarget) closePopAdder(); }}>
          <div className="pop-adder-modal" role="dialog" aria-modal="true" aria-labelledby="pop-adder-heading">
            <div className="pop-adder-header">
              <h2 className="pop-adder-title" id="pop-adder-heading">
                <Calculator size={ICON_MD} aria-hidden="true" />
                Add up tower pops
              </h2>
              <button className="pop-adder-close" onClick={closePopAdder} aria-label="Close">
                <X size={ICON_SM} />
              </button>
            </div>

            <p className="pop-adder-hint">
              One row per tower. <kbd>Enter</kbd> adds a row, <kbd>Backspace</kbd> on an empty row removes it.
            </p>

            <div className="pop-adder-entries">
              {popAdderEntries.map((val, idx) => (
                <div key={idx} className="pop-adder-row">
                  <span className="pop-adder-index" aria-hidden="true">{idx + 1}</span>
                  <input
                    ref={el => (popAdderRefs.current[idx] = el)}
                    type="text"
                    inputMode="numeric"
                    className="pop-adder-input"
                    aria-label={`Tower ${idx + 1} pop count`}
                    placeholder="350,000"
                    value={val}
                    onChange={(e) => handlePopAdderChange(idx, e.target.value)}
                    onKeyDown={(e) => handlePopAdderKeyDown(e, idx)}
                  />
                  <button
                    className="pop-adder-remove"
                    onClick={() => removePopAdderEntry(idx)}
                    tabIndex={-1}
                    aria-label={`Remove tower ${idx + 1}`}
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}

              <button
                className="pop-adder-add-row"
                onClick={() => {
                  popAdderFocusRow.current = popAdderEntries.length;
                  setPopAdderEntries(prev => [...prev, ""]);
                }}
              >
                <Plus size={ICON_SM} aria-hidden="true" /> Add row
              </button>
            </div>

            <div className="pop-adder-footer">
              <p className="pop-adder-total">
                Total <strong>{popAdderTotal.toLocaleString("en-US")}</strong> pops
              </p>
              <div className="pop-adder-actions">
                <button className="quick-btn" onClick={closePopAdder}>Cancel</button>
                <button className="pop-adder-apply" onClick={applyPopAdder}>Use this total</button>
              </div>
            </div>
          </div>
        </div>
      )}

      <Analytics />
      <SpeedInsights />
    </>
  );
}
