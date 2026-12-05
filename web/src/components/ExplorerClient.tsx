"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  computeCompositeScore,
  ENGLAND_BENCHMARKS,
  PILLAR_METADATA,
  RANKING_PRESETS,
} from "@/lib/scoring";
import type { CoverageStats } from "@/lib/queries";
import type { PresetKey, SchoolSummary, WeightConfig } from "@/lib/types";
import { useAppContext } from "./CompareContext";
import { ContextualDeltaBadge, InspectionBadge } from "./SchoolBadges";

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

interface ExplorerClientProps {
  initialSchools: SchoolSummary[];
  totalDbSchools: number;
  coverageStats: CoverageStats;
  regions: string[];
}

export function ExplorerClient({
  initialSchools,
  totalDbSchools,
  coverageStats,
  regions,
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
  const [loading, setLoading] = useState(false);

  // Filters
  const [query, setQuery] = useState("");
  const [postcode, setPostcode] = useState("");
  const [radius, setRadius] = useState("15");
  const [sector, setSector] = useState<"all" | "state" | "independent">("all");
  const [region, setRegion] = useState("all");
  const [excludeSelective, setExcludeSelective] = useState(false);
  const [sixthFormOnly, setSixthFormOnly] = useState(false);
  const [viewMode, setViewMode] = useState<"list" | "map">("list");

  // Pagination & ranking controls
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [showWeights, setShowWeights] = useState(false);
  const [poolLatched, setPoolLatched] = useState(false);
  const [auditUrn, setAuditUrn] = useState<string | null>(null);
  const [submitTick, setSubmitTick] = useState(0);

  // Lazily expand from the fast 30-school SSR slice to 250 schools when sliders, map, pagination, or presets need a wider pool
  const needsExpandedPool =
    isLargeDb &&
    (poolLatched ||
      showWeights ||
      viewMode === "map" ||
      page > 1 ||
      pageSize > 15 ||
      activePreset !== "parent_balanced" ||
      persona === "teacher");

  const needsServerFetch =
    postcode.trim() !== "" ||
    needsExpandedPool ||
    (isLargeDb &&
      (query.trim() !== "" ||
        sector !== "all" ||
        region !== "all" ||
        excludeSelective ||
        sixthFormOnly));

  const fetchKey = `${postcode.trim().toUpperCase()}|${radius}|${isLargeDb ? query.trim().toLowerCase() : ""}|${isLargeDb ? sector : ""}|${isLargeDb ? region : ""}|${isLargeDb ? excludeSelective : ""}|${isLargeDb ? sixthFormOnly : ""}|${needsExpandedPool ? "250" : "base"}|${submitTick}`;

  // Server-side R-Tree spatial lookup (and full FTS5 search / 250-pool expansion on demand)
  useEffect(() => {
    if (!needsServerFetch) return;
    if (serverResult?.key === fetchKey) return;

    const controller = new AbortController();
    const delayMs =
      submitTick > 0 || (needsExpandedPool && !query.trim() && !postcode.trim()) ? 0 : 120;

    const runFetch = async () => {
      setLoading(true);
      try {
        const sp = new URLSearchParams();
        if (postcode.trim()) {
          sp.set("postcode", postcode.trim());
          sp.set("radius", radius);
        }
        if (isLargeDb) {
          if (query.trim()) sp.set("q", query.trim());
          if (sector !== "all") sp.set("sector", sector);
          if (region !== "all") sp.set("region", region);
          if (excludeSelective) sp.set("excludeSelective", "true");
          if (sixthFormOnly) sp.set("sixthFormOnly", "true");
        }
        sp.set("limit", "250");
        const res = await fetch(`/api/schools?${sp.toString()}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = await res.json();
          if (needsExpandedPool) {
            setPoolLatched(true);
          }
          setServerResult({
            key: fetchKey,
            schools: data.schools ?? [],
            totalMatched: data.totalMatched ?? (data.schools?.length ?? 0),
            resolvedPc: data.resolvedPostcode ? data.resolvedPostcode.postcode : null,
          });
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          console.error("School search fetch failed:", err);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    const timer = delayMs > 0 ? setTimeout(runFetch, delayMs) : null;
    if (delayMs === 0) {
      void runFetch();
    }

    return () => {
      if (timer) clearTimeout(timer);
      controller.abort();
    };
  }, [
    needsServerFetch,
    needsExpandedPool,
    fetchKey,
    serverResult?.key,
    postcode,
    radius,
    isLargeDb,
    query,
    sector,
    region,
    excludeSelective,
    sixthFormOnly,
    submitTick,
  ]);

  const activeSchools =
    needsServerFetch && serverResult?.key === fetchKey
      ? serverResult.schools
      : initialSchools;
  const resolvedPc =
    needsServerFetch && serverResult?.key === fetchKey
      ? serverResult.resolvedPc
      : null;
  const totalMatchedCount =
    needsServerFetch && serverResult?.key === fetchKey
      ? serverResult.totalMatched
      : totalDbSchools;

  // Synchronous client-side filtering + weighted ranking (0ms response on every button/slider!)
  const rankedSchools = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = activeSchools.filter((school) => {
      if (sector !== "all" && school.sector !== sector) return false;
      if (region !== "all" && school.region !== region) return false;
      if (excludeSelective && school.admissionsPolicy.startsWith("Selective")) return false;
      if (sixthFormOnly && !school.hasSixthForm) return false;
      if (q) {
        const haystack = `${school.name} ${school.urn} ${school.laName} ${school.town ?? ""} ${school.postcode} ${school.trustName ?? ""}`.toLowerCase();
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
  }, [activeSchools, query, sector, region, excludeSelective, sixthFormOnly, weights]);

  const totalPages = Math.max(1, Math.ceil(rankedSchools.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageStart = (currentPage - 1) * pageSize;
  const visibleSchools = rankedSchools.slice(pageStart, pageStart + pageSize);

  const totalWeight =
    weights.p1 + weights.p2 + weights.p3 + weights.p4 + weights.p5 + weights.p6;

  const handleSlider = (key: keyof WeightConfig, value: number) => {
    setSliderWeight(key, value);
  };

  return (
    <div className="stack-lg">
      {/* HERO */}
      <section className="hero-section">
        <div>
          <h1 className="hero-title">
            {persona === "parent"
              ? "Every official record on every secondary school in England—decoded for families, students, and educators."
              : "Every official record on every secondary school in England—decoded before you apply or teach."}
          </h1>
          <p className="hero-lead">
            {persona === "parent"
              ? "Choosing a school for your child, tracking GCSE & A-Level outcomes as a student, or deciding where to teach next shouldn't mean wrestling with dense government spreadsheets and scattered PDFs. ReSchool (reschool.uk) unifies verified DfE, Ofsted, and workforce records by official 6-digit URN—giving you the complete picture of academic progress, school culture, and financial health in seconds."
              : "Schools where staff thrive are schools where pupils thrive. Inspect staffing, workload & stability, pupil-to-teacher ratios, pay, supply-agency spend, behaviour climate, and Multi-Academy Trust trends by 6-digit URN before accepting an interview or signing a contract."}
          </p>
        </div>
        <div className="card-actions" style={{ alignItems: "center" }}>
          <a href="#school-explorer" className="btn btn-primary btn-sm">
            Explore Schools ↓
          </a>
          <Link
            href={
              compareList.length > 0
                ? `/compare?urns=${compareList.map((c) => c.urn).join(",")}`
                : "/compare"
            }
            className="btn btn-soft btn-sm"
          >
            Compare Side-by-Side
          </Link>
        </div>
      </section>

      {/* LIVE COVERAGE STRIP */}
      <section className="stat-grid-3" aria-label="Live England secondary school coverage">
        <div className="kpi-cell" style={{ background: "var(--bg-surface)" }}>
          <div className="kpi-label">Secondary School Profiles</div>
          <div className="kpi-val mono">{coverageStats.totalSchools.toLocaleString()}</div>
          <div className="kpi-sub">
            {coverageStats.stateSchools.toLocaleString()} state-funded &amp;{" "}
            {coverageStats.independentSchools.toLocaleString()} independent across England
          </div>
        </div>
        <div className="kpi-cell" style={{ background: "var(--bg-surface)" }}>
          <div className="kpi-label">Multi-Academy Trusts</div>
          <div className="kpi-val mono">{coverageStats.totalTrusts.toLocaleString()}</div>
          <div className="kpi-sub">Trust-wide academic, financial &amp; staffing rollups</div>
        </div>
        <div className="kpi-cell" style={{ background: "var(--bg-surface)" }}>
          <div className="kpi-label">Official UK Government Datasets</div>
          <div className="kpi-val mono">{coverageStats.datasetsCount}</div>
          <div className="kpi-sub">Unified by 6-digit URN &amp; updated daily</div>
        </div>
      </section>

      {/* SEARCH & FILTER BAR */}
      <section id="school-explorer" className="panel" aria-label="Search and filter schools">
        <div className="filter-grid">
          <input
            id="search-query"
            type="text"
            className="input"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search by school name, URN (e.g. 135316), trust, or town..."
          />
          <input
            id="search-postcode"
            type="text"
            className="input"
            value={postcode}
            onChange={(e) => {
              setPostcode(e.target.value);
              setPage(1);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                setSubmitTick((t) => t + 1);
                setPage(1);
              }
            }}
            placeholder="UK Postcode (e.g. SW1A, M1, B15)"
          />
          <select
            id="search-radius"
            className="select"
            value={radius}
            onChange={(e) => setRadius(e.target.value)}
            aria-label="Search radius in miles"
          >
            <option value="5">Within 5 miles</option>
            <option value="15">Within 15 miles</option>
            <option value="30">Within 30 miles</option>
            <option value="60">Within 60 miles</option>
          </select>
          <select
            id="filter-region"
            className="select"
            value={region}
            onChange={(e) => setRegion(e.target.value)}
            aria-label="Filter by England region"
          >
            <option value="all">All England Regions</option>
            {regions.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-row-bottom">
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 14 }}>
            <div className="segmented" role="group" aria-label="Sector filter">
              {(["all", "state", "independent"] as const).map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setSector(sec)}
                  className={`seg-btn ${sector === sec ? "active" : ""}`}
                >
                  {sec === "all"
                    ? "All Sectors"
                    : sec === "state"
                      ? "State-Funded"
                      : "Independent"}
                </button>
              ))}
            </div>

            <div className="checkbox-group">
              <label className="checkbox-label">
                <input
                  id="filter-exclude-selective"
                  type="checkbox"
                  checked={excludeSelective}
                  onChange={(e) => setExcludeSelective(e.target.checked)}
                />
                Exclude Selective / Grammar
              </label>
              <label className="checkbox-label">
                <input
                  id="filter-sixth-form"
                  type="checkbox"
                  checked={sixthFormOnly}
                  onChange={(e) => setSixthFormOnly(e.target.checked)}
                />
                Has Sixth Form (11–18)
              </label>
            </div>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
            <div className="segmented" role="group" aria-label="View layout">
              <button
                id="view-mode-list"
                type="button"
                onClick={() => setViewMode("list")}
                className={`seg-btn ${viewMode === "list" ? "active" : ""}`}
              >
                Ranked List
              </button>
              <button
                id="view-mode-map"
                type="button"
                onClick={() => setViewMode("map")}
                className={`seg-btn ${viewMode === "map" ? "active" : ""}`}
              >
                UK Street Map
              </button>
            </div>

            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={() => setShowWeights((v) => !v)}
            >
              {showWeights ? "Hide Ranking Builder" : "Build Your Own Ranking"}
            </button>
          </div>
        </div>
      </section>

      {/* BUILD YOUR OWN RANKING */}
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
              <h2 style={{ margin: 0, fontSize: 15.5, fontWeight: 700 }}>
                Build Your Own Ranking
              </h2>
              <p style={{ margin: "3px 0 0", fontSize: 12.5, color: "var(--ink-muted)" }}>
                Missing pillars re-normalise automatically; schools below 60% active-weight
                coverage display as Unranked Partial Profiles.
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

      {/* PROGRESS 8 2025/26 NATIONAL PAUSE CALLOUT */}
      <div className="callout callout-info">
        <strong>2025/26 DfE Accountability Note:</strong> Progress 8 cannot be calculated
        nationally for 2024/25 or 2025/26 GCSE cohorts (2020–21 primary KS2 SATs were
        cancelled). Rankings use 2025/26 Attainment 8, English &amp; Maths 5+, EBacc, and{" "}
        <strong>Fair Comparison (Similar Peers)</strong> benchmarks alongside each school&apos;s
        last published 2023/24 Progress 8.
      </div>

      {/* RESULTS META */}
      <div className="results-meta">
        <span>
          {loading ? (
            "Updating results…"
          ) : (
            <>
              Showing <strong>{rankedSchools.length.toLocaleString()}</strong>
              {totalMatchedCount > rankedSchools.length
                ? ` of ${totalMatchedCount.toLocaleString()} matching`
                : ""}{" "}
              England secondary schools
              {resolvedPc ? ` within ${radius} miles of ${resolvedPc}` : ""}
            </>
          )}
        </span>
        <span>
          Preset:{" "}
          <strong>
            {activePreset === "custom"
              ? "Custom Weights"
              : RANKING_PRESETS[activePreset].label}
          </strong>{" "}
          · Showing{" "}
          <strong>
            {persona === "parent" ? "Parent Admission KPIs" : "Teacher Recruitment KPIs"}
          </strong>
        </span>
      </div>

      {/* MAP VIEW OR RANKED CARDS */}
      {viewMode === "map" ? (
        <SchoolMapLibre rankedSchools={rankedSchools} />
      ) : (
        <section className="stack-md" aria-label="Ranked school results">
          {rankedSchools.length === 0 ? (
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
                onClick={() => {
                  setQuery("");
                  setPostcode("");
                  setSector("all");
                  setRegion("all");
                  setExcludeSelective(false);
                  setSixthFormOnly(false);
                }}
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <>
              {visibleSchools.map(({ school, calc, rank }) => {
              const compared = isCompared(school.urn);
              const saved = isShortlisted(school.urn);
              const isAuditOpen = auditUrn === school.urn;

              const kpis =
                persona === "parent"
                  ? [
                      {
                        label: "Attainment 8 (25/26)",
                        val:
                          school.ks4?.attainment8 != null
                            ? `${school.ks4.attainment8.toFixed(1)}${school.ks4.igcseCaveat ? " *" : ""}`
                            : "N/A",
                        sub: school.ks4?.igcseCaveat
                          ? "IGCSEs excluded by DfE"
                          : `Eng avg: ${ENGLAND_BENCHMARKS.attainment8}`,
                        tone: "",
                      },
                      {
                        label: "Eng & Maths 5+ / A-Level",
                        val:
                          school.ks4?.engMaths5Plus != null
                            ? `${school.ks4.engMaths5Plus}%${school.ks4.igcseCaveat ? " *" : ""}`
                            : "N/A",
                        sub: school.ks5?.alevelAvgGrade
                          ? `A-Level avg: ${school.ks5.alevelAvgGrade} (${school.ks5.alevelAps})`
                          : "11–16 (No 6th Form)",
                        tone: "",
                      },
                      {
                        label: "1st-Pref Offer Rate",
                        val:
                          school.admissions?.firstPrefOfferPct != null
                            ? `${school.admissions.firstPrefOfferPct}%`
                            : "Independent",
                        sub: school.admissions?.oversubscriptionRatio
                          ? `Oversub ratio: ${school.admissions.oversubscriptionRatio}×`
                          : "Direct entry",
                        tone: "",
                      },
                      {
                        label: "Attendance / Parent View",
                        val:
                          school.attendance?.overallAttendancePct != null
                            ? `${school.attendance.overallAttendancePct}%`
                            : "Not published",
                        sub:
                          school.parentView?.recommendPct != null
                            ? `${school.parentView.recommendPct}% recommend (${school.parentView.responses})`
                            : "State-only dataset",
                        tone: "",
                      },
                    ]
                  : [
                      {
                        label: "Pupil : Teacher Ratio",
                        val:
                          school.workforce?.pupilTeacherRatio != null
                            ? `${school.workforce.pupilTeacherRatio} : 1`
                            : "Not published",
                        sub: school.workforce
                          ? `Eng avg: ${ENGLAND_BENCHMARKS.pupilTeacherRatio} : 1`
                          : "State-only census",
                        tone: "",
                      },
                      {
                        label: "Mean Teacher Salary",
                        val:
                          school.workforce?.meanTeacherSalary != null
                            ? `£${(school.workforce.meanTeacherSalary / 1000).toFixed(1)}k`
                            : "Not published",
                        sub: school.workforce?.regionalPayBand ?? "Independent pay scale",
                        tone: "",
                      },
                      {
                        label: "Supply Spend / Pupil",
                        val:
                          school.finance?.supplySpendPerPupil != null
                            ? `£${school.finance.supplySpendPerPupil}`
                            : "Not published",
                        sub:
                          school.finance?.supplySpendPerPupil != null
                            ? school.finance.supplySpendPerPupil > 200
                              ? "Elevated cover churn"
                              : "Stable staffing"
                            : "FBIT state-only",
                        tone:
                          school.finance?.supplySpendPerPupil != null &&
                          school.finance.supplySpendPerPupil > 200
                            ? "warn"
                            : "good",
                      },
                      {
                        label: "Suspensions / Vacancies",
                        val:
                          school.attendance?.suspensionRate != null
                            ? `${school.attendance.suspensionRate}%`
                            : "Not published",
                        sub:
                          school.workforce != null
                            ? `${school.workforce.liveVacanciesCount} live Teaching Vacancies`
                            : "Check school website",
                        tone:
                          school.attendance?.suspensionRate != null &&
                          school.attendance.suspensionRate > 20
                            ? "warn"
                            : "",
                      },
                    ];

              return (
                <article key={school.urn} className="school-card">
                  <div className="school-card-top">
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div className="school-title-row">
                        {rank ? (
                          <span className="rank-num mono">#{rank}</span>
                        ) : (
                          <span className="pill pill-warning">Partial Profile · Unranked</span>
                        )}
                        <Link href={`/school/${school.slug}`} className="school-name">
                          {school.name}
                        </Link>
                        <span className="mono" style={{ fontSize: 12, color: "var(--ink-muted)" }}>
                          URN {school.urn}
                        </span>
                      </div>

                      <p className="school-subline">
                        {school.schoolType} · {school.admissionsPolicy} · {school.gender} (
                        {school.ageLow}–{school.ageHigh}) · {school.laName}, {school.region}
                        {school.distanceMiles !== null ? ` · ${school.distanceMiles} mi` : ""}
                      </p>

                      <div className="badge-row">
                        <InspectionBadge ofsted={school.ofsted} />
                        <ContextualDeltaBadge delta={school.scores.contextualDeltaA8} />
                        {school.trustUid && school.trustName && (
                          <Link
                            href={`/trust/${school.trustUid}`}
                            className="pill pill-navy"
                            title="View Multi-Academy Trust Report Card"
                          >
                            MAT: {school.trustName}
                          </Link>
                        )}
                        {school.sector === "independent" && (
                          <span className="pill pill-neutral">Independent</span>
                        )}
                        {school.predecessorUrn && (
                          <span className="pill pill-neutral">
                            URN Lineage ({school.predecessorUrn})
                          </span>
                        )}
                        {school.ks4?.igcseCaveat && (
                          <span className="pill pill-warning">IGCSE Caveat on KS4</span>
                        )}
                      </div>
                    </div>

                    <div className="score-column">
                      <div style={{ textAlign: "right" }}>
                        <div className="score-figure mono">
                          {calc.isRanked && calc.score !== null ? calc.score.toFixed(1) : "—"}
                        </div>
                        <div className="score-caption">
                          {calc.isRanked
                            ? `Score / 100 (${calc.coveragePct}% data)`
                            : `${calc.coveragePct}% active weights`}
                        </div>
                      </div>
                      <div className="card-actions">
                        <button
                          type="button"
                          className={`btn btn-sm ${saved ? "btn-soft" : ""}`}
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
                          {saved ? "★ Saved" : "☆ Save"}
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => setAuditUrn(isAuditOpen ? null : school.urn)}
                        >
                          {isAuditOpen ? "Hide Audit" : "Explain Score"}
                        </button>
                        <button
                          type="button"
                          className={`btn btn-sm ${compared ? "btn-primary" : ""}`}
                          disabled={!compared && compareList.length >= 4}
                          title={
                            !compared && compareList.length >= 4
                              ? "Compare tray is full (4/4) — remove a school from the bottom bar to add another"
                              : compared
                                ? "Remove from comparison"
                                : "Add to comparison"
                          }
                          style={
                            !compared && compareList.length >= 4
                              ? { opacity: 0.55, cursor: "not-allowed" }
                              : undefined
                          }
                          onClick={() => toggleCompare(school.urn, school.name)}
                        >
                          {compared
                            ? "✓ Comparing"
                            : compareList.length >= 4
                              ? "Full (4/4)"
                              : "+ Compare"}
                        </button>
                        <Link href={`/school/${school.slug}`} className="btn btn-soft btn-sm">
                          Profile →
                        </Link>
                      </div>
                    </div>
                  </div>

                  <div className="kpi-strip">
                    {kpis.map((k) => (
                      <div key={k.label} className="kpi-cell">
                        <div className="kpi-label">{k.label}</div>
                        <div className={`kpi-val mono ${k.tone}`}>{k.val}</div>
                        <div className="kpi-sub">{k.sub}</div>
                      </div>
                    ))}
                  </div>

                  {isAuditOpen && (
                    <div className="audit-drawer">
                      <div
                        style={{
                          display: "flex",
                          flexWrap: "wrap",
                          justifyContent: "space-between",
                          gap: 8,
                          fontSize: 12.5,
                        }}
                      >
                        <strong>
                          Score Transparency Breakdown ({calc.coveragePct}% active weight
                          covered)
                        </strong>
                        <span style={{ color: "var(--ink-secondary)" }}>
                          {calc.isRanked
                            ? `Weighted percentile average = ${calc.score?.toFixed(1)} / 100`
                            : "Below 60% minimum completeness gate — withheld from composite rank"}
                        </span>
                      </div>

                      <div className="audit-grid">
                        {calc.breakdown.map((b) => (
                          <div key={b.key} className="audit-pillar">
                            <div style={{ display: "flex", justifyContent: "space-between" }}>
                              <strong>{b.short}</strong>
                              <span className="mono">
                                {b.available && b.value !== null ? `${b.value}th pct` : "N/A"}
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
                            <span style={{ color: "var(--ink-muted)" }}>
                              Effective weight: {b.effectiveWeight}%
                            </span>
                          </div>
                        ))}
                      </div>

                      {school.scores.peerSummary && (
                        <p style={{ margin: 0, fontSize: 12.5, color: "var(--ink-secondary)" }}>
                          {school.scores.peerSummary}
                        </p>
                      )}
                    </div>
                  )}
                </article>
              );
              })}

              {/* Pagination Controls (scales smoothly to 5,000+ England schools) */}
              {rankedSchools.length > 0 && (
                <nav
                  className="panel"
                  aria-label="Pagination"
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 12,
                    padding: "12px 16px",
                    fontSize: 13,
                  }}
                >
                  <span style={{ color: "var(--ink-secondary)" }}>
                    Showing <strong>{pageStart + 1}</strong>–
                    <strong>{Math.min(pageStart + pageSize, rankedSchools.length)}</strong> of{" "}
                    <strong>{rankedSchools.length}</strong> schools
                    {isLargeDb ? ` (DB total: ${totalDbSchools.toLocaleString()})` : ""}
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
                      style={currentPage <= 1 ? { opacity: 0.5, cursor: "not-allowed" } : undefined}
                      onClick={() => {
                        setPage((p) => Math.max(1, p - 1));
                        window.scrollTo({ top: 0, behavior: "smooth" });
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
                        window.scrollTo({ top: 0, behavior: "smooth" });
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
    </div>
  );
}
