import type { Metadata } from "next";
import Link from "next/link";
import { getSiteUpdatesHubData } from "@/lib/queries";
import { getSiteUrl, SITE_NAME } from "@/lib/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Latest England Secondary School Releases, Ofsted Report Cards & Vacancies",
  description:
    "Live automated feed of recent Ofsted Report Card inspections, DfE GCSE & A-Level releases, Year 7 admissions data, and active teaching vacancies across England's secondary schools.",
  alternates: {
    canonical: "/updates",
    types: {
      "application/rss+xml": "/updates/feed.xml",
    },
  },
  openGraph: {
    title: `Latest England School Releases & Ofsted Inspections | ${SITE_NAME}`,
    description:
      "Track the latest Ofsted Report Cards, DfE exam and admissions releases, and active teaching vacancies across England's secondary schools.",
    url: "/updates",
  },
};

export default function UpdatesHubPage() {
  const hub = getSiteUpdatesHubData();
  const siteUrl = getSiteUrl();

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: "Latest England Secondary School Releases & Ofsted Inspections",
        url: `${siteUrl}/updates`,
        dateModified: hub.generatedAt,
        isPartOf: { "@id": `${siteUrl}/#website` },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: SITE_NAME, item: siteUrl },
          { "@type": "ListItem", position: 2, name: "Latest Updates", item: `${siteUrl}/updates` },
        ],
      },
    ],
  };

  return (
    <div className="stack-lg">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <section className="hero-section">
        <div>
          <h1 className="hero-title">
            Latest England Secondary School Releases &amp; Ofsted Inspections
          </h1>
          <p className="hero-lead">
            Automated crawl-ready index of the newest Ofsted Report Cards, active DfE teaching
            vacancies, and national Department for Education statistical releases across{" "}
            <strong>{hub.counts.totalSchools.toLocaleString()}</strong> open England secondary
            schools—100% official public records, zero editorial commentary.
          </p>
        </div>
        <div className="card-actions">
          <a href="/updates/feed.xml" className="btn btn-soft btn-sm">
            RSS Feed (XML) ↗
          </a>
          <Link href="/methodology" className="btn btn-sm">
            Data Freshness &amp; Audit Log
          </Link>
        </div>
      </section>

      {/* Summary Strip */}
      <section className="stat-grid-3" aria-label="Official updates summary">
        <div className="kpi-cell" style={{ background: "var(--bg-surface)" }}>
          <div className="kpi-label">Nov 2025+ Ofsted Report Cards</div>
          <div className="kpi-val mono">{hub.counts.reportCardCount.toLocaleString()}</div>
          <div className="kpi-sub">Secondary schools inspected under the new multi-area framework</div>
        </div>
        <div className="kpi-cell" style={{ background: "var(--bg-surface)" }}>
          <div className="kpi-label">Schools With Published Vacancies</div>
          <div className="kpi-val mono">{hub.counts.vacancySchoolCount.toLocaleString()}</div>
          <div className="kpi-sub">
            {hub.counts.totalVacancies.toLocaleString()} total recorded teaching vacancies
          </div>
        </div>
        <div className="kpi-cell" style={{ background: "var(--bg-surface)" }}>
          <div className="kpi-label">Official UK Gov Datasets Tracked</div>
          <div className="kpi-val mono">{hub.nationalReleases.length}</div>
          <div className="kpi-sub">GIAS, Ofsted MI, DfE EES, Parent View &amp; Workforce Census</div>
        </div>
      </section>

      {/* Recent ETL Change Events (populated automatically whenever daily ETL detects headteacher/trust/status diffs) */}
      {hub.recentChangeEvents.length > 0 && (
        <section className="panel stack-md">
          <h2 className="section-heading">
            <span>Recently Detected Register Changes</span>
            <span className="pill pill-success">Auto-detected by daily ETL</span>
          </h2>
          <div className="stack-sm">
            {hub.recentChangeEvents.map((ev) => (
              <Link
                key={ev.eventId}
                href={`/school/${ev.slug}`}
                className="peer-row"
                style={{ background: "#faf9f6" }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: 13.5 }}>{ev.schoolName}</div>
                  <div style={{ fontSize: 12.5, color: "var(--ink-secondary)" }}>{ev.summary}</div>
                </div>
                <time className="mono" dateTime={ev.detectedAt} style={{ fontSize: 12, color: "var(--ink-muted)" }}>
                  {ev.detectedAt.slice(0, 10)}
                </time>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Two-Column Discovery Grid: Newest Ofsted Report Cards + Active Teaching Vacancies */}
      <div className="profile-grid">
        <section className="panel stack-md">
          <h2 className="section-heading">
            <span>Most Recent Ofsted Report Cards</span>
            <span className="pill pill-navy">Top 30 latest</span>
          </h2>
          <p style={{ margin: 0, fontSize: 13, color: "var(--ink-secondary)" }}>
            Schools inspected most recently under Ofsted&apos;s post-November 2025 multi-area Report
            Card framework. Click any school to view full area grades, Attainment 8, and
            admissions data.
          </p>
          <div className="stack-sm">
            {hub.recentReportCards.map((s) => (
              <div
                key={s.urn}
                className="peer-row"
                style={{ background: "#faf9f6", alignItems: "center" }}
              >
                <div style={{ minWidth: 0 }}>
                  <Link
                    href={`/school/${s.slug}`}
                    style={{ fontWeight: 700, fontSize: 13.5, color: "var(--ink-primary)" }}
                  >
                    {s.name}
                  </Link>
                  <div style={{ fontSize: 12, color: "var(--ink-muted)" }}>
                    URN {s.urn} · {s.laName}, {s.region}
                    {s.safeguardingMet === true ? " · Safeguarding Met" : ""}
                  </div>
                </div>
                <div style={{ textAlign: "right", flexShrink: 0 }}>
                  <time
                    className="mono"
                    dateTime={s.inspectionIso}
                    style={{ fontSize: 12, fontWeight: 700, display: "block" }}
                  >
                    {s.inspectionDate}
                  </time>
                  {s.reportUrl && (
                    <a
                      href={s.reportUrl}
                      target="_blank"
                      rel="noreferrer"
                      style={{
                        fontSize: 11.5,
                        color: "var(--brand-navy)",
                        textDecoration: "underline",
                      }}
                    >
                      Ofsted ↗
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="panel stack-md">
          <h2 className="section-heading">
            <span>Schools With Active Teaching Vacancies</span>
            <span className="pill pill-warning">Teacher Due Diligence</span>
          </h2>
          <p style={{ margin: 0, fontSize: 13, color: "var(--ink-secondary)" }}>
            Secondary schools with published teaching vacancies in the latest DfE School Workforce
            release—review pupil-to-teacher ratios, salaries, and behaviour climate before applying.
          </p>
          <div className="stack-sm">
            {hub.activeVacancySchools.map((s) => (
              <Link
                key={s.urn}
                href={`/school/${s.slug}`}
                className="peer-row"
                style={{ background: "#faf9f6" }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 13.5 }}>{s.name}</div>
                  <div style={{ fontSize: 12, color: "var(--ink-muted)" }}>
                    URN {s.urn} · {s.laName}
                    {s.pupilTeacherRatio != null ? ` · PTR ${s.pupilTeacherRatio.toFixed(1)}:1` : ""}
                    {s.meanTeacherSalary != null
                      ? ` · Mean £${(s.meanTeacherSalary / 1000).toFixed(1)}k`
                      : ""}
                  </div>
                </div>
                <span className="pill pill-danger mono" style={{ flexShrink: 0 }}>
                  {s.liveVacanciesCount}{" "}
                  {s.liveVacanciesCount === 1 ? "vacancy" : "vacancies"}
                </span>
              </Link>
            ))}
          </div>
        </section>
      </div>

      {/* National Official Releases Table */}
      <section className="panel stack-md">
        <h2 className="section-heading">National UK Government Dataset Releases</h2>
        <div className="table-wrap">
          <table className="compare-table">
            <thead>
              <tr>
                <th>Official Dataset</th>
                <th>Active Release Snapshot</th>
                <th>Synced (UTC)</th>
                <th>Source Portal</th>
              </tr>
            </thead>
            <tbody>
              {hub.nationalReleases.map((f) => (
                <tr key={f.sourceKey}>
                  <td>
                    <strong>{f.label}</strong>
                  </td>
                  <td>
                    <span className="pill pill-navy">{f.snapshotLabel}</span>
                  </td>
                  <td className="mono">{f.lastSyncedAt.slice(0, 10)}</td>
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
      </section>
    </div>
  );
}
