"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  TOP10_CATEGORIES,
  TOP10_CATEGORY_MAP,
  type Top10CategoryId,
  type Top10Response,
} from "@/lib/top10-meta";
import { useAppContext } from "./CompareContext";
import { ContextualDeltaBadge, InspectionBadge } from "./SchoolBadges";

interface Top10ClientProps {
  initialData: Top10Response;
  regions: string[];
}

export function Top10Client({ initialData, regions }: Top10ClientProps) {
  const {
    compareList,
    toggleCompare,
    isCompared,
    toggleShortlist,
    isShortlisted,
  } = useAppContext();

  const [category, setCategory] = useState<Top10CategoryId>(initialData.category);
  const [gender, setGender] = useState<"all" | "Girls" | "Boys" | "Mixed">("all");
  const [admissions, setAdmissions] = useState<"all" | "grammar" | "non-selective">("all");
  const [sector, setSector] = useState<"all" | "state" | "independent">("all");
  const [region, setRegion] = useState("all");
  const [postcode, setPostcode] = useState("");
  const [radius, setRadius] = useState("15");
  const [sendFocus, setSendFocus] = useState(false);
  const [sixthFormOnly, setSixthFormOnly] = useState(false);
  const [reportCardOnly, setReportCardOnly] = useState(false);
  const [submitTick, setSubmitTick] = useState(0);

  const [data, setData] = useState<Top10Response>(initialData);
  const [loading, setLoading] = useState(false);

  const isDefaultState =
    category === initialData.category &&
    gender === "all" &&
    admissions === "all" &&
    sector === "all" &&
    region === "all" &&
    postcode.trim() === "" &&
    !sendFocus &&
    !sixthFormOnly &&
    !reportCardOnly &&
    submitTick === 0;

  useEffect(() => {
    if (isDefaultState) {
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const sp = new URLSearchParams();
        sp.set("category", category);
        if (gender !== "all") sp.set("gender", gender);
        if (admissions !== "all") sp.set("admissions", admissions);
        if (sector !== "all") sp.set("sector", sector);
        if (region !== "all") sp.set("region", region);
        if (postcode.trim()) {
          sp.set("postcode", postcode.trim());
          sp.set("radius", radius);
        }
        if (sendFocus) sp.set("sendFocus", "true");
        if (sixthFormOnly) sp.set("sixthFormOnly", "true");
        if (reportCardOnly) sp.set("reportCardOnly", "true");

        const res = await fetch(`/api/top10?${sp.toString()}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const json = (await res.json()) as Top10Response;
          setData(json);
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          console.error("Top 10 fetch failed:", err);
        }
      } finally {
        setLoading(false);
      }
    }, submitTick > 0 ? 0 : 120);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [
    isDefaultState,
    category,
    gender,
    admissions,
    sector,
    region,
    postcode,
    radius,
    sendFocus,
    sixthFormOnly,
    reportCardOnly,
    submitTick,
  ]);

  const activeData = isDefaultState ? initialData : data;
  const meta = TOP10_CATEGORY_MAP[category];
  const entries = activeData.entries;

  // Bar scaling
  const maxVal = (() => {
    if (meta.maxScale) return meta.maxScale;
    const vals = entries.map((e) => Math.abs(e.metricValue));
    const bench = meta.benchmarkValue != null ? Math.abs(meta.benchmarkValue) : 0;
    return Math.max(...vals, bench, 1) * 1.08;
  })();

  const top4Urns = entries
    .slice(0, 4)
    .map((e) => e.school.urn)
    .join(",");

  const hasActiveFilters =
    gender !== "all" ||
    admissions !== "all" ||
    sector !== "all" ||
    region !== "all" ||
    postcode.trim() !== "" ||
    sendFocus ||
    sixthFormOnly ||
    reportCardOnly;

  const resetFilters = () => {
    setGender("all");
    setAdmissions("all");
    setSector("all");
    setRegion("all");
    setPostcode("");
    setRadius("15");
    setSendFocus(false);
    setSixthFormOnly(false);
    setReportCardOnly(false);
  };

  return (
    <div className="stack-lg">
      {/* HERO */}
      <section className="hero-section">
        <div>
          <h1 className="hero-title">England Secondary School Top 10 Leaderboards</h1>
          <p className="hero-lead">
            Explore 12 verified UK Government Top 10 lists—from GCSE Attainment 8, A-Levels, and
            Ofsted Report Cards to Attendance, Lowest Exclusions, Admissions Demand, Inclusion, and
            Teacher Pay—filterable by gender, grammar, SEND focus, region, or local postcode.
          </p>
        </div>
        {top4Urns && (
          <Link href={`/compare?urns=${top4Urns}`} className="btn btn-primary btn-sm">
            Compare This Top 4 →
          </Link>
        )}
      </section>

      {/* 12 COLORFUL CATEGORY TABS */}
      <section className="panel stack-md" aria-label="Choose a Top 10 leaderboard">
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 8,
          }}
        >
          <strong style={{ fontSize: 13.5, color: "var(--ink-primary)" }}>
            Choose a Top 10 Leaderboard (12 Official Measures)
          </strong>
          <span className="mono" style={{ fontSize: 12, color: "var(--ink-muted)" }}>
            {activeData.totalEligible.toLocaleString()} eligible schools in current slice
          </span>
        </div>

        <div className="top10-cat-grid" role="tablist" aria-label="Top 10 categories">
          {TOP10_CATEGORIES.map((cat) => {
            const isActive = cat.id === category;
            return (
              <button
                key={cat.id}
                id={`top10-cat-${cat.id}`}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setCategory(cat.id)}
                className={`top10-cat-pill ${isActive ? "active" : ""}`}
                style={
                  isActive
                    ? {
                        background: cat.accentColor,
                        borderColor: cat.accentColor,
                        color: "#ffffff",
                      }
                    : {
                        background: cat.softBg,
                        borderColor: "transparent",
                        color: "#141b24",
                      }
                }
              >
                <span
                  className="top10-cat-dot"
                  style={{
                    backgroundColor: isActive ? "#ffffff" : cat.accentColor,
                  }}
                />
                <span>{cat.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* MULTI-CONDITION FILTER BAR */}
      <section className="panel stack-md" aria-label="Filter Top 10 schools">
        <div className="filter-grid">
          <select
            id="top10-gender"
            className="select"
            value={gender}
            onChange={(e) => setGender(e.target.value as typeof gender)}
            aria-label="Filter by gender"
          >
            <option value="all">All Genders (Mixed, Girls, Boys)</option>
            <option value="Girls">Girls Only</option>
            <option value="Boys">Boys Only</option>
            <option value="Mixed">Mixed Schools Only</option>
          </select>

          <select
            id="top10-admissions"
            className="select"
            value={admissions}
            onChange={(e) => setAdmissions(e.target.value as typeof admissions)}
            aria-label="Filter by admissions policy"
          >
            <option value="all">All Admissions (Grammar &amp; Non-Selective)</option>
            <option value="grammar">Grammar Schools Only (State Selective)</option>
            <option value="non-selective">Non-Selective Comprehensive Only</option>
          </select>

          <select
            id="top10-region"
            className="select"
            value={region}
            onChange={(e) => setRegion(e.target.value)}
            aria-label="Filter by region"
          >
            <option value="all">All England Regions</option>
            {regions.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <div style={{ display: "flex", gap: 6 }}>
            <input
              id="top10-postcode"
              type="text"
              className="input"
              style={{ flex: 1, minWidth: 110 }}
              placeholder="Postcode (e.g. M1, SW1A)"
              value={postcode}
              onChange={(e) => setPostcode(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") setSubmitTick((t) => t + 1);
              }}
            />
            <select
              id="top10-radius"
              className="select"
              style={{ width: 92 }}
              value={radius}
              onChange={(e) => setRadius(e.target.value)}
              aria-label="Postcode radius"
            >
              <option value="5">5 mi</option>
              <option value="15">15 mi</option>
              <option value="30">30 mi</option>
              <option value="60">60 mi</option>
            </select>
          </div>
        </div>

        <div className="filter-row-bottom">
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12 }}>
            <div className="segmented" role="group" aria-label="Sector filter">
              {(["all", "state", "independent"] as const).map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setSector(sec)}
                  className={`seg-btn ${sector === sec ? "active" : ""}`}
                >
                  {sec === "all" ? "All Sectors" : sec === "state" ? "State" : "Independent"}
                </button>
              ))}
            </div>

            <div className="checkbox-group">
              <label className="checkbox-label">
                <input
                  id="top10-send"
                  type="checkbox"
                  checked={sendFocus}
                  onChange={(e) => setSendFocus(e.target.checked)}
                />
                Strong SEND Focus (≥15% SEN/EHCP or ≥75% Parent View SEND)
              </label>
              <label className="checkbox-label">
                <input
                  id="top10-sixthform"
                  type="checkbox"
                  checked={sixthFormOnly}
                  onChange={(e) => setSixthFormOnly(e.target.checked)}
                />
                Has Sixth Form
              </label>
              <label className="checkbox-label">
                <input
                  id="top10-reportcard"
                  type="checkbox"
                  checked={reportCardOnly}
                  onChange={(e) => setReportCardOnly(e.target.checked)}
                />
                2025+ Ofsted Report Card
              </label>
            </div>
          </div>

          {hasActiveFilters && (
            <button type="button" className="btn btn-sm" onClick={resetFilters}>
              Reset Filters
            </button>
          )}
        </div>
      </section>

      {/* ACTIVE CATEGORY BANNER + HORIZONTAL BAR CHART */}
      <section
        className="panel stack-md"
        style={{ borderTop: `4px solid ${meta.accentColor}` }}
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: 12,
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <h2 className="serif" style={{ margin: 0, fontSize: 22 }}>
                {meta.label}
              </h2>
              {activeData.resolvedPostcode && (
                <span className="pill pill-navy">
                  Within {radius} miles of {activeData.resolvedPostcode.postcode}
                </span>
              )}
              {gender !== "all" && <span className="pill pill-neutral">{gender} Only</span>}
              {admissions === "grammar" && <span className="pill pill-navy">Grammar</span>}
              {admissions === "non-selective" && (
                <span className="pill pill-success">Non-Selective</span>
              )}
              {sendFocus && <span className="pill pill-warning">SEND Focus</span>}
            </div>
            <p style={{ margin: "6px 0 0", fontSize: 13.5, color: "var(--ink-secondary)" }}>
              {meta.description}
            </p>
          </div>
          {meta.benchmarkLabel && (
            <span
              className="pill mono"
              style={{ background: meta.softBg, color: meta.accentColor, fontWeight: 700 }}
            >
              {meta.benchmarkLabel}
            </span>
          )}
        </div>

        {loading ? (
          <div style={{ padding: "28px 0", textAlign: "center", color: "var(--ink-muted)" }}>
            Updating Top 10 leaderboard…
          </div>
        ) : entries.length === 0 ? (
          <div style={{ padding: "28px 16px", textAlign: "center", color: "var(--ink-muted)" }}>
            <p style={{ margin: "0 0 10px", fontWeight: 600, color: "var(--ink-primary)" }}>
              No schools match this combination of filters for {meta.shortLabel}.
            </p>
            <button type="button" className="btn btn-primary btn-sm" onClick={resetFilters}>
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="top10-chart-wrap" aria-label={`${meta.label} bar chart`}>
            {entries.map((entry) => {
              const pct = meta.higherIsBetter
                ? Math.max(6, Math.min(100, (Math.max(0, entry.metricValue) / maxVal) * 100))
                : Math.max(
                    12,
                    Math.min(100, ((maxVal - Math.min(entry.metricValue, maxVal)) / maxVal) * 100)
                  );
              const medalClass =
                entry.rank === 1
                  ? "medal-gold"
                  : entry.rank === 2
                    ? "medal-silver"
                    : entry.rank === 3
                      ? "medal-bronze"
                      : "medal-default";

              return (
                <div key={entry.school.urn} className="top10-bar-row">
                  <span className={`medal-badge ${medalClass}`}>{entry.rank}</span>
                  <div className="top10-bar-main">
                    <div className="top10-bar-head">
                      <Link href={`/school/${entry.school.slug}`} className="top10-bar-name">
                        {entry.school.name}
                      </Link>
                      <span className="top10-bar-la">
                        {entry.school.laName}
                        {entry.school.distanceMiles != null
                          ? ` · ${entry.school.distanceMiles} mi`
                          : ""}
                      </span>
                    </div>
                    <div className="top10-track">
                      <div
                        className="top10-fill"
                        style={{
                          width: `${pct}%`,
                          background: `linear-gradient(90deg, ${meta.accentColor}cc, ${meta.accentColor})`,
                        }}
                      />
                    </div>
                  </div>
                  <div className="top10-bar-val mono" style={{ color: meta.accentColor }}>
                    {entry.metricFormatted}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* DETAILED RANKED CARDS */}
      {!loading && entries.length > 0 && (
        <section className="stack-md" aria-label="Detailed Top 10 cards">
          {entries.map((entry) => {
            const s = entry.school;
            const compared = isCompared(s.urn);
            const saved = isShortlisted(s.urn);
            const compareFull = !compared && compareList.length >= 4;

            return (
              <article
                key={s.urn}
                className="school-card"
                style={{ borderLeft: `4px solid ${meta.accentColor}` }}
              >
                <div className="school-card-top">
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="school-title-row">
                      <span
                        className={`medal-badge ${
                          entry.rank === 1
                            ? "medal-gold"
                            : entry.rank === 2
                              ? "medal-silver"
                              : entry.rank === 3
                                ? "medal-bronze"
                                : "medal-default"
                        }`}
                      >
                        #{entry.rank}
                      </span>
                      <Link href={`/school/${s.slug}`} className="school-name">
                        {s.name}
                      </Link>
                      <span className="pill pill-neutral mono">URN {s.urn}</span>
                      <span
                        className={`pill ${
                          s.sector === "independent" ? "pill-warning" : "pill-navy"
                        }`}
                      >
                        {s.sector === "independent" ? "Independent" : s.admissionsPolicy}
                      </span>
                      <span className="pill pill-neutral">{s.gender}</span>
                    </div>

                    <p className="school-subline">
                      {s.schoolType} · Ages {s.ageLow}–{s.ageHigh}
                      {s.roll ? ` · ${s.roll.toLocaleString()} pupils` : ""} · {s.laName} (
                      {s.region}) · {s.postcode}
                      {s.distanceMiles != null ? ` · ${s.distanceMiles} miles away` : ""}
                    </p>

                    <div className="badge-row">
                      <InspectionBadge ofsted={s.ofsted} />
                      <ContextualDeltaBadge delta={s.scores.contextualDeltaA8} />
                      {s.demographics?.senSupportPct != null && (
                        <span className="pill pill-neutral">
                          SEN/EHCP:{" "}
                          {(
                            (s.demographics.senSupportPct ?? 0) +
                            (s.demographics.ehcpPct ?? 0)
                          ).toFixed(1)}
                          %
                        </span>
                      )}
                      {s.trustUid && s.trustName && (
                        <Link
                          href={`/trust/${encodeURIComponent(s.trustUid)}`}
                          className="pill pill-navy"
                        >
                          MAT: {s.trustName}
                        </Link>
                      )}
                    </div>
                  </div>

                  <div className="score-column">
                    <div
                      className="top10-metric-chip"
                      style={{ background: meta.softBg, color: meta.accentColor }}
                    >
                      <div className="mono" style={{ fontSize: 22, fontWeight: 800, lineHeight: 1.1 }}>
                        {entry.metricFormatted}
                      </div>
                      <div style={{ fontSize: 11, fontWeight: 600, opacity: 0.9 }}>
                        {entry.secondaryMetric}
                      </div>
                    </div>

                    <div className="card-actions">
                      <button
                        type="button"
                        className={`btn btn-sm ${saved ? "btn-soft" : ""}`}
                        onClick={() =>
                          toggleShortlist({
                            urn: s.urn,
                            slug: s.slug,
                            name: s.name,
                            laName: s.laName,
                            sector: s.sector,
                          })
                        }
                      >
                        {saved ? "★ Saved" : "☆ Save"}
                      </button>
                      <button
                        type="button"
                        className={`btn btn-sm ${compared ? "btn-primary" : ""}`}
                        disabled={compareFull}
                        style={compareFull ? { opacity: 0.55, cursor: "not-allowed" } : undefined}
                        onClick={() => toggleCompare(s.urn, s.name)}
                      >
                        {compared ? "✓ Compared" : compareFull ? "Full (4/4)" : "+ Compare"}
                      </button>
                      <Link href={`/school/${s.slug}`} className="btn btn-soft btn-sm">
                        Full Profile →
                      </Link>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
