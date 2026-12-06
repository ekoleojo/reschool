"use client";

import Link from "next/link";
import {
  computeCompositeScore,
  ENGLAND_BENCHMARKS,
  RANKING_PRESETS,
} from "@/lib/scoring";
import type { SchoolProfile } from "@/lib/types";
import { useAppContext } from "./CompareContext";
import { OfficialUpdatesFeed } from "./OfficialUpdatesFeed";
import { ContextualDeltaBadge, InspectionBadge } from "./SchoolBadges";
import { SchoolCultureSentimentCard } from "./SchoolCultureSentimentCard";
import { SchoolFaqSection } from "./SchoolFaqSection";
import {
  IntakeCompositionBubbles,
  PillarScoreBubbles,
  SchoolBenchmarkBars,
} from "./SchoolVisuals";

export function ProfileClient({ school }: { school: SchoolProfile }) {
  const { persona, compareList, toggleCompare, isCompared, toggleShortlist, isShortlisted } =
    useAppContext();
  const isIndep = school.sector === "independent";
  const compared = isCompared(school.urn);
  const saved = isShortlisted(school.urn);
  const compareFull = !compared && compareList.length >= 4;
  const hasRealWebsite =
    Boolean(school.websiteUrl) && !school.websiteUrl!.includes(".example.");

  const activeWeights =
    persona === "teacher"
      ? RANKING_PRESETS.teacher_health.weights
      : persona === "student"
        ? RANKING_PRESETS.academic_6th.weights
        : RANKING_PRESETS.parent_balanced.weights;
  const calc = computeCompositeScore(school, activeWeights);

  const academicSection = <AcademicCard school={school} />;
  const inspectionSection = <InspectionCard school={school} />;
  const admissionsSection = <AdmissionsCard school={school} />;
  const behaviourSection = <BehaviourCard school={school} />;
  const workforceSection = <WorkforceFinanceCard school={school} />;
  const peersSection = <PeersInclusionCard school={school} />;

  const orderedSections =
    persona === "teacher"
      ? [
          { key: "wf", node: workforceSection },
          { key: "beh", node: behaviourSection },
          { key: "insp", node: inspectionSection },
          { key: "acad", node: academicSection },
          { key: "peers", node: peersSection },
          { key: "adm", node: admissionsSection },
        ]
      : persona === "student"
        ? [
            { key: "acad", node: academicSection },
            { key: "insp", node: inspectionSection },
            { key: "adm", node: admissionsSection },
            { key: "beh", node: behaviourSection },
            { key: "peers", node: peersSection },
            { key: "wf", node: workforceSection },
          ]
        : [
            { key: "acad", node: academicSection },
            { key: "adm", node: admissionsSection },
            { key: "insp", node: inspectionSection },
            { key: "beh", node: behaviourSection },
            { key: "peers", node: peersSection },
            { key: "wf", node: workforceSection },
          ];

  return (
    <div className="stack-lg">
      {/* Breadcrumb */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13 }}>
        <Link href="/" style={{ color: "var(--brand-navy)", fontWeight: 600 }}>
          ← Back to Explore
        </Link>
        <button
          type="button"
          className="btn btn-sm no-print"
          onClick={() => window.print()}
        >
          Print / Save PDF Brief
        </button>
      </div>

      {/* HERO PROFILE HEADER */}
      <section className="panel stack-md">
        <div className="school-card-top">
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="school-title-row">
              <h1
                className="serif"
                style={{ margin: 0, fontSize: "clamp(22px, 3vw, 30px)", lineHeight: 1.2 }}
              >
                {school.name}
              </h1>
              <span className="pill pill-neutral mono">URN {school.urn}</span>
              {school.laestab && (
                <span className="pill pill-neutral mono">LAESTAB {school.laestab}</span>
              )}
              <span className={`pill ${isIndep ? "pill-warning" : "pill-navy"}`}>
                {isIndep ? "Independent · Partial Profile" : "State-Funded"}
              </span>
            </div>

            <p className="school-subline" style={{ marginTop: 8 }}>
              {school.schoolType} · {school.admissionsPolicy} · {school.gender} · Ages{" "}
              {school.ageLow}–{school.ageHigh}
              {school.roll ? ` · ${school.roll.toLocaleString()} pupils` : ""}
              {school.capacity ? ` (Capacity ${school.capacity.toLocaleString()})` : ""} ·{" "}
              {school.postcode} ({school.laName}, {school.region})
            </p>

            <p style={{ margin: "0 0 10px", fontSize: 13.5, color: "var(--ink-secondary)" }}>
              Headteacher: <strong>{school.headteacher ?? "Not published"}</strong> · Governance:{" "}
              {school.trustUid && school.trustName ? (
                <Link
                  href={`/trust/${school.trustUid}`}
                  style={{ color: "var(--brand-navy)", fontWeight: 700, textDecoration: "underline" }}
                >
                  {school.trustName} (View MAT Report Card →)
                </Link>
              ) : (
                <strong>{school.trustName ?? school.laName}</strong>
              )}
            </p>

            <div className="badge-row">
              <InspectionBadge ofsted={school.ofsted} />
              <ContextualDeltaBadge delta={school.scores.contextualDeltaA8} />
              {school.predecessorUrn && (
                <span className="pill pill-navy">
                  URN Lineage Linked: Predecessor {school.predecessorUrn}
                  {school.predecessorDate ? ` (${school.predecessorDate})` : ""}
                </span>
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
                  ? `${persona === "teacher" ? "Teacher" : persona === "student" ? "Student" : "Parent"} Preset (${calc.coveragePct}% data)`
                  : `Partial Profile (${calc.coveragePct}%)`}
              </div>
            </div>

            <div className="card-actions no-print">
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
                <svg
                  width="14"
                  height="14"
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
                <span>{saved ? "Saved in Mylist" : "Save to Mylist"}</span>
              </button>
              <button
                type="button"
                className={`btn btn-sm ${compared ? "btn-primary" : ""}`}
                disabled={compareFull}
                style={compareFull ? { opacity: 0.55, cursor: "not-allowed" } : undefined}
                onClick={() => toggleCompare(school.urn, school.name)}
              >
                {compared ? "✓ In Compare Tray" : compareFull ? "Compare Full (4/4)" : "+ Add to Compare"}
              </button>
            </div>
          </div>
        </div>

        {/* Official Outbound Verification Links */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 10,
            paddingTop: 12,
            borderTop: "1px solid var(--border-hairline)",
            fontSize: 12.5,
          }}
        >
          {hasRealWebsite && (
            <a
              href={school.websiteUrl!}
              target="_blank"
              rel="noreferrer"
              className="btn btn-soft btn-sm"
            >
              School Website ↗
            </a>
          )}
          <a
            href={`https://get-information-schools.service.gov.uk/Establishments/Establishment/Details/${school.urn}`}
            target="_blank"
            rel="noreferrer"
            className="btn btn-sm"
          >
            GOV.UK GIAS Record ↗
          </a>
          <a
            href={
              school.ofsted?.reportUrl ??
              (school.inspectorate === "ISI"
                ? "https://www.isi.net/reports/"
                : `https://reports.ofsted.gov.uk/provider/23/${school.urn}`)
            }
            target="_blank"
            rel="noreferrer"
            className="btn btn-sm"
          >
            {school.inspectorate === "ISI" ? "ISI Inspection Reports ↗" : "Ofsted Reports ↗"}
          </a>
          {!isIndep && (
            <>
              <a
                href={`https://financial-benchmarking-and-insights-tool.education.gov.uk/school/${school.urn}`}
                target="_blank"
                rel="noreferrer"
                className="btn btn-sm"
              >
                DfE Financial Benchmarking (FBIT) ↗
              </a>
              <a
                href={`https://teaching-vacancies.service.gov.uk/jobs?keyword=${encodeURIComponent(school.name)}`}
                target="_blank"
                rel="noreferrer"
                className="btn btn-sm"
              >
                GOV.UK Teaching Vacancies ↗
              </a>
            </>
          )}
        </div>

        {/* Context Callout */}
        {isIndep ? (
          <div className="callout callout-warning">
            <strong>Independent School Partial Profile{school.ks4?.igcseCaveat ? " & IGCSE Caveat" : ""}:</strong>{" "}
            Independent schools do not submit state admissions (PAN), attendance, exclusions,
            School Workforce Census, or FBIT financial datasets to DfE.
            {school.ks4?.igcseCaveat &&
              " Additionally, DfE KS4 Attainment 8 figures exclude International GCSEs (IGCSEs) commonly sat at independent schools—check the school's own exam summary, A-Level results, and ISI inspection report."}
          </div>
        ) : (
          <div className="callout callout-info">
            <strong>Progress 8 National Pause (2024/25 &amp; 2025/26):</strong> DfE cannot calculate
            Progress 8 for these cohorts due to cancelled 2020–21 primary KS2 SATs. Last published
            Progress 8 ({school.ks4?.progress8Year ?? "2023/24"}):{" "}
            <strong className="mono">
              {school.ks4?.progress8Latest != null
                ? `${school.ks4.progress8Latest >= 0 ? "+" : ""}${school.ks4.progress8Latest.toFixed(2)}`
                : "N/A"}
            </strong>
            . Current contextual benchmark:{" "}
            <strong className="mono">
              {school.scores.contextualDeltaA8 != null
                ? `${school.scores.contextualDeltaA8 >= 0 ? "+" : ""}${school.scores.contextualDeltaA8.toFixed(1)} A8 vs similar peers`
                : "N/A"}
            </strong>
            .
          </div>
        )}
      </section>

      {/* 6-PILLAR VISUAL SCORECARD BUBBLES & NATIONAL BENCHMARK BARS */}
      <PillarScoreBubbles school={school} />
      <SchoolBenchmarkBars school={school} />

      {/* OPTION A: OFFICIAL SCHOOL CULTURE & SENTIMENT CARD */}
      <SchoolCultureSentimentCard school={school} />

      {/* AUTOMATED OFFICIAL UPDATES FEED (ZERO EDITORIAL RISK) */}
      <OfficialUpdatesFeed
        updates={school.officialUpdates}
        schoolName={school.name}
        urn={school.urn}
        giasVerifiedAt={school.giasVerifiedAt}
      />

      {/* Audience Ordering Notice */}
      <div className="results-meta">
        <span>
          Viewing:{" "}
          <strong>
            {persona === "teacher"
              ? "Teacher Recruitment Layout (Staffing, Workload & Behaviour prioritised)"
              : persona === "student"
                ? "Student Sixth Form & GCSE Layout (Academics, Destinations & Inspection prioritised)"
                : "Parent Admission Layout (Academics, Chances of Getting In & Inspection prioritised)"}
          </strong>
        </span>
        <span>Toggle Parent / Student / Teacher Mode in the header to reorder cards</span>
      </div>

      {/* 2-COLUMN PROFILE MODULE GRID */}
      <div className="profile-grid">
        {orderedSections.map((sec) => (
          <div key={sec.key}>{sec.node}</div>
        ))}
      </div>

      {/* AUTO-GENERATED FACTUAL Q&A FOR FEATURED SNIPPETS & PAA */}
      <SchoolFaqSection school={school} />
    </div>
  );
}

function AcademicCard({ school }: { school: SchoolProfile }) {
  const hist = school.ks4History;
  const maxVal = 85;

  const polylinePoints = hist
    .map((pt, i) => {
      const x = 36 + i * (hist.length > 1 ? 288 / (hist.length - 1) : 0);
      const y = 115 - ((pt.attainment8 ?? 0) / maxVal) * 95;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  const engY = (115 - (ENGLAND_BENCHMARKS.attainment8 / maxVal) * 95).toFixed(1);

  return (
    <section className="panel">
      <h2 className="section-heading">
        <span>GCSE (KS4) &amp; A-Level (16–18) Outcomes</span>
        <span style={{ fontSize: 12, color: "var(--ink-muted)", fontWeight: 500 }}>
          {school.ks4 ? `${school.ks4.academicYear} (${school.ks4.releaseStage})` : "DfE EES"}
        </span>
      </h2>

      <div className="stat-grid-3">
        <div className="kpi-cell">
          <div className="kpi-label">Attainment 8</div>
          <div className="kpi-val mono">
            {school.ks4?.attainment8 != null
              ? `${school.ks4.attainment8.toFixed(1)}${school.ks4.igcseCaveat ? " *" : ""}`
              : "N/A"}
          </div>
          <div className="kpi-sub">Eng avg: {ENGLAND_BENCHMARKS.attainment8}</div>
        </div>
        <div className="kpi-cell">
          <div className="kpi-label">Eng &amp; Maths 5+</div>
          <div className="kpi-val mono">
            {school.ks4?.engMaths5Plus != null
              ? `${school.ks4.engMaths5Plus}%${school.ks4.igcseCaveat ? " *" : ""}`
              : "N/A"}
          </div>
          <div className="kpi-sub">Eng avg: {ENGLAND_BENCHMARKS.engMaths5Plus}%</div>
        </div>
        <div className="kpi-cell">
          <div className="kpi-label">A-Level Avg Grade</div>
          <div className="kpi-val mono">
            {school.ks5?.alevelAvgGrade
              ? `${school.ks5.alevelAvgGrade} (${school.ks5.alevelAps})`
              : "No 6th Form"}
          </div>
          <div className="kpi-sub">
            {school.destinations?.russellGroupPct != null
              ? `${school.destinations.russellGroupPct}% Russell Group`
              : school.ks5?.aabFacilitatingPct != null
                ? `${school.ks5.aabFacilitatingPct}% AAB+`
                : "11–16 School"}
          </div>
        </div>
      </div>

      {hist.length > 0 && (
        <div
          className="chart-box"
          style={{
            background: "linear-gradient(180deg, #f8fbff 0%, #f5f7fa 100%)",
            borderColor: "#dbe6f2",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: 12,
              marginBottom: 4,
            }}
          >
            <strong>
              Attainment 8 Trend{school.predecessorUrn ? " (URN Lineage Linked)" : ""}
            </strong>
            <span style={{ color: "var(--ink-muted)" }}>
              Dashed = England Avg ({ENGLAND_BENCHMARKS.attainment8})
            </span>
          </div>
          <svg viewBox="0 0 360 144" style={{ width: "100%", height: "auto", display: "block" }}>
            <defs>
              <linearGradient id={`a8Grad-${school.urn}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2563eb" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#0d9488" stopOpacity="0.02" />
              </linearGradient>
              <linearGradient id={`a8Line-${school.urn}`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#153b5e" />
                <stop offset="100%" stopColor="#0d9488" />
              </linearGradient>
            </defs>
            <line
              x1="24"
              y1={engY}
              x2="344"
              y2={engY}
              stroke="#64748b"
              strokeDasharray="4 4"
              strokeWidth="1.2"
            />
            {school.predecessorUrn && (
              <>
                <line
                  x1="108"
                  y1="14"
                  x2="108"
                  y2="115"
                  stroke="#d97706"
                  strokeDasharray="3 3"
                  strokeWidth="1.2"
                />
                <text x="112" y="24" fill="#d97706" fontSize="11" fontWeight="600">
                  Academised
                </text>
              </>
            )}
            {hist.length > 1 && (
              <polygon
                fill={`url(#a8Grad-${school.urn})`}
                points={`36,115 ${polylinePoints} ${36 + 288},115`}
              />
            )}
            <polyline
              fill="none"
              stroke={`url(#a8Line-${school.urn})`}
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={polylinePoints}
            />
            {hist.map((pt, i) => {
              const x = 36 + i * (hist.length > 1 ? 288 / (hist.length - 1) : 144);
              const y = 115 - ((pt.attainment8 ?? 0) / maxVal) * 95;
              const aboveEng = (pt.attainment8 ?? 0) >= ENGLAND_BENCHMARKS.attainment8;
              const dotColor = aboveEng ? "#157355" : "#2563eb";
              return (
                <g key={pt.academicYear}>
                  <circle cx={x} cy={y} r="7" fill={dotColor} fillOpacity="0.16" />
                  <circle cx={x} cy={y} r="4.2" fill="#ffffff" stroke={dotColor} strokeWidth="2.4" />
                  <text
                    x={x}
                    y={y - 10}
                    textAnchor="middle"
                    fill="#141b24"
                    fontSize="11.5"
                    fontWeight="700"
                  >
                    {pt.attainment8?.toFixed(1) ?? "—"}
                  </text>
                  <text x={x} y="136" textAnchor="middle" fill="#64748b" fontSize="11.5">
                    {pt.academicYear.slice(2)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}

      {school.destinations && (
        <div style={{ marginTop: 10, fontSize: 12.5, color: "var(--ink-secondary)" }}>
          <strong>Post-16/18 Destinations:</strong>{" "}
          {school.destinations.ks4SustainedPct != null
            ? `${school.destinations.ks4SustainedPct}% sustained education/employment after Year 11`
            : ""}
          {school.destinations.hePct != null
            ? ` · ${school.destinations.hePct}% Higher Education${
                school.destinations.russellGroupPct != null
                  ? ` (${school.destinations.russellGroupPct}% Russell Group)`
                  : ""
              }`
            : ""}
        </div>
      )}
    </section>
  );
}

function getReportCardStyle(level: string, explicitScore?: number): { score: number; color: string; bg: string } {
  const lv = level.toLowerCase();
  if (lv.includes("exceptional") || lv.includes("exemplary") || explicitScore === 5) {
    return { score: 5, color: "#059669", bg: "#e6f6ef" };
  }
  if (lv.includes("strong") || explicitScore === 4) {
    return { score: 4, color: "#0284c7", bg: "#e6f4fc" };
  }
  if (lv.includes("expected") || explicitScore === 3) {
    return { score: 3, color: "#4f46e5", bg: "#eef0ff" };
  }
  if (lv.includes("attention") || explicitScore === 2) {
    return { score: 2, color: "#d97706", bg: "#fef5e7" };
  }
  if (lv.includes("urgent") || lv.includes("concern") || explicitScore === 1) {
    return { score: 1, color: "#dc2626", bg: "#fdecec" };
  }
  return { score: 3, color: "#64748b", bg: "#f1f5f9" };
}

function InspectionCard({ school }: { school: SchoolProfile }) {
  const o = school.ofsted;
  return (
    <section className="panel">
      <h2 className="section-heading">
        <span>Inspection &amp; Safeguarding ({school.inspectorate})</span>
        {o && (
          <span className={`pill ${o.safeguardingMet ? "pill-success" : "pill-danger"}`}>
            Safeguarding: {o.safeguardingMet ? "Met" : "Not Met"}
          </span>
        )}
      </h2>

      {!o ? (
        <p style={{ fontSize: 13, color: "var(--ink-muted)" }}>
          No published inspection record found yet for URN {school.urn}.
        </p>
      ) : o.frameworkVersion === "isi_2023" ? (
        <div className="kpi-cell" style={{ padding: 13 }}>
          <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 4 }}>
            Independent Schools Inspectorate (ISI) · {o.inspectionDate}
          </div>
          <p style={{ margin: "0 0 6px", fontSize: 13 }}>{o.isiSummary}</p>
          <p style={{ margin: 0, fontSize: 12, color: "var(--ink-muted)" }}>
            ISI evaluates Independent School Standards rather than Ofsted headline grades.
          </p>
        </div>
      ) : o.frameworkVersion === "report_card_2025" && o.reportCardAreas ? (
        <div className="stack-md">
          <div style={{ fontSize: 12, color: "var(--ink-muted)" }}>
            Renewed Ofsted Report Card ({o.inspectionDate}) — multi-area profile (no single-word
            grade)
          </div>
          {o.reportCardAreas.map((area) => {
            const st = getReportCardStyle(area.level, area.score);
            return (
              <div key={area.label} style={{ fontSize: 13 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <span style={{ fontWeight: 500 }}>{area.label}</span>
                  <span
                    className="pill"
                    style={{ background: st.bg, color: st.color, padding: "1px 9px", fontSize: 11.5 }}
                  >
                    {area.level}
                  </span>
                </div>
                <div className="bar-track" style={{ height: 8 }}>
                  <div
                    className="bar-fill"
                    style={{ width: `${st.score * 20}%`, backgroundColor: st.color }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="stack-md">
          <div
            className="kpi-cell"
            style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}
          >
            <span style={{ fontSize: 13 }}>Legacy Overall Effectiveness ({o.inspectionDate})</span>
            <strong style={{ fontSize: 15, color: "var(--brand-navy)" }}>
              {o.legacyOverallGrade}
            </strong>
          </div>
          {o.legacySubJudgements && (
            <div className="stat-grid-2">
              {o.legacySubJudgements.map((j) => (
                <div key={j} className="kpi-cell" style={{ fontSize: 12.5 }}>
                  {j}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {school.parentView ? (
        <div style={{ marginTop: 14, paddingTop: 12, borderTop: "1px solid var(--border-hairline)" }}>
          <div style={{ fontSize: 12, color: "var(--ink-muted)", marginBottom: 8 }}>
            Ofsted Parent View ({school.parentView.responses} responses)
          </div>
          <div className="stat-grid-3">
            <div className="kpi-cell" style={{ textAlign: "center" }}>
              <div className="kpi-val mono">{school.parentView.recommendPct}%</div>
              <div className="kpi-label">Would Recommend</div>
            </div>
            <div className="kpi-cell" style={{ textAlign: "center" }}>
              <div className="kpi-val mono">{school.parentView.happySafePct}%</div>
              <div className="kpi-label">Happy &amp; Safe</div>
            </div>
            <div className="kpi-cell" style={{ textAlign: "center" }}>
              <div className="kpi-val mono">{school.parentView.sendSupportPct}%</div>
              <div className="kpi-label">SEND Support</div>
            </div>
          </div>
        </div>
      ) : (
        <p style={{ marginTop: 12, fontSize: 12, color: "var(--ink-muted)" }}>
          Ofsted Parent View is not collected for ISI-inspected independent schools.
        </p>
      )}
    </section>
  );
}

function AdmissionsCard({ school }: { school: SchoolProfile }) {
  if (!school.admissions) {
    return (
      <section className="panel">
        <h2 className="section-heading">
          <span>Chances of Getting In</span>
          <span className="pill pill-neutral">Independent Direct Entry</span>
        </h2>
        <p style={{ margin: 0, fontSize: 13, color: "var(--ink-secondary)" }}>
          Independent schools manage admissions directly (entrance exams, interviews, scholarships,
          and bursaries) outside the Local Authority Common Application Form. Check the school
          website for registration deadlines.
        </p>
      </section>
    );
  }

  const a = school.admissions;
  const maxBar = Math.max(a.totalApps ?? 1, (a.pan ?? 100) * 2);

  return (
    <section className="panel">
      <h2 className="section-heading">
        <span>Chances of Getting In ({a.entryYear} Entry)</span>
        <span
          className={`pill ${(a.oversubscriptionRatio ?? 0) > 1.5 ? "pill-warning" : "pill-success"}`}
        >
          {a.oversubscriptionRatio}× 1st-Pref Ratio
        </span>
      </h2>

      <div className="stat-grid-3">
        <div className="kpi-cell">
          <div className="kpi-label">{a.pan != null ? "Places (PAN)" : "Places Offered"}</div>
          <div className="kpi-val mono">{a.pan ?? a.offersMade ?? "N/A"}</div>
        </div>
        <div className="kpi-cell">
          <div className="kpi-label">1st-Pref Apps</div>
          <div className="kpi-val mono">{a.firstPrefApps ?? "N/A"}</div>
        </div>
        <div className="kpi-cell">
          <div className="kpi-label">1st-Pref Offered</div>
          <div className="kpi-val mono">
            {a.firstPrefOfferPct != null ? `${a.firstPrefOfferPct.toFixed(1)}%` : "N/A"}
          </div>
        </div>
      </div>

      <div className="stack-md" style={{ marginTop: 12, fontSize: 12.5 }}>
        <div>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span>Total Preferences Received</span>
            <span className="mono">{a.totalApps}</span>
          </div>
          <div className="bar-track">
            <div
              className="bar-fill"
              style={{
                width: `${Math.min(100, ((a.totalApps ?? 0) / maxBar) * 100)}%`,
                backgroundColor: "#2d6a9f",
              }}
            />
          </div>
        </div>
        <div>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span>1st-Preference Applications</span>
            <span className="mono">{a.firstPrefApps}</span>
          </div>
          <div className="bar-track">
            <div
              className="bar-fill"
              style={{
                width: `${Math.min(100, ((a.firstPrefApps ?? 0) / maxBar) * 100)}%`,
                backgroundColor: "#153b5e",
              }}
            />
          </div>
        </div>
        <div>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span>Offers Made (Appeals won: {a.appealsSuccessful ?? 0}/{a.appealsLodged ?? 0})</span>
            <span className="mono">{a.offersMade}</span>
          </div>
          <div className="bar-track">
            <div
              className="bar-fill"
              style={{
                width: `${Math.min(100, ((a.offersMade ?? 0) / maxBar) * 100)}%`,
                backgroundColor: "#157355",
              }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

function BehaviourCard({ school }: { school: SchoolProfile }) {
  if (!school.attendance) {
    return (
      <section className="panel">
        <h2 className="section-heading">
          <span>Attendance, Suspensions &amp; Exclusions</span>
          <span className="pill pill-neutral">State-Only Dataset</span>
        </h2>
        <p style={{ margin: 0, fontSize: 13, color: "var(--ink-secondary)" }}>
          DfE school-level pupil absence and suspension/exclusion statistics are published for
          state-funded schools in England only.
        </p>
      </section>
    );
  }

  const at = school.attendance;
  return (
    <section className="panel">
      <h2 className="section-heading">
        <span>Attendance &amp; Behaviour Climate</span>
        <span style={{ fontSize: 12, color: "var(--ink-muted)", fontWeight: 500 }}>
          {at.academicYear} vs England Avg
        </span>
      </h2>
      <div className="stat-grid-2">
        <div className="kpi-cell">
          <div className="kpi-label">Overall Attendance</div>
          <div
            className={`kpi-val mono ${
              (at.overallAttendancePct ?? 0) >= ENGLAND_BENCHMARKS.overallAttendancePct
                ? "good"
                : "warn"
            }`}
          >
            {at.overallAttendancePct != null ? `${at.overallAttendancePct.toFixed(1)}%` : "N/A"}
          </div>
          <div className="kpi-sub">Eng avg: {ENGLAND_BENCHMARKS.overallAttendancePct}%</div>
        </div>
        <div className="kpi-cell">
          <div className="kpi-label">Persistent Absence (≥10% missed)</div>
          <div
            className={`kpi-val mono ${
              (at.persistentAbsencePct ?? 99) <= ENGLAND_BENCHMARKS.persistentAbsencePct
                ? "good"
                : "warn"
            }`}
          >
            {at.persistentAbsencePct != null ? `${at.persistentAbsencePct.toFixed(1)}%` : "N/A"}
          </div>
          <div className="kpi-sub">Eng avg: {ENGLAND_BENCHMARKS.persistentAbsencePct}%</div>
        </div>
        <div className="kpi-cell">
          <div className="kpi-label">Suspension Rate</div>
          <div
            className={`kpi-val mono ${
              (at.suspensionRate ?? 99) <= ENGLAND_BENCHMARKS.suspensionRate ? "good" : "warn"
            }`}
          >
            {at.suspensionRate != null ? `${at.suspensionRate.toFixed(2)}%` : "N/A"}
          </div>
          <div className="kpi-sub">Eng avg: {ENGLAND_BENCHMARKS.suspensionRate}%</div>
        </div>
        <div className="kpi-cell">
          <div className="kpi-label">Permanent Exclusion Rate</div>
          <div className="kpi-val mono">
            {at.permanentExclusionRate != null ? `${at.permanentExclusionRate.toFixed(2)}%` : "N/A"}
          </div>
          <div className="kpi-sub">Eng avg: {ENGLAND_BENCHMARKS.permanentExclusionRate}%</div>
        </div>
      </div>
    </section>
  );
}

function WorkforceFinanceCard({ school }: { school: SchoolProfile }) {
  if (!school.workforce && !school.finance) {
    return (
      <section className="panel">
        <h2 className="section-heading">
          <span>Staffing, Workload &amp; Stability</span>
          <span className="pill pill-neutral">State-Only Dataset</span>
        </h2>
        <p style={{ margin: 0, fontSize: 13, color: "var(--ink-secondary)" }}>
          School Workforce Census and FBIT Financial Benchmarking datasets cover state-funded
          schools and academy trusts only. For independent schools, review Charity Commission
          filings and the school&apos;s recruitment page.
        </p>
      </section>
    );
  }

  const w = school.workforce;
  const f = school.finance;
  const highRisk =
    (f?.supplySpendPerPupil ?? 0) > 200 ||
    (w?.avgSickDays ?? 0) > 6 ||
    (f?.revenueReserveGbp ?? 0) < 0;

  return (
    <section className="panel">
      <h2 className="section-heading">
        <span>Staffing, Workload &amp; Stability</span>
        <span className={`pill ${highRisk ? "pill-danger" : "pill-success"}`}>
          {highRisk ? "Workload / Churn Signal" : "Stable Workforce"}
        </span>
      </h2>

      <div className="stat-grid-3">
        <div className="kpi-cell">
          <div className="kpi-label">Pupil : Teacher</div>
          <div className="kpi-val mono">
            {w?.pupilTeacherRatio != null ? `${w.pupilTeacherRatio.toFixed(1)} : 1` : "N/A"}
          </div>
          <div className="kpi-sub">Eng: {ENGLAND_BENCHMARKS.pupilTeacherRatio} : 1</div>
        </div>
        <div className="kpi-cell">
          <div className="kpi-label">Mean Salary</div>
          <div className="kpi-val mono">
            {w?.meanTeacherSalary ? `£${(w.meanTeacherSalary / 1000).toFixed(1)}k` : "N/A"}
          </div>
          <div className="kpi-sub">{w?.regionalPayBand ?? "England"}</div>
        </div>
        <div className="kpi-cell">
          <div className="kpi-label">Supply Spend / Pupil</div>
          <div
            className={`kpi-val mono ${
              f?.supplySpendPerPupil != null
                ? f.supplySpendPerPupil > 200
                  ? "warn"
                  : "good"
                : ""
            }`}
          >
            {f?.supplySpendPerPupil != null ? `£${f.supplySpendPerPupil}` : "N/A"}
          </div>
          <div className="kpi-sub">Eng: £{ENGLAND_BENCHMARKS.supplySpendPerPupil}</div>
        </div>
        <div className="kpi-cell">
          <div className="kpi-label">Teacher Sickness</div>
          <div className="kpi-val mono">
            {w?.avgSickDays != null
              ? `${w.avgSickDays} ${w.avgSickDays === 1 ? "day" : "days"}/yr`
              : "N/A"}
          </div>
          <div className="kpi-sub">Eng: {ENGLAND_BENCHMARKS.avgSickDays} days</div>
        </div>
        <div className="kpi-cell">
          <div className="kpi-label">Revenue Reserve</div>
          <div
            className={`kpi-val mono ${
              f?.revenueReserveGbp != null
                ? f.revenueReserveGbp < 0
                  ? "warn"
                  : "good"
                : ""
            }`}
            style={{ fontSize: 13.5 }}
          >
            {f?.revenueReserveGbp != null
              ? `${f.revenueReserveGbp >= 0 ? "+" : "-"}£${Math.abs(Math.round(f.revenueReserveGbp / 1000))}k`
              : "N/A"}
          </div>
          <div className="kpi-sub">
            {f?.revenueReserveGbp != null
              ? `${f.revenueReserveGbp < 0 ? "Deficit" : "Surplus"} (FBIT)`
              : "Pending FBIT"}
          </div>
        </div>
        <div className="kpi-cell">
          <div className="kpi-label">Teaching Vacancies</div>
          <div className="kpi-val mono" style={{ color: "var(--brand-navy)" }}>
            {w?.liveVacanciesCount ?? 0} published
          </div>
          <div className="kpi-sub">DfE SWC Census</div>
        </div>
      </div>
    </section>
  );
}

function PeersInclusionCard({ school }: { school: SchoolProfile }) {
  return (
    <section className="panel">
      <h2 className="section-heading">
        <span>Fair Comparison (Similar Peers) &amp; Inclusion</span>
        <ContextualDeltaBadge delta={school.scores.contextualDeltaA8} />
      </h2>

      {school.scores.peerSummary && (
        <p style={{ margin: "0 0 10px", fontSize: 13, color: "var(--ink-secondary)" }}>
          {school.scores.peerSummary}
        </p>
      )}

      <IntakeCompositionBubbles school={school} />

      {school.similarPeers.length > 0 && (
        <div className="peer-list">
          <div style={{ fontSize: 12, fontWeight: 700, color: "var(--ink-muted)" }}>
            Closest Intake Peers ({school.admissionsPolicy})
          </div>
          {school.similarPeers.map((peer) => (
            <Link key={peer.urn} href={`/school/${peer.slug}`} className="peer-row">
              <div>
                <div style={{ fontWeight: 600 }}>{peer.name}</div>
                <div style={{ fontSize: 12, color: "var(--ink-muted)" }}>
                  {peer.laName} · URN {peer.urn}
                  {peer.fsm6Pct != null ? ` · ${peer.fsm6Pct}% FSM6` : ""}
                </div>
              </div>
              <div className="mono" style={{ textAlign: "right", fontSize: 12.5 }}>
                <strong>A8: {peer.attainment8?.toFixed(1) ?? "—"}</strong>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
