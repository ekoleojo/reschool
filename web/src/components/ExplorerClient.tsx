"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  computeCompositeScore,
  ENGLAND_BENCHMARKS,
  PILLAR_METADATA,
  RANKING_PRESETS,
} from "@/lib/scoring";
import type { CoverageStats, RegionCount } from "@/lib/queries";
import { getCompactCultureLine, isStrongParentSentiment } from "@/lib/sentiment";
import type { PresetKey, SchoolSummary, WeightConfig } from "@/lib/types";
import { useAppContext } from "./CompareContext";

const SchoolMapLibre = dynamic(
  () => import("./SchoolMapLibre").then((mod) => mod.SchoolMapLibre),
  {
    ssr: false,
    loading: () => (
      <div
        className="panel"
        style={{ padding: "48px 20px", textAlign: "center", color: "var(--ink-muted)" }}
      >
        Loading interactive UK Street Map…
      </div>
    ),
  }
);

type SortKey = "score" | "a8" | "alevel" | "offer" | "ptr" | "sentiment" | "distance";

interface ExplorerClientProps {
  initialSchools: SchoolSummary[];
  totalDbSchools: number;
  coverageStats: CoverageStats;
  regions: string[];
  regionCounts: RegionCount[];
}

const UK_POSTCODE_RE = /^[A-Z]{1,2}\d[A-Z\d]?(?:\s*\d[A-Z]{2})?$/i;

function isUkPostcodeInput(raw: string): boolean {
  const clean = raw.trim();
  if (!clean || clean.length < 2 || clean.length > 9) return false;
  return UK_POSTCODE_RE.test(clean);
}

function getInspectionShortLabel(school: SchoolSummary): string {
  const ofsted = school.ofsted;
  if (!ofsted) return school.sector === "independent" ? "ISI Inspected" : "Awaiting data";
  if (ofsted.frameworkVersion === "report_card_2025") return "Ofsted Report Card";
  if (ofsted.frameworkVersion === "isi_2023") return "ISI Inspected";
  return ofsted.legacyOverallGrade ? `Ofsted: ${ofsted.legacyOverallGrade}` : "Ofsted Inspected";
}

function getScoreTier(isRanked: boolean, score: number | null): "high" | "mid" | "low" | "partial" {
  if (!isRanked || score === null) return "partial";
  if (score >= 85) return "high";
  if (score >= 70) return "mid";
  return "low";
}

function getPlainSchoolType(school: SchoolSummary): string {
  if (school.sector === "independent") return "Independent";
  if (school.admissionsPolicy.startsWith("Selective")) return "State Grammar";
  return "Non-Selective State";
}

function getPlainGcseNote(delta: number | null, igcseCaveat: boolean): string {
  if (igcseCaveat) return "Takes IGCSEs";
  if (delta == null) return `Eng avg ${ENGLAND_BENCHMARKS.attainment8}`;
  if (delta >= 8) return "Top vs peers";
  if (delta >= 2) return "Above peers";
  if (delta >= -2) return "In line";
  return "Below peers";
}

function getPlainOfferNote(
  offerPct: number | null,
  sector: "state" | "independent",
  isSelective: boolean
): string {
  if (sector === "independent" || offerPct == null) {
    return sector === "independent" ? "Direct apply" : isSelective ? "Entrance test" : "Local council";
  }
  if (offerPct < 45) return "Competitive";
  if (offerPct < 65) return "Oversubscribed";
  if (offerPct < 85) return "Good chance";
  return "Likely offer";
}

export function ExplorerClient({
  initialSchools,
  totalDbSchools,
  coverageStats,
  regions,
  regionCounts,
}: ExplorerClientProps) {
  const {
    persona,
    activePreset,
    weights,
    applyPreset,
    setSliderWeight,
    compareList,
    toggleCompare,
    isCompared,
    toggleShortlist,
    isShortlisted,
  } = useAppContext();

  const isLargeDb = totalDbSchools > initialSchools.length;

  const [serverResult, setServerResult] = useState<{
    key: string;
    schools: SchoolSummary[];
    totalMatched: number;
    resolvedPc: string | null;
  } | null>(null);
  const [failedFetchKey, setFailedFetchKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Unified search & filters
  const [searchInput, setSearchInput] = useState("");
  const [radius, setRadius] = useState("15");
  const [sector, setSector] = useState<"all" | "state" | "independent">("all");
  const [region, setRegion] = useState("all");
  const [excludeSelective, setExcludeSelective] = useState(false);
  const [sixthFormOnly, setSixthFormOnly] = useState(false);
  const [topFairOnly, setTopFairOnly] = useState(false);
  const [strongSentimentOnly, setStrongSentimentOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortKey>("score");
  const [viewMode, setViewMode] = useState<"list" | "map">("list");

  // Collapsible drawers, pagination & inline breakdown
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [showWeights, setShowWeights] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [poolLatched, setPoolLatched] = useState(false);
  const [auditUrn, setAuditUrn] = useState<string | null>(null);
  const [submitTick, setSubmitTick] = useState(0);

  const trimmedInput = searchInput.trim();
  const detectedPostcode = isUkPostcodeInput(trimmedInput) ? trimmedInput : "";
  const textQuery = detectedPostcode ? "" : trimmedInput;

  // Lazily expand from ultra-lean 15-school SSR slice to 250 schools when user interacts
  const needsExpandedPool =
    isLargeDb &&
    (poolLatched ||
      showWeights ||
      viewMode === "map" ||
      page > 1 ||
      pageSize > 15 ||
      activePreset !== "parent_balanced" ||
      persona !== "parent" ||
      sortBy !== "score" ||
      topFairOnly ||
      strongSentimentOnly);

  const serverSortMode = sortBy === "sentiment" ? "sentiment" : "score";

  const needsServerFetch =
    detectedPostcode !== "" ||
    needsExpandedPool ||
    (isLargeDb &&
      (textQuery !== "" ||
        sector !== "all" ||
        region !== "all" ||
        excludeSelective ||
        sixthFormOnly ||
        topFairOnly ||
        strongSentimentOnly ||
        serverSortMode === "sentiment"));

  const fetchKey = `${detectedPostcode.toUpperCase()}|${radius}|${isLargeDb ? textQuery.toLowerCase() : ""}|${isLargeDb ? sector : ""}|${isLargeDb ? region : ""}|${isLargeDb ? excludeSelective : ""}|${isLargeDb ? sixthFormOnly : ""}|${isLargeDb ? topFairOnly : ""}|${isLargeDb ? strongSentimentOnly : ""}|${isLargeDb ? serverSortMode : ""}|${needsExpandedPool ? "250" : "base"}|${submitTick}`;

  // Server-side R-Tree spatial lookup + full FTS5 search / 250-pool expansion on demand
  useEffect(() => {
    if (!needsServerFetch) return;
    if (serverResult?.key === fetchKey) return;

    const controller = new AbortController();
    let active = true;
    // Only debounce free-text / postcode typing; fire immediately (0ms) on button, chip, or dropdown clicks
    const isTypingQuery = (textQuery !== "" || detectedPostcode !== "") && submitTick === 0;
    const delayMs = isTypingQuery ? 120 : 0;

    const runFetch = async () => {
      setLoading(true);
      try {
        const sp = new URLSearchParams();
        if (detectedPostcode) {
          sp.set("postcode", detectedPostcode);
          sp.set("radius", radius);
        }
        if (isLargeDb) {
          if (textQuery) sp.set("q", textQuery);
          if (sector !== "all") sp.set("sector", sector);
          if (region !== "all") sp.set("region", region);
          if (excludeSelective) sp.set("excludeSelective", "true");
          if (sixthFormOnly) sp.set("sixthFormOnly", "true");
          if (topFairOnly) sp.set("topFairOnly", "true");
          if (strongSentimentOnly) sp.set("strongSentimentOnly", "true");
          if (serverSortMode === "sentiment") sp.set("sort", "sentiment");
        }
        sp.set("limit", "250");
        const res = await fetch(`/api/schools?${sp.toString()}`, {
          signal: controller.signal,
        });
        if (!active || controller.signal.aborted) return;
        if (res.ok) {
          const data = await res.json();
          if (!active || controller.signal.aborted) return;
          if (needsExpandedPool) {
            setPoolLatched(true);
          }
          setFailedFetchKey(null);
          setServerResult({
            key: fetchKey,
            schools: data.schools ?? [],
            totalMatched: data.totalMatched ?? (data.schools?.length ?? 0),
            resolvedPc: data.resolvedPostcode ? data.resolvedPostcode.postcode : null,
          });
          setLoading(false);
        } else {
          setFailedFetchKey(fetchKey);
          setLoading(false);
        }
      } catch (err) {
        if (!active || controller.signal.aborted) return;
        if ((err as Error).name !== "AbortError") {
          console.error("School search fetch failed:", err);
          setFailedFetchKey(fetchKey);
        }
        setLoading(false);
      }
    };

    const timer = delayMs > 0 ? setTimeout(runFetch, delayMs) : null;
    if (delayMs === 0) {
      void runFetch();
    }

    return () => {
      active = false;
      if (timer) clearTimeout(timer);
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    needsServerFetch,
    needsExpandedPool,
    fetchKey,
    detectedPostcode,
    radius,
    isLargeDb,
    textQuery,
    sector,
    region,
    excludeSelective,
    sixthFormOnly,
    topFairOnly,
    strongSentimentOnly,
    serverSortMode,
    submitTick,
  ]);

  const isPendingFetch =
    needsServerFetch && serverResult?.key !== fetchKey && failedFetchKey !== fetchKey;
  const isUpdating = needsServerFetch && (loading || isPendingFetch);

  const activeSchools = needsServerFetch
    ? serverResult?.key === fetchKey
      ? serverResult.schools
      : (serverResult?.schools ?? initialSchools)
    : initialSchools;
  const resolvedPc =
    needsServerFetch && serverResult?.key === fetchKey
      ? serverResult.resolvedPc
      : null;
  const totalMatchedCount =
    needsServerFetch && serverResult?.key === fetchKey
      ? serverResult.totalMatched
      : totalDbSchools;

  // Synchronous client-side filtering, weighted ranking & custom sorting
  const rankedSchools = useMemo(() => {
    const q = textQuery.toLowerCase();
    const filtered = activeSchools.filter((school) => {
      if (sector !== "all" && school.sector !== sector) return false;
      if (region !== "all" && school.region !== region) return false;
      if (excludeSelective && school.admissionsPolicy.startsWith("Selective")) return false;
      if (sixthFormOnly && !school.hasSixthForm) return false;
      if (topFairOnly && (school.scores.contextualDeltaA8 ?? -99) < 5) return false;
      if (strongSentimentOnly && !isStrongParentSentiment(school)) return false;
      if (q) {
        const haystack =
          `${school.name} ${school.urn} ${school.laName} ${school.town ?? ""} ${school.postcode} ${school.trustName ?? ""}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    const computed = filtered.map((school) => ({
      school,
      calc: computeCompositeScore(school, weights),
      rank: null as number | null,
    }));

    computed.sort((a, b) => {
      if (sortBy === "a8") {
        return (b.school.ks4?.attainment8 ?? -1) - (a.school.ks4?.attainment8 ?? -1);
      }
      if (sortBy === "alevel") {
        return (b.school.ks5?.alevelAps ?? -1) - (a.school.ks5?.alevelAps ?? -1);
      }
      if (sortBy === "offer") {
        return (
          (b.school.admissions?.firstPrefOfferPct ?? -1) -
          (a.school.admissions?.firstPrefOfferPct ?? -1)
        );
      }
      if (sortBy === "ptr") {
        return (
          (a.school.workforce?.pupilTeacherRatio ?? 999) -
          (b.school.workforce?.pupilTeacherRatio ?? 999)
        );
      }
      if (sortBy === "sentiment") {
        const aRec =
          a.school.parentView && a.school.parentView.responses >= 10
            ? (a.school.parentView.recommendPct ?? -1)
            : -1;
        const bRec =
          b.school.parentView && b.school.parentView.responses >= 10
            ? (b.school.parentView.recommendPct ?? -1)
            : -1;
        if (bRec !== aRec) return bRec - aRec;
        return (b.school.parentView?.responses ?? 0) - (a.school.parentView?.responses ?? 0);
      }
      if (sortBy === "distance" && resolvedPc) {
        return (a.school.distanceMiles ?? 999) - (b.school.distanceMiles ?? 999);
      }
      if (a.calc.isRanked && !b.calc.isRanked) return -1;
      if (!a.calc.isRanked && b.calc.isRanked) return 1;
      if (a.calc.isRanked && b.calc.isRanked) {
        return (b.calc.score ?? 0) - (a.calc.score ?? 0);
      }
      return (a.school.distanceMiles ?? 999) - (b.school.distanceMiles ?? 999);
    });

    let rankNum = 0;
    for (const item of computed) {
      if (item.calc.isRanked) {
        rankNum += 1;
        item.rank = rankNum;
      }
    }
    return computed;
  }, [
    activeSchools,
    textQuery,
    sector,
    region,
    excludeSelective,
    sixthFormOnly,
    topFairOnly,
    strongSentimentOnly,
    weights,
    sortBy,
    resolvedPc,
  ]);

  const totalPages = Math.max(1, Math.ceil(rankedSchools.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageStart = (currentPage - 1) * pageSize;
  const visibleSchools = rankedSchools.slice(pageStart, pageStart + pageSize);

  const totalWeight =
    weights.p1 + weights.p2 + weights.p3 + weights.p4 + weights.p5 + weights.p6;

  const activeFilterCount =
    (sector !== "all" ? 1 : 0) +
    (excludeSelective ? 1 : 0) +
    (sixthFormOnly ? 1 : 0) +
    (topFairOnly ? 1 : 0) +
    (strongSentimentOnly ? 1 : 0);

  const handleSlider = (key: keyof WeightConfig, value: number) => {
    setSliderWeight(key, value);
  };

  const resetAllFilters = () => {
    setSearchInput("");
    setSector("all");
    setRegion("all");
    setExcludeSelective(false);
    setSixthFormOnly(false);
    setTopFairOnly(false);
    setStrongSentimentOnly(false);
    setSortBy("score");
    setPage(1);
  };

  const jumpToRegion = (targetRegion: string) => {
    setRegion((prev) => (prev === targetRegion ? "all" : targetRegion));
    setPage(1);
    const el = document.getElementById("results-anchor");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const heroTitle =
    persona === "teacher"
      ? "Research any England school before you apply."
      : persona === "student"
        ? "Compare GCSE & Sixth Form schools across England."
        : "Find the right secondary school near you.";

  const heroSub =
    persona === "teacher"
      ? "Inspect pupil-to-teacher ratios, mean pay, staff sickness, behaviour climate, and school trust trends."
      : persona === "student"
        ? "Check A-Level average grades, GCSE results, university destinations, and how happy pupils feel."
        : "Search by postcode or school name to see GCSE results, parent ratings, Ofsted reports, and chances of getting in.";

  return (
    <div className="stack-md">
      {/* COMPACT FRIENDLY HERO + OVERLAPPING SIMPLIFIED SEARCH CARD */}
      <section className="hero-cluster" aria-label="Search England secondary schools">
        <div className="hero-banner">
          <Image
            src="/images/hero-campus.webp"
            alt="Sunlit English secondary school campus"
            width={1100}
            height={312}
            priority
            unoptimized
            className="hero-banner-img"
          />
          <div className="hero-banner-scrim" aria-hidden="true" />
          <div className="hero-banner-content">
            <div className="hero-banner-eyebrow">
              <span className="hero-banner-dot" aria-hidden="true" />
              Official UK Gov &amp; Ofsted Data · Free &amp; Independent
            </div>
            <h1 className="hero-banner-title serif">{heroTitle}</h1>
            <p className="hero-banner-sub">{heroSub}</p>
          </div>
        </div>

        {/* ELEVATED UNIFIED SEARCH BAR */}
        <div id="school-explorer" className="command-card">
          <div className="command-main-row">
            <div className="command-search-box">
              <svg
                className="command-search-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
              <input
                id="search-query"
                type="text"
                className="command-search-input"
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  setPage(1);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    setSubmitTick((t) => t + 1);
                    setPage(1);
                  }
                }}
                placeholder="Postcode (e.g. SW1A) or school..."
                aria-label="Search by UK postcode or school name"
              />
              {searchInput && (
                <button
                  type="button"
                  className="command-clear-btn"
                  aria-label="Clear search"
                  onClick={() => {
                    setSearchInput("");
                    setPage(1);
                  }}
                >
                  ×
                </button>
              )}
            </div>

            <div className="command-controls">
              <select
                id="filter-region"
                className="select command-select command-desktop-only"
                value={region}
                onChange={(e) => {
                  setRegion(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by England region"
              >
                <option value="all">All England</option>
                {regions.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>

              <select
                id="search-radius"
                className="select command-select command-select-radius command-desktop-only"
                value={radius}
                onChange={(e) => {
                  setRadius(e.target.value);
                  setPage(1);
                }}
                aria-label="Search radius in miles"
              >
                <option value="5">Within 5 mi</option>
                <option value="15">Within 15 mi</option>
                <option value="30">Within 30 mi</option>
                <option value="60">Within 60 mi</option>
              </select>

              <button
                id="toggle-filters-btn"
                type="button"
                className={`btn btn-sm command-filter-btn ${filtersOpen ? "btn-soft" : ""}`}
                onClick={() => setFiltersOpen((v) => !v)}
                aria-expanded={filtersOpen}
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path d="M3 6h18M7 12h10M10 18h4" />
                </svg>
                <span>
                  <span className="hide-sm">More </span>Filters
                </span>
                {(activeFilterCount > 0 || region !== "all") && (
                  <span className="nav-badge">
                    {activeFilterCount + (region !== "all" ? 1 : 0)}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* COLLAPSIBLE MORE FILTERS DRAWER (INCLUDES MOBILE REGION/RADIUS + TUCKED RANKING BUILDER) */}
          {filtersOpen && (
            <div className="command-filters-drawer">
              <div className="command-filters-mobile-selects">
                <label className="mobile-filter-field">
                  <span>Region</span>
                  <select
                    className="select command-select"
                    value={region}
                    onChange={(e) => {
                      setRegion(e.target.value);
                      setPage(1);
                    }}
                    aria-label="Filter by region"
                  >
                    <option value="all">All England</option>
                    {regions.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="mobile-filter-field">
                  <span>Distance</span>
                  <select
                    className="select command-select"
                    value={radius}
                    onChange={(e) => {
                      setRadius(e.target.value);
                      setPage(1);
                    }}
                    aria-label="Distance radius"
                  >
                    <option value="5">Within 5 mi</option>
                    <option value="15">Within 15 mi</option>
                    <option value="30">Within 30 mi</option>
                    <option value="60">Within 60 mi</option>
                  </select>
                </label>
              </div>

              <div className="command-filters-left">
                <div className="segmented segmented-compact" role="group" aria-label="Sector filter">
                  {(["all", "state", "independent"] as const).map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => {
                        setSector(sec);
                        setPage(1);
                      }}
                      className={`seg-btn ${sector === sec ? "active" : ""}`}
                    >
                      {sec === "all"
                        ? "All Schools"
                        : sec === "state"
                          ? "Free State"
                          : "Independent"}
                    </button>
                  ))}
                </div>

                <label className="checkbox-label">
                  <input
                    id="filter-exclude-selective"
                    type="checkbox"
                    checked={excludeSelective}
                    onChange={(e) => {
                      setExcludeSelective(e.target.checked);
                      setPage(1);
                    }}
                  />
                  Exclude Grammar / Selective
                </label>

                <label className="checkbox-label">
                  <input
                    id="filter-sixth-form"
                    type="checkbox"
                    checked={sixthFormOnly}
                    onChange={(e) => {
                      setSixthFormOnly(e.target.checked);
                      setPage(1);
                    }}
                  />
                  Has Sixth Form (16–18)
                </label>

                <label className="checkbox-label">
                  <input
                    id="filter-top-fair"
                    type="checkbox"
                    checked={topFairOnly}
                    onChange={(e) => {
                      setTopFairOnly(e.target.checked);
                      setPage(1);
                    }}
                  />
                  Outperforms Similar Schools (+5 GCSE)
                </label>
              </div>

              <div className="command-filters-advanced">
                <button
                  id="toggle-weights-btn"
                  type="button"
                  className={`btn btn-sm ${showWeights ? "btn-primary" : "btn-soft"}`}
                  onClick={() => setShowWeights((v) => !v)}
                  aria-expanded={showWeights}
                >
                  {showWeights ? "Hide Custom Ranking Weights" : "⚙ Build Your Own Ranking"}
                </button>

                <button
                  type="button"
                  className="command-reset-link"
                  onClick={resetAllFilters}
                >
                  Reset filters
                </button>
              </div>
            </div>
          )}

          {/* 4 PLAIN-ENGLISH QUICK FILTER CHIPS (HORIZONTAL SWIPE ON MOBILE) */}
          <div className="quick-chips-bar" role="group" aria-label="Quick filters">
            <button
              id="chip-nonselective"
              type="button"
              className={`quick-chip ${excludeSelective ? "active" : ""}`}
              onClick={() => {
                setExcludeSelective((v) => !v);
                setPage(1);
              }}
            >
              Non-Selective
            </button>
            <button
              id="chip-sentiment"
              type="button"
              className={`quick-chip ${strongSentimentOnly ? "active" : ""}`}
              onClick={() => {
                setStrongSentimentOnly((v) => !v);
                setPage(1);
              }}
            >
              Parents Recommend 85%+
            </button>
            <button
              id="chip-sixth"
              type="button"
              className={`quick-chip ${sixthFormOnly ? "active" : ""}`}
              onClick={() => {
                setSixthFormOnly((v) => !v);
                setPage(1);
              }}
            >
              Sixth Form (16–18)
            </button>
            <button
              id="chip-state"
              type="button"
              className={`quick-chip ${sector === "state" ? "active" : ""}`}
              onClick={() => {
                setSector((s) => (s === "state" ? "all" : "state"));
                setPage(1);
              }}
            >
              Free State Schools
            </button>
            {(activeFilterCount > 0 || region !== "all" || searchInput) && (
              <button
                type="button"
                className="command-reset-link quick-chips-clear"
                onClick={resetAllFilters}
              >
                Clear all
              </button>
            )}
          </div>
        </div>
      </section>

      {/* COLLAPSIBLE BUILD YOUR OWN RANKING DRAWER (OPENED FROM MORE FILTERS) */}
      {showWeights && (
        <section className="panel" aria-label="Build your own ranking controls">
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
            }}
          >
            <div>
              <h2 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>
                Build Your Own Ranking
              </h2>
              <p style={{ margin: "3px 0 0", fontSize: 12.5, color: "var(--ink-muted)" }}>
                Adjust how much weight ReSchool gives to GCSEs, Sixth Form, pastoral climate,
                inclusion, parent views, and staffing.
              </p>
            </div>
            <div className="preset-strip">
              {(
                Object.keys(RANKING_PRESETS) as Array<Exclude<PresetKey, "custom">>
              ).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => applyPreset(key)}
                  className={`preset-chip ${activePreset === key ? "active" : ""}`}
                >
                  {RANKING_PRESETS[key].label}
                </button>
              ))}
            </div>
          </div>

          <div className="slider-grid">
            {PILLAR_METADATA.map((meta) => {
              const raw = weights[meta.key];
              const pct = totalWeight > 0 ? Math.round((raw / totalWeight) * 100) : 0;
              return (
                <div key={meta.key} className="slider-item">
                  <div className="slider-head">
                    <span style={{ fontWeight: 600 }}>
                      <span
                        className="slider-dot"
                        style={{ backgroundColor: meta.color }}
                      />
                      {meta.short}
                    </span>
                    <span className="mono" style={{ color: "var(--ink-secondary)" }}>
                      {pct}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={50}
                    step={5}
                    value={raw}
                    aria-label={`${meta.label} weight`}
                    onChange={(e) => handleSlider(meta.key, Number(e.target.value))}
                  />
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* CLEAN RESULTS META BAR + PLAIN-ENGLISH SORT + LIST/MAP TOGGLE */}
      <div id="results-anchor" className="results-bar">
        <div className="results-bar-left">
          <span>
            {isUpdating ? (
              "Updating matching schools…"
            ) : (
              <>
                Showing <strong>{rankedSchools.length.toLocaleString()}</strong>
                {totalMatchedCount > rankedSchools.length
                  ? ` of ${totalMatchedCount.toLocaleString()}`
                  : ""}{" "}
                schools
                {region !== "all" ? (
                  <>
                    {" "}
                    in <strong>{region}</strong>
                  </>
                ) : null}
                {resolvedPc ? (
                  <>
                    {" "}
                    within <strong>{radius} mi</strong> of <strong>{resolvedPc}</strong>
                  </>
                ) : null}
              </>
            )}
          </span>
        </div>

        <div className="results-bar-right">
          <div className="segmented segmented-compact" role="group" aria-label="View layout">
            <button
              id="view-mode-list"
              type="button"
              onClick={() => setViewMode("list")}
              className={`seg-btn ${viewMode === "list" ? "active" : ""}`}
            >
              List
            </button>
            <button
              id="view-mode-map"
              type="button"
              onClick={() => setViewMode("map")}
              className={`seg-btn ${viewMode === "map" ? "active" : ""}`}
            >
              Map
            </button>
          </div>

          <select
            id="sort-by"
            className="select sort-select"
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value as SortKey);
              setPage(1);
            }}
            aria-label="Sort schools by"
          >
            <option value="score">
              Sort: {activePreset === "custom" ? "Custom Ranking" : "Best Overall"}
            </option>
            <option value="sentiment">Sort: Highest Parent Rating</option>
            <option value="a8">Sort: Highest GCSE Results</option>
            <option value="alevel">Sort: Highest A-Levels</option>
            <option value="offer">Sort: Easiest to Get Into</option>
            <option value="ptr">Sort: Smallest Class Ratios</option>
            {resolvedPc && <option value="distance">Sort: Nearest to {resolvedPc}</option>}
          </select>
        </div>
      </div>

      {/* MAP VIEW OR AIRY MINIMALIST SCHOOL SCAN ROWS */}
      {viewMode === "map" ? (
        <SchoolMapLibre rankedSchools={rankedSchools} />
      ) : (
        <section className="stack-md" aria-label="Ranked school results">
          {rankedSchools.length === 0 ? (
            isUpdating ? (
              <div className="panel" style={{ textAlign: "center", padding: "36px 20px" }}>
                <p style={{ margin: 0, fontWeight: 600, color: "var(--ink-secondary)" }}>
                  Loading matching England schools…
                </p>
              </div>
            ) : (
              <div className="panel" style={{ textAlign: "center", padding: "36px 20px" }}>
                <p style={{ margin: 0, fontWeight: 600 }}>
                  No schools match your current filters.
                </p>
                <p style={{ margin: "6px 0 14px", fontSize: 13, color: "var(--ink-muted)" }}>
                  Try widening your postcode radius, clearing search text, or switching to All
                  Sectors.
                </p>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={resetAllFilters}
                >
                  Reset All Filters
                </button>
              </div>
            )
          ) : (
            <>
              <div
                className="scan-list"
                style={isUpdating ? { opacity: 0.65, transition: "opacity 140ms ease" } : undefined}
              >
                {visibleSchools.map(({ school, calc, rank }) => {
                  const compared = isCompared(school.urn);
                  const saved = isShortlisted(school.urn);
                  const isAuditOpen = auditUrn === school.urn;
                  const tier = getScoreTier(calc.isRanked, calc.score);
                  const ofstedShort = getInspectionShortLabel(school);
                  const fairDelta = school.scores.contextualDeltaA8;
                  const plainGcseSub = getPlainGcseNote(
                    fairDelta,
                    Boolean(school.ks4?.igcseCaveat)
                  );
                  const isSelective = school.admissionsPolicy.startsWith("Selective");
                  const plainType = getPlainSchoolType(school);
                  const pv = school.parentView;
                  const hasSurvey = Boolean(pv && pv.responses >= 10 && pv.recommendPct != null);

                  const kpis =
                    persona === "parent"
                      ? [
                          {
                            label: "GCSE Score",
                            val:
                              school.ks4?.attainment8 != null && !school.ks4.igcseCaveat
                                ? school.ks4.attainment8.toFixed(1)
                                : school.ks4?.igcseCaveat
                                  ? "IGCSE"
                                  : "—",
                            sub: plainGcseSub,
                            tone: fairDelta != null && fairDelta >= 2 ? "good" : "",
                          },
                          {
                            label: "Parent Rating",
                            val: hasSurvey && pv?.recommendPct != null
                              ? `${Math.round(pv.recommendPct)}%`
                              : school.ofsted?.legacyOverallGrade
                                ? school.ofsted.legacyOverallGrade
                                : school.ofsted?.frameworkVersion === "report_card_2025"
                                  ? "Report Card"
                                  : school.sector === "independent"
                                    ? "ISI"
                                    : "—",
                            sub: hasSurvey && pv
                              ? `${pv.responses.toLocaleString()} parents`
                              : school.sector === "independent"
                                ? "ISI inspected"
                                : "Ofsted rating",
                            tone:
                              hasSurvey && pv?.recommendPct != null && pv.recommendPct >= 85
                                ? "good"
                                : "",
                          },
                          {
                            label: "Offer Rate",
                            val:
                              school.admissions?.firstPrefOfferPct != null
                                ? `${Math.round(school.admissions.firstPrefOfferPct)}%`
                                : school.sector === "independent"
                                  ? "Direct"
                                  : "—",
                            sub: getPlainOfferNote(
                              school.admissions?.firstPrefOfferPct ?? null,
                              school.sector,
                              isSelective
                            ),
                            tone:
                              school.admissions?.firstPrefOfferPct != null &&
                              school.admissions.firstPrefOfferPct >= 75
                                ? "good"
                                : "",
                          },
                        ]
                      : persona === "student"
                        ? [
                            {
                              label: "A-Level Avg",
                              val: school.ks5?.alevelAvgGrade
                                ? school.ks5.alevelAvgGrade
                                : school.hasSixthForm
                                  ? "6th Form"
                                  : "No 6th",
                              sub:
                                school.hasSixthForm
                                  ? school.destinations?.hePct != null
                                    ? `${school.destinations.hePct}% go to Uni`
                                    : "Sixth Form (16–18)"
                                  : "Ages 11–16 only",
                              tone:
                                school.ks5?.alevelAps != null && school.ks5.alevelAps >= 40
                                  ? "good"
                                  : "",
                            },
                            {
                              label: "GCSE Results",
                              val:
                                school.ks4?.attainment8 != null && !school.ks4.igcseCaveat
                                  ? school.ks4.attainment8.toFixed(1)
                                  : school.ks4?.igcseCaveat
                                    ? "IGCSE"
                                    : "—",
                              sub:
                                school.ks4?.engMaths5Plus != null && !school.ks4.igcseCaveat
                                  ? `${Math.round(school.ks4.engMaths5Plus)}% pass Eng & Maths`
                                  : plainGcseSub,
                              tone: fairDelta != null && fairDelta >= 2 ? "good" : "",
                            },
                            {
                              label: "Happy & Safe",
                              val:
                                hasSurvey && pv?.happySafePct != null
                                  ? `${Math.round(pv.happySafePct)}%`
                                  : school.destinations?.russellGroupPct != null
                                    ? `${school.destinations.russellGroupPct}%`
                                    : ofstedShort,
                              sub:
                                hasSurvey && pv
                                  ? `${pv.responses.toLocaleString()} parent reviews`
                                  : school.destinations?.russellGroupPct != null
                                    ? "Russell Group Uni"
                                    : "Official inspection",
                              tone:
                                hasSurvey && pv?.happySafePct != null && pv.happySafePct >= 85
                                  ? "good"
                                  : "",
                            },
                          ]
                        : [
                            {
                              label: "Pupil : Teacher",
                              val:
                                school.workforce?.pupilTeacherRatio != null
                                  ? `${school.workforce.pupilTeacherRatio} : 1`
                                  : "—",
                              sub: school.workforce
                                ? `Eng avg ${ENGLAND_BENCHMARKS.pupilTeacherRatio} : 1`
                                : "State census only",
                              tone:
                                school.workforce?.pupilTeacherRatio != null &&
                                school.workforce.pupilTeacherRatio <= 16
                                  ? "good"
                                  : "",
                            },
                            {
                              label: "Mean Salary",
                              val:
                                school.workforce?.meanTeacherSalary != null
                                  ? `£${(school.workforce.meanTeacherSalary / 1000).toFixed(1)}k`
                                  : "Indep.",
                              sub:
                                school.workforce?.avgSickDays != null
                                  ? `${school.workforce.avgSickDays} sick days/yr`
                                  : (school.workforce?.regionalPayBand ?? "Independent scale"),
                              tone:
                                school.finance?.supplySpendPerPupil != null &&
                                school.finance.supplySpendPerPupil > 200
                                  ? "warn"
                                  : "",
                            },
                            {
                              label: "Behaviour Climate",
                              val:
                                hasSurvey && pv?.behaviourGoodPct != null
                                  ? `${Math.round(pv.behaviourGoodPct)}%`
                                  : school.attendance?.suspensionRate != null
                                    ? `${school.attendance.suspensionRate}%`
                                    : "—",
                              sub:
                                hasSurvey && pv?.behaviourGoodPct != null
                                  ? "say well behaved"
                                  : school.workforce != null
                                    ? `${school.workforce.liveVacanciesCount} live vacancies`
                                    : ofstedShort,
                              tone:
                                hasSurvey && pv?.behaviourGoodPct != null && pv.behaviourGoodPct >= 85
                                  ? "good"
                                  : school.attendance?.suspensionRate != null &&
                                      school.attendance.suspensionRate > 20
                                    ? "warn"
                                    : "",
                            },
                          ];

                  return (
                    <article key={school.urn} className="scan-item">
                      <div className="scan-row">
                        {/* Identity */}
                        <div className="scan-identity">
                          <span
                            className={`scan-rank mono ${rank ? "" : "scan-rank-partial"}`}
                            title={
                              rank
                                ? `Ranked #${rank}`
                                : "Partial profile — below 60% active weight coverage"
                            }
                          >
                            {rank ? `#${rank}` : "P"}
                          </span>
                          <div className="scan-title-wrap">
                            <div className="scan-name-line">
                              <Link href={`/school/${school.slug}`} className="scan-school-name">
                                {school.name}
                              </Link>
                              {school.sector === "independent" && (
                                <span className="scan-micro-tag">Indep.</span>
                              )}
                            </div>
                            <div className="scan-meta-line">
                              <span>
                                {school.laName} · {plainType} · {school.gender} · Ages{" "}
                                {school.ageLow}–{school.ageHigh}
                                {school.distanceMiles !== null
                                  ? ` · ${school.distanceMiles} mi away`
                                  : ""}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* 3 Plain-English KPIs */}
                        <div className="scan-kpis">
                          {kpis.map((k) => (
                            <div key={k.label} className="scan-kpi">
                              <div className="scan-kpi-label">{k.label}</div>
                              <div className="scan-kpi-val mono">{k.val}</div>
                              <div className={`scan-kpi-sub ${k.tone}`}>{k.sub}</div>
                            </div>
                          ))}
                        </div>

                        {/* Tiered Score Pill + Minimal Actions */}
                        <div className="scan-actions">
                          <button
                            type="button"
                            className={`score-pill score-pill-${tier}`}
                            onClick={() => setAuditUrn(isAuditOpen ? null : school.urn)}
                            aria-expanded={isAuditOpen}
                            title="Click to see how this score is calculated"
                          >
                            <span className={`score-pill-dot score-pill-dot-${tier}`} />
                            <span className="mono">
                              {calc.isRanked && calc.score !== null
                                ? calc.score.toFixed(1)
                                : "Partial"}
                            </span>
                            <span className="score-pill-caret" aria-hidden="true">
                              {isAuditOpen ? "▴" : "▾"}
                            </span>
                          </button>

                          <button
                            type="button"
                            className={`btn btn-sm ${compared ? "btn-primary" : ""}`}
                            disabled={!compared && compareList.length >= 4}
                            title={
                              !compared && compareList.length >= 4
                                ? "Compare tray is full (4/4)"
                                : compared
                                  ? "Remove from comparison"
                                  : "Add to comparison"
                            }
                            style={
                              !compared && compareList.length >= 4
                                ? { opacity: 0.5, cursor: "not-allowed" }
                                : undefined
                            }
                            onClick={() => toggleCompare(school.urn, school.name)}
                          >
                            {compared
                              ? "✓ Compared"
                              : compareList.length >= 4
                                ? "4/4"
                                : "+ Compare"}
                          </button>

                          <button
                            type="button"
                            className={`btn btn-sm scan-save-btn ${saved ? "saved" : ""}`}
                            title={saved ? "Saved in Mylist" : "Save to Mylist"}
                            aria-label={
                              saved
                                ? `Remove ${school.name} from Mylist`
                                : `Save ${school.name} to Mylist`
                            }
                            aria-pressed={saved}
                            onClick={() =>
                              toggleShortlist({
                                urn: school.urn,
                                slug: school.slug,
                                name: school.name,
                                laName: school.laName,
                                sector: school.sector,
                              })
                            }
                          >
                            <svg
                              width="15"
                              height="15"
                              viewBox="0 0 24 24"
                              fill={saved ? "currentColor" : "none"}
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                            </svg>
                          </button>
                        </div>
                      </div>

                      {/* INLINE CLICK-TO-PEEK SCORE BREAKDOWN + URN / TRUST DETAIL */}
                      {isAuditOpen && (
                        <div className="scan-breakdown">
                          <div className="scan-breakdown-head">
                            <span>
                              <strong>Score Breakdown</strong> ({calc.coveragePct}% data covered ·{" "}
                              <span className="mono">URN {school.urn}</span>
                              {school.trustUid && school.trustName ? (
                                <>
                                  {" · "}
                                  <Link
                                    href={`/trust/${school.trustUid}`}
                                    className="scan-trust-link"
                                  >
                                    {school.trustName}
                                  </Link>
                                </>
                              ) : null}
                              )
                            </span>
                            <Link
                              href={`/school/${school.slug}`}
                              className="scan-breakdown-link"
                            >
                              Full School Profile →
                            </Link>
                          </div>

                          <div className="scan-pillar-grid">
                            {calc.breakdown.map((b) => (
                              <div key={b.key} className="scan-pillar-cell">
                                <div className="scan-pillar-top">
                                  <span className="scan-pillar-name">{b.short}</span>
                                  <span className="mono scan-pillar-val">
                                    {b.available && b.value !== null ? b.value : "—"}
                                  </span>
                                </div>
                                <div className="bar-track">
                                  <div
                                    className="bar-fill"
                                    style={{
                                      width: `${b.available && b.value !== null ? b.value : 0}%`,
                                      backgroundColor: b.color,
                                    }}
                                  />
                                </div>
                                <span className="scan-pillar-wt">
                                  Weight: {b.effectiveWeight}%
                                </span>
                              </div>
                            ))}
                          </div>

                          {(() => {
                            const cultureLine = getCompactCultureLine(school, persona);
                            return cultureLine ? (
                              <div className="scan-sentiment-strip">{cultureLine}</div>
                            ) : null;
                          })()}

                          {school.scores.peerSummary && (
                            <p className="scan-peer-note">{school.scores.peerSummary}</p>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>

              {/* PAGINATION CONTROLS */}
              {rankedSchools.length > 0 && (
                <nav className="panel pagination-bar" aria-label="Pagination">
                  <span style={{ color: "var(--ink-secondary)" }}>
                    Showing <strong>{pageStart + 1}</strong>–
                    <strong>{Math.min(pageStart + pageSize, rankedSchools.length)}</strong> of{" "}
                    <strong>{rankedSchools.length}</strong> schools
                    {isLargeDb ? ` (${totalDbSchools.toLocaleString()} in England)` : ""}
                  </span>
                  <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                    <select
                      aria-label="Schools per page"
                      className="select"
                      style={{ width: "auto", height: 32, fontSize: 12.5 }}
                      value={pageSize}
                      onChange={(e) => {
                        setPageSize(Number(e.target.value));
                        setPage(1);
                      }}
                    >
                      <option value={15}>15 / page</option>
                      <option value={25}>25 / page</option>
                      <option value={50}>50 / page</option>
                    </select>
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={currentPage <= 1}
                      style={
                        currentPage <= 1 ? { opacity: 0.5, cursor: "not-allowed" } : undefined
                      }
                      onClick={() => {
                        setPage((p) => Math.max(1, p - 1));
                        const el = document.getElementById("results-anchor");
                        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
                      }}
                    >
                      ← Prev
                    </button>
                    <span className="mono" style={{ fontSize: 12.5, padding: "0 4px" }}>
                      Page {currentPage} / {totalPages}
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={currentPage >= totalPages}
                      style={
                        currentPage >= totalPages
                          ? { opacity: 0.5, cursor: "not-allowed" }
                          : undefined
                      }
                      onClick={() => {
                        setPage((p) => Math.min(totalPages, p + 1));
                        const el = document.getElementById("results-anchor");
                        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
                      }}
                    >
                      Next →
                    </button>
                  </div>
                </nav>
              )}
            </>
          )}
        </section>
      )}

      {/* 2025/26 DfE NOTE PLACED CLEANLY UNDER THE SCHOOL LIST */}
      <details className="dfe-note-details">
        <summary className="dfe-note-summary">
          <strong>ⓘ 2025/26 DfE Accountability Note:</strong>{" "}
          <span>
            Progress 8 is paused nationally — rankings use 2025/26 Attainment 8 + Fair Comparison
            (Similar Peers)
          </span>
        </summary>
        <p className="dfe-note-body">
          Because 2020–21 primary KS2 SATs were cancelled, the Department for Education cannot
          publish Progress 8 for 2024/25 or 2025/26 GCSE cohorts. ReSchool pairs 2025/26
          Attainment 8, English &amp; Maths 5+, EBacc, and{" "}
          <strong>Fair Comparison (Similar Peers)</strong> benchmarks alongside each school&apos;s
          last published 2023/24 Progress 8.
        </p>
      </details>

      {/* #6 BROWSE BY ENGLAND REGION DIRECTORY STRIP */}
      <section className="panel region-directory" aria-label="Browse secondary schools by England region">
        <div className="region-directory-head">
          <div>
            <h2 className="region-directory-title">Browse Secondary Schools by England Region</h2>
            <p className="region-directory-sub">
              Jump straight into regional rankings across all{" "}
              {coverageStats.totalSchools.toLocaleString()} state-funded &amp; independent schools.
            </p>
          </div>
          <button
            type="button"
            className="command-reset-link"
            onClick={() => {
              setRegion("all");
              setPage(1);
              const el = document.getElementById("results-anchor");
              if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
          >
            All England ({coverageStats.totalSchools.toLocaleString()})
          </button>
        </div>

        <div className="region-grid">
          {regionCounts.map((item) => {
            const isActive = region === item.region;
            return (
              <button
                key={item.region}
                type="button"
                className={`region-card-btn ${isActive ? "active" : ""}`}
                onClick={() => jumpToRegion(item.region)}
              >
                <span className="region-card-name">{item.region}</span>
                <span className="region-card-count mono">{item.count.toLocaleString()}</span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
