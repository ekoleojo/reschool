"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useState } from "react";
import { ENGLAND_BENCHMARKS, PILLAR_METADATA } from "@/lib/scoring";
import { analyzeSchoolCulture, SENTIMENT_BENCHMARKS } from "@/lib/sentiment";
import type { SchoolSummary } from "@/lib/types";
import { useAppContext } from "./CompareContext";

interface SchoolOption {
  urn: string;
  name: string;
  laName: string;
  sector: string;
}

interface CompareClientProps {
  initialSchools: SchoolSummary[];
  initialOptions: SchoolOption[];
  hadUrlParams: boolean;
}

interface CompareRow {
  group?: string;
  label: string;
  display: (s: SchoolSummary) => string;
  raw?: (s: SchoolSummary) => number | null;
  higherBetter?: boolean;
  englandAvg: string;
}

const ROWS: CompareRow[] = [
  {
    group: "Identity & Inspection",
    label: "Sector & Admissions",
    display: (s) => `${s.sector === "independent" ? "Independent" : "State"} · ${s.admissionsPolicy}`,
    englandAvg: "England State",
  },
  {
    label: "Inspection Status",
    display: (s) => {
      if (!s.ofsted) return "Pending";
      if (s.ofsted.inspectorate === "ISI") return `ISI (${s.ofsted.inspectionDate.slice(0, 7)})`;
      if (s.ofsted.frameworkVersion === "report_card_2025")
        return `Report Card (${s.ofsted.inspectionDate.slice(0, 7)})`;
      return `Legacy: ${s.ofsted.legacyOverallGrade} (${s.ofsted.inspectionDate.slice(0, 4)})`;
    },
    englandAvg: "—",
  },
  {
    label: "Age Range & Roll",
    display: (s) => `${s.ageLow}–${s.ageHigh} · ${s.roll?.toLocaleString() ?? "—"} pupils`,
    englandAvg: "11–18",
  },
  {
    group: "Academic Performance (2025/26)",
    label: "Attainment 8",
    display: (s) =>
      s.ks4?.attainment8 != null
        ? `${s.ks4.attainment8.toFixed(1)}${s.ks4.igcseCaveat ? " (IGCSE*)" : ""}`
        : "N/A",
    raw: (s) => (s.ks4?.igcseCaveat ? null : (s.ks4?.attainment8 ?? null)),
    higherBetter: true,
    englandAvg: ENGLAND_BENCHMARKS.attainment8.toFixed(1),
  },
  {
    label: "Contextual Delta vs Peers",
    display: (s) =>
      s.scores.contextualDeltaA8 != null
        ? `${s.scores.contextualDeltaA8 >= 0 ? "+" : ""}${s.scores.contextualDeltaA8.toFixed(1)}`
        : "N/A",
    raw: (s) => s.scores.contextualDeltaA8,
    higherBetter: true,
    englandAvg: "0.0",
  },
  {
    label: "Last Published Progress 8 (23/24)",
    display: (s) =>
      s.ks4?.progress8Latest != null
        ? `${s.ks4.progress8Latest >= 0 ? "+" : ""}${s.ks4.progress8Latest.toFixed(2)}`
        : "N/A",
    raw: (s) => s.ks4?.progress8Latest ?? null,
    higherBetter: true,
    englandAvg: "0.00",
  },
  {
    label: "Eng & Maths Grade 5+",
    display: (s) =>
      s.ks4?.engMaths5Plus != null
        ? `${s.ks4.engMaths5Plus}%${s.ks4.igcseCaveat ? " (IGCSE*)" : ""}`
        : "N/A",
    raw: (s) => (s.ks4?.igcseCaveat ? null : (s.ks4?.engMaths5Plus ?? null)),
    higherBetter: true,
    englandAvg: `${ENGLAND_BENCHMARKS.engMaths5Plus}%`,
  },
  {
    label: "A-Level Avg Grade (APS)",
    display: (s) =>
      s.ks5?.alevelAvgGrade ? `${s.ks5.alevelAvgGrade} (${s.ks5.alevelAps})` : "No 6th Form",
    raw: (s) => s.ks5?.alevelAps ?? null,
    higherBetter: true,
    englandAvg: `${ENGLAND_BENCHMARKS.alevelAvgGrade} (${ENGLAND_BENCHMARKS.alevelAps})`,
  },
  {
    label: "Russell Group Progression",
    display: (s) =>
      s.destinations?.russellGroupPct != null ? `${s.destinations.russellGroupPct}%` : "N/A",
    raw: (s) => s.destinations?.russellGroupPct ?? null,
    higherBetter: true,
    englandAvg: `${ENGLAND_BENCHMARKS.russellGroupPct}%`,
  },
  {
    group: "Chances of Getting In & Attendance",
    label: "1st-Pref Offer Rate",
    display: (s) =>
      s.admissions?.firstPrefOfferPct != null ? `${s.admissions.firstPrefOfferPct}%` : "Independent",
    raw: (s) => s.admissions?.firstPrefOfferPct ?? null,
    higherBetter: true,
    englandAvg: `${ENGLAND_BENCHMARKS.firstPrefOfferPct}%`,
  },
  {
    label: "Overall Attendance",
    display: (s) =>
      s.attendance?.overallAttendancePct != null
        ? `${s.attendance.overallAttendancePct}%`
        : "Not published",
    raw: (s) => s.attendance?.overallAttendancePct ?? null,
    higherBetter: true,
    englandAvg: `${ENGLAND_BENCHMARKS.overallAttendancePct}%`,
  },
  {
    label: "Suspension Rate (Lower = Better)",
    display: (s) =>
      s.attendance?.suspensionRate != null ? `${s.attendance.suspensionRate}%` : "Not published",
    raw: (s) => s.attendance?.suspensionRate ?? null,
    higherBetter: false,
    englandAvg: `${ENGLAND_BENCHMARKS.suspensionRate}%`,
  },
  {
    group: "School Culture & Official Sentiment (Ofsted Parent View)",
    label: "Official Sentiment Pulse",
    display: (s) => {
      const a = analyzeSchoolCulture(s);
      return a.hasParentSurvey
        ? `${a.verdict.shortLabel} (${a.confidence.shortLabel})`
        : a.verdict.shortLabel;
    },
    raw: (s) => analyzeSchoolCulture(s).verdict.compositePct,
    higherBetter: true,
    englandAvg: "70.9 avg",
  },
  {
    label: "Parents Would Recommend",
    display: (s) =>
      s.parentView?.recommendPct != null && s.parentView.responses >= 10
        ? `${s.parentView.recommendPct}% (${s.parentView.responses})`
        : s.sector === "independent"
          ? "ISI Independent"
          : "Not published",
    raw: (s) =>
      s.parentView && s.parentView.responses >= 10 ? (s.parentView.recommendPct ?? null) : null,
    higherBetter: true,
    englandAvg: `${SENTIMENT_BENCHMARKS.recommendPct}%`,
  },
  {
    label: "Child Happy & Feels Safe",
    display: (s) =>
      s.parentView?.happySafePct != null && s.parentView.responses >= 10
        ? `${s.parentView.happySafePct}%`
        : s.sector === "independent"
          ? "ISI Independent"
          : "Not published",
    raw: (s) =>
      s.parentView && s.parentView.responses >= 10 ? (s.parentView.happySafePct ?? null) : null,
    higherBetter: true,
    englandAvg: `${SENTIMENT_BENCHMARKS.happySafePct}%`,
  },
  {
    label: "Pupils Well Behaved",
    display: (s) =>
      s.parentView?.behaviourGoodPct != null && s.parentView.responses >= 10
        ? `${s.parentView.behaviourGoodPct}%`
        : s.sector === "independent"
          ? "ISI Independent"
          : "Not published",
    raw: (s) =>
      s.parentView && s.parentView.responses >= 10
        ? (s.parentView.behaviourGoodPct ?? null)
        : null,
    higherBetter: true,
    englandAvg: `${SENTIMENT_BENCHMARKS.behaviourGoodPct}%`,
  },
  {
    label: "Learning Support & Expectations",
    display: (s) =>
      s.parentView?.learningSupportPct != null && s.parentView.responses >= 10
        ? `${s.parentView.learningSupportPct}%`
        : s.sector === "independent"
          ? "ISI Independent"
          : "Not published",
    raw: (s) =>
      s.parentView && s.parentView.responses >= 10
        ? (s.parentView.learningSupportPct ?? null)
        : null,
    higherBetter: true,
    englandAvg: `${SENTIMENT_BENCHMARKS.learningSupportPct}%`,
  },
  {
    label: "Communication & Updates",
    display: (s) =>
      s.parentView?.communicationPct != null && s.parentView.responses >= 10
        ? `${s.parentView.communicationPct}%`
        : s.sector === "independent"
          ? "ISI Independent"
          : "Not published",
    raw: (s) =>
      s.parentView && s.parentView.responses >= 10
        ? (s.parentView.communicationPct ?? null)
        : null,
    higherBetter: true,
    englandAvg: `${SENTIMENT_BENCHMARKS.communicationPct}%`,
  },
  {
    label: "Concerns Dealt With Properly",
    display: (s) =>
      s.parentView?.concernsHandledPct != null && s.parentView.responses >= 10
        ? `${s.parentView.concernsHandledPct}%`
        : s.sector === "independent"
          ? "ISI Independent"
          : "Not published",
    raw: (s) =>
      s.parentView && s.parentView.responses >= 10
        ? (s.parentView.concernsHandledPct ?? null)
        : null,
    higherBetter: true,
    englandAvg: `${SENTIMENT_BENCHMARKS.concernsHandledPct}%`,
  },
  {
    label: "Bullying Handled Well",
    display: (s) =>
      s.parentView?.bullyingHandledPct != null && s.parentView.responses >= 10
        ? `${s.parentView.bullyingHandledPct}%`
        : s.sector === "independent"
          ? "ISI Independent"
          : "Not published",
    raw: (s) =>
      s.parentView && s.parentView.responses >= 10
        ? (s.parentView.bullyingHandledPct ?? null)
        : null,
    higherBetter: true,
    englandAvg: `${SENTIMENT_BENCHMARKS.bullyingHandledPct}%`,
  },
  {
    label: "SEND Support Satisfaction",
    display: (s) =>
      s.parentView?.sendSupportPct != null && s.parentView.responses >= 10
        ? `${s.parentView.sendSupportPct}%`
        : s.sector === "independent"
          ? "ISI Independent"
          : "Not published",
    raw: (s) =>
      s.parentView && s.parentView.responses >= 10 ? (s.parentView.sendSupportPct ?? null) : null,
    higherBetter: true,
    englandAvg: `${SENTIMENT_BENCHMARKS.sendSupportPct}%`,
  },
  {
    label: "Key Official Strength",
    display: (s) => analyzeSchoolCulture(s).strengths[0] ?? "In line with England averages",
    englandAvg: "—",
  },
  {
    label: "Key Official Watch Area",
    display: (s) => analyzeSchoolCulture(s).watchAreas[0] ?? "None flagged",
    englandAvg: "—",
  },
  {
    group: "Staffing, Workload & Stability",
    label: "Pupil : Teacher Ratio",
    display: (s) =>
      s.workforce?.pupilTeacherRatio != null
        ? `${s.workforce.pupilTeacherRatio} : 1`
        : "Not published",
    raw: (s) => s.workforce?.pupilTeacherRatio ?? null,
    higherBetter: false,
    englandAvg: `${ENGLAND_BENCHMARKS.pupilTeacherRatio} : 1`,
  },
  {
    label: "Mean Teacher Salary",
    display: (s) =>
      s.workforce?.meanTeacherSalary != null
        ? `£${s.workforce.meanTeacherSalary.toLocaleString()}`
        : "Not published",
    raw: (s) => s.workforce?.meanTeacherSalary ?? null,
    higherBetter: true,
    englandAvg: `£${ENGLAND_BENCHMARKS.meanTeacherSalary.toLocaleString()}`,
  },
  {
    label: "Supply Spend / Pupil (Lower = Better)",
    display: (s) =>
      s.finance?.supplySpendPerPupil != null
        ? `£${s.finance.supplySpendPerPupil}`
        : "Not published",
    raw: (s) => s.finance?.supplySpendPerPupil ?? null,
    higherBetter: false,
    englandAvg: `£${ENGLAND_BENCHMARKS.supplySpendPerPupil}`,
  },
  {
    label: "Revenue Reserve (FBIT)",
    display: (s) =>
      s.finance?.revenueReserveGbp != null
        ? `${s.finance.revenueReserveGbp >= 0 ? "+" : "-"}£${Math.abs(Math.round(s.finance.revenueReserveGbp / 1000))}k`
        : "Not published",
    raw: (s) => s.finance?.revenueReserveGbp ?? null,
    higherBetter: true,
    englandAvg: "Surplus",
  },
];

export function CompareClient({
  initialSchools,
  initialOptions,
  hadUrlParams,
}: CompareClientProps) {
  const router = useRouter();
  const { compareList, addCompare, removeCompare, clearCompare } = useAppContext();
  const schools = initialSchools;
  const [searchTerm, setSearchTerm] = useState("");
  const [fetchedOptions, setFetchedOptions] = useState<{
    q: string;
    options: SchoolOption[];
  } | null>(null);
  const [addUrn, setAddUrn] = useState("");
  const [copied, setCopied] = useState(false);

  // If user navigated to /compare without ?urns=..., redirect to saved compare tray URNs
  useEffect(() => {
    if (!hadUrlParams && compareList.length > 0) {
      router.replace(`/compare?urns=${compareList.map((c) => c.urn).join(",")}`);
    }
  }, [hadUrlParams, compareList, router]);

  // Live FTS5 autocomplete lookup for 5,000-school databases
  useEffect(() => {
    const q = searchTerm.trim();
    if (!q) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/schools?mode=autocomplete&q=${encodeURIComponent(q)}&limit=25`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = await res.json();
          setFetchedOptions({ q, options: data.options ?? [] });
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          console.error("Autocomplete error:", err);
        }
      }
    }, 150);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchTerm]);

  const activeOptions =
    searchTerm.trim() && fetchedOptions?.q === searchTerm.trim()
      ? fetchedOptions.options
      : initialOptions;

  const availableOptions = activeOptions.filter(
    (opt) => !schools.some((s) => s.urn === opt.urn)
  );

  const handleRemove = (urn: string) => {
    removeCompare(urn);
    const remaining = schools.filter((s) => s.urn !== urn).map((s) => s.urn);
    if (remaining.length === 0) {
      clearCompare();
      router.push("/compare?urns=empty");
    } else {
      router.push(`/compare?urns=${remaining.join(",")}`);
    }
  };

  const handleAdd = (urnToAdd?: string) => {
    const targetUrn = urnToAdd ?? addUrn;
    if (!targetUrn || schools.some((s) => s.urn === targetUrn) || schools.length >= 4) return;
    const option = availableOptions.find((o) => o.urn === targetUrn);
    if (option) addCompare(option.urn, option.name);
    const nextUrns = [...schools.map((s) => s.urn), targetUrn];
    setAddUrn("");
    setSearchTerm("");
    router.push(`/compare?urns=${nextUrns.join(",")}`);
  };

  const copyShareUrl = async () => {
    if (typeof window === "undefined") return;
    const url = window.location.href;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const el = document.createElement("textarea");
        el.value = url;
        el.style.position = "fixed";
        el.style.opacity = "0";
        document.body.appendChild(el);
        el.select();
        document.execCommand("copy");
        document.body.removeChild(el);
      }
    } catch {
      // Clipboard may be blocked in restricted iframes; still display URL hint
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const barColors = ["#153b5e", "#157355", "#b36b15", "#6e5494"];

  return (
    <div className="stack-lg">
      <section className="hero-section">
        <div>
          <h1 className="hero-title">Side-by-Side School Comparison</h1>
          <p className="hero-lead">
            Compare up to 4 England secondary schools across GCSE, A-Level, Admissions, Attendance,
            Parent View, Workforce, and Finance alongside England state averages.
          </p>
        </div>

        <div className="card-actions no-print">
          <button type="button" className="btn btn-sm" onClick={copyShareUrl}>
            {copied ? "✓ Link Copied" : "Copy Share Link"}
          </button>
          <button type="button" className="btn btn-sm" onClick={() => window.print()}>
            Print / PDF
          </button>
        </div>
      </section>

      {/* Searchable Add School Bar (FTS5 autocomplete across up to 5,000+ schools) */}
      {schools.length < 4 && (
        <section
          className="panel no-print"
          style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}
        >
          <input
            type="text"
            className="input"
            style={{ maxWidth: 260 }}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filter by school name or URN..."
            aria-label="Filter schools to add"
          />
          <select
            className="select"
            style={{ maxWidth: 400 }}
            value={addUrn}
            onChange={(e) => setAddUrn(e.target.value)}
            aria-label="Choose a school to add to comparison"
          >
            <option value="">
              Select school to add ({schools.length}/4 · {availableOptions.length} shown)…
            </option>
            {availableOptions.map((opt) => (
              <option key={opt.urn} value={opt.urn}>
                {opt.name} — {opt.laName} ({opt.sector === "independent" ? "Indep." : "State"}, URN{" "}
                {opt.urn})
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!addUrn}
            onClick={() => handleAdd()}
          >
            + Add School
          </button>
        </section>
      )}

      {schools.length === 0 ? (
        <section className="panel" style={{ textAlign: "center", padding: "40px 20px" }}>
          <h2 style={{ margin: "0 0 8px", fontSize: 18 }}>No schools selected yet</h2>
          <p style={{ margin: "0 0 16px", color: "var(--ink-secondary)", fontSize: 13.5 }}>
            Pick schools above or click &quot;+ Compare&quot; on any school card in the Explorer.
          </p>
          <Link href="/" className="btn btn-primary">
            Explore England Secondary Schools
          </Link>
        </section>
      ) : (
        <>
          {/* 6-Pillar Percentile Visual Comparison */}
          <section className="panel">
            <h2 className="section-heading">
              <span>6-Pillar Percentile Comparison (0–100)</span>
              <span style={{ fontSize: 12, color: "var(--ink-muted)", fontWeight: 500 }}>
                N/A indicates state-only or uncollected dataset
              </span>
            </h2>
            <div className="slider-grid">
              {PILLAR_METADATA.map((pillar) => (
                <div key={pillar.key} className="slider-item">
                  <div style={{ fontWeight: 700, fontSize: 12.5, marginBottom: 8 }}>
                    {pillar.short}
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {schools.map((s, idx) => {
                      const val = s.scores[pillar.key];
                      return (
                        <div
                          key={s.urn}
                          style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12 }}
                        >
                          <span
                            style={{
                              width: 96,
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                            title={s.name}
                          >
                            {s.name.split(" ").slice(0, 2).join(" ")}
                          </span>
                          <div className="bar-track" style={{ flex: 1, margin: 0 }}>
                            <div
                              className="bar-fill"
                              style={{
                                width: `${val ?? 0}%`,
                                backgroundColor: barColors[idx % barColors.length],
                              }}
                            />
                          </div>
                          <span className="mono" style={{ width: 34, textAlign: "right" }}>
                            {val != null ? val.toFixed(0) : "N/A"}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Full Comparison Matrix Table */}
          <div className="table-wrap">
            <table className="compare-table">
              <thead>
                <tr>
                  <th style={{ width: 220 }}>Metric</th>
                  {schools.map((s) => (
                    <th key={s.urn}>
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                        <div>
                          <Link
                            href={`/school/${s.slug}`}
                            style={{ color: "var(--brand-navy)", textDecoration: "underline" }}
                          >
                            {s.name}
                          </Link>
                          <div
                            className="mono"
                            style={{ fontSize: 11.5, color: "var(--ink-muted)", fontWeight: 400 }}
                          >
                            URN {s.urn} · {s.laName}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="no-print"
                          aria-label={`Remove ${s.name}`}
                          onClick={() => handleRemove(s.urn)}
                          style={{
                            border: "none",
                            background: "transparent",
                            cursor: "pointer",
                            color: "var(--ink-muted)",
                            fontSize: 16,
                            lineHeight: 1,
                          }}
                        >
                          ×
                        </button>
                      </div>
                    </th>
                  ))}
                  <th style={{ color: "var(--ink-muted)" }}>England State Avg</th>
                </tr>
              </thead>
              <tbody>
                {ROWS.map((row) => {
                  let bestVal: number | null = null;
                  if (row.raw) {
                    const nums = schools
                      .map(row.raw)
                      .filter((v): v is number => v !== null && v !== undefined);
                    if (nums.length > 1) {
                      bestVal = row.higherBetter ? Math.max(...nums) : Math.min(...nums);
                    }
                  }
                  return (
                    <Fragment key={row.label}>
                      {row.group && (
                        <tr className="compare-group-row">
                          <td colSpan={schools.length + 2}>{row.group}</td>
                        </tr>
                      )}
                      <tr>
                        <td style={{ fontWeight: 600, color: "var(--ink-secondary)" }}>
                          {row.label}
                        </td>
                        {schools.map((s) => {
                          const raw = row.raw ? row.raw(s) : null;
                          const isBest = bestVal !== null && raw === bestVal;
                          return (
                            <td key={s.urn} className={`mono ${isBest ? "compare-best" : ""}`}>
                              {row.display(s)}
                            </td>
                          );
                        })}
                        <td className="mono" style={{ color: "var(--ink-muted)" }}>
                          {row.englandAvg}
                        </td>
                      </tr>
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
