import type { Metadata } from "next";
import { getDataFreshness, getRecentEtlRuns } from "@/lib/queries";
import { PILLAR_METADATA, RANKING_PRESETS } from "@/lib/scoring";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Ranking Methodology & UK Government Data Sources",
  description:
    "How ReSchool calculates fair secondary school rankings, handles the 2025/26 Progress 8 pause, Ofsted Report Cards, and independent school partial profiles.",
  alternates: { canonical: "/methodology" },
};

export default function MethodologyPage() {
  const freshness = getDataFreshness();
  const runs = getRecentEtlRuns();

  return (
    <div className="stack-lg">
      <section className="hero-section">
        <div>
          <h1 className="hero-title">Methodology, Fairness &amp; Data Freshness</h1>
          <p className="hero-lead">
            Every metric on ReSchool is derived from official Department for Education
            (DfE), Ofsted, and ONS open datasets published under the Open Government Licence v3.0.
          </p>
        </div>
      </section>

      <div className="profile-grid">
        <section className="panel stack-md">
          <h2 className="section-heading">How Composite Rankings Work</h2>
          <p style={{ margin: 0, fontSize: 13.5, color: "var(--ink-secondary)" }}>
            Each underlying indicator is converted into an <strong>Empirical Percentile Rank</strong>{" "}
            from 0 to 100 across eligible England secondary schools, with direction inverted for
            negative metrics (persistent absence, suspensions, exclusions, supply spend, and pupil-to-teacher ratio).
          </p>
          <p style={{ margin: 0, fontSize: 13.5, color: "var(--ink-secondary)" }}>
            To prevent tiny cohorts from distorting league tables, small KS4 cohorts undergo{" "}
            <strong>Empirical Bayes shrinkage</strong> toward the median (k₀ = 30 pupils). Schools
            missing optional pillars (e.g. 11–16 schools without a sixth form) have their active
            weights re-normalised automatically, provided at least <strong>60%</strong> of chosen
            weights are covered.
          </p>
          <div className="stack-md">
            {PILLAR_METADATA.map((p) => (
              <div key={p.key} className="kpi-cell" style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span className="slider-dot" style={{ backgroundColor: p.color, flexShrink: 0 }} />
                <strong style={{ fontSize: 13 }}>{p.label}</strong>
              </div>
            ))}
          </div>
        </section>

        <section className="panel stack-md">
          <h2 className="section-heading">Key UK Education Safeguards</h2>
          <div className="callout callout-info">
            <strong>1. Progress 8 Pause (2024/25 &amp; 2025/26):</strong> Because primary KS2 SATs
            were cancelled in 2020 and 2021, DfE cannot publish Progress 8 for 2025 or 2026 GCSE
            cohorts. We surface each school&apos;s last published 2023/24 Progress 8 alongside{" "}
            <strong>Fair Comparison (Similar Peers)</strong> benchmarks (matched on FSM6, IDACI,
            SEN, EAL, and selective policy).
          </div>
          <div className="callout callout-info">
            <strong>2. Ofsted Report Cards (Nov 2025+):</strong> Ofsted abolished single-word
            headline grades in favour of multi-area Report Cards. We never force legacy grades and
            new Report Cards onto a single fake numeric score; both render natively as badges and
            filters.
          </div>
          <div className="callout callout-warning">
            <strong>3. Independent Schools &amp; IGCSEs:</strong> Association independent schools
            are inspected by ISI and often sit International GCSEs (IGCSEs), which DfE excludes from
            Attainment 8. Our ETL automatically detects IGCSE distortion and protects independent
            schools with a clear caveat badge and a dedicated <strong>A-Level &amp; Independent</strong>{" "}
            ranking preset.
          </div>
        </section>
      </div>

      {/* Presets Reference */}
      <section className="panel">
        <h2 className="section-heading">Build Your Own Ranking — Default Persona Weight Presets</h2>
        <div className="table-wrap">
          <table className="compare-table">
            <thead>
              <tr>
                <th>Preset</th>
                <th>Academic</th>
                <th>6th Form &amp; Dest.</th>
                <th>Attend. &amp; Behav.</th>
                <th>Inclusion</th>
                <th>Parent View</th>
                <th>Staffing &amp; Fin.</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(RANKING_PRESETS).map(([key, p]) => (
                <tr key={key}>
                  <td>
                    <strong>{p.label}</strong>
                    <div style={{ fontSize: 12, color: "var(--ink-muted)" }}>{p.description}</div>
                  </td>
                  <td className="mono">{p.weights.p1}%</td>
                  <td className="mono">{p.weights.p2}%</td>
                  <td className="mono">{p.weights.p3}%</td>
                  <td className="mono">{p.weights.p4}%</td>
                  <td className="mono">{p.weights.p5}%</td>
                  <td className="mono">{p.weights.p6}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Live Data Freshness from SQLite */}
      <section className="panel">
        <h2 className="section-heading">Data Freshness &amp; Audit Log</h2>
        <div className="table-wrap" style={{ marginBottom: 16 }}>
          <table className="compare-table">
            <thead>
              <tr>
                <th>Government Data Source</th>
                <th>Active Snapshot</th>
                <th>Last Synced (UTC)</th>
                <th>Official Source</th>
              </tr>
            </thead>
            <tbody>
              {freshness.map((f) => (
                <tr key={f.sourceKey}>
                  <td>
                    <strong>{f.label}</strong>
                  </td>
                  <td>
                    <span className="pill pill-navy">{f.snapshotLabel}</span>
                  </td>
                  <td className="mono">{f.lastSyncedAt}</td>
                  <td>
                    {f.sourceUrl ? (
                      <a
                        href={f.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        style={{ color: "var(--brand-navy)", textDecoration: "underline" }}
                      >
                        GOV.UK Portal ↗
                      </a>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h3 style={{ margin: "0 0 10px", fontSize: 14 }}>Recent ETL Runs</h3>
        <div className="table-wrap">
          <table className="compare-table">
            <thead>
              <tr>
                <th>Run ID</th>
                <th>Source</th>
                <th>Status</th>
                <th>Processed</th>
                <th>Changed</th>
                <th>Notes</th>
                <th>Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {runs.map((r) => (
                <tr key={r.runId}>
                  <td className="mono">#{r.runId}</td>
                  <td className="mono">{r.source}</td>
                  <td>
                    <span
                      className={`pill ${r.status === "success" ? "pill-success" : "pill-warning"}`}
                    >
                      {r.status}
                    </span>
                  </td>
                  <td className="mono">{r.rowsProcessed}</td>
                  <td className="mono">{r.rowsChanged}</td>
                  <td>{r.notes ?? "—"}</td>
                  <td className="mono">{r.ranAt}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
