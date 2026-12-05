import Link from "next/link";
import { ExplorerClient } from "@/components/ExplorerClient";
import { getHomeInitialData } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default function HomePage() {
  // Send compact top-30 schools on initial SSR (~85% smaller HTML);
  // ExplorerClient lazily fetches the 250-school pool on demand for sliders, map, or filters.
  const { schools, totalOpenSchools, coverageStats, regions } = getHomeInitialData(30);

  return (
    <div className="stack-lg">
      <ExplorerClient
        initialSchools={schools}
        totalDbSchools={totalOpenSchools}
        coverageStats={coverageStats}
        regions={regions}
      />

      {/* OUTCOME-LED DUAL-AUDIENCE POSITIONING */}
      <section className="panel stack-md" aria-label="Built for parents, students, and educators">
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "baseline",
            gap: 8,
          }}
        >
          <h2 className="section-heading" style={{ margin: 0, borderBottom: "none", paddingBottom: 0 }}>
            Built for the Decisions That Matter Most
          </h2>
          <span style={{ fontSize: 13, fontWeight: 600, color: "var(--brand-teal)" }}>
            Schools where staff thrive are schools where pupils thrive.
          </span>
        </div>

        <div className="profile-grid">
          <div className="kpi-cell" style={{ padding: 18 }}>
            <div style={{ fontWeight: 700, fontSize: 15.5, color: "var(--brand-navy)", marginBottom: 8 }}>
              For Parents, Carers &amp; Students: Look Beyond Headline Exam Grades
            </div>
            <p style={{ margin: 0, fontSize: 13.5, color: "var(--ink-secondary)", lineHeight: 1.65 }}>
              League tables reward selective admissions and affluent postcodes—they rarely show
              whether a school helps every child thrive. Compare local secondaries on value-added
              progress, disadvantaged and SEND outcomes, attendance and suspension trends, realistic
              chances of getting in, and post-16 GCSE &amp; A-Level destinations—all benchmarked
              against statistically similar schools.
            </p>
          </div>

          <div className="kpi-cell" style={{ padding: 18 }}>
            <div style={{ fontWeight: 700, fontSize: 15.5, color: "var(--brand-navy)", marginBottom: 8 }}>
              For Teachers &amp; School Leaders: Due Diligence Before You Apply
            </div>
            <p style={{ margin: 0, fontSize: 13.5, color: "var(--ink-secondary)", lineHeight: 1.65 }}>
              A glossy recruitment pack never mentions rising supply-agency spend, high staff
              sickness, or a shrinking revenue reserve. Inspect staffing, workload and stability,
              pupil-to-teacher ratios, pay and retention signals, behaviour climate, and
              Multi-Academy Trust trends across sister schools before you accept an interview or
              sign a contract.
            </p>
          </div>
        </div>
      </section>

      {/* WHY RESCHOOL IS DIFFERENT */}
      <section className="panel stack-md" aria-label="Why ReSchool is different">
        <h2 className="section-heading">Why ReSchool Is Different (Methodology &amp; Trust)</h2>
        <div className="stat-grid-3">
          <div className="kpi-cell" style={{ padding: 16 }}>
            <div style={{ fontWeight: 700, fontSize: 14, color: "var(--brand-navy)", marginBottom: 6 }}>
              Context Over Crude League Tables
            </div>
            <p style={{ margin: 0, fontSize: 13, color: "var(--ink-secondary)", lineHeight: 1.6 }}>
              Raw exam scores only tell half the story. We pair headline results with Progress 8,
              disadvantaged equity gaps, multi-year trajectories, and Fair Comparison (Similar
              Peers) benchmarks so you can spot schools that are genuinely improving.
            </p>
          </div>

          <div className="kpi-cell" style={{ padding: 16 }}>
            <div style={{ fontWeight: 700, fontSize: 14, color: "var(--brand-navy)", marginBottom: 6 }}>
              Continuity Across Academy Conversions
            </div>
            <p style={{ margin: 0, fontSize: 13, color: "var(--ink-secondary)", lineHeight: 1.6 }}>
              When a school converts to an academy or switches trusts, its official URN changes.
              ReSchool links predecessor and successor records automatically so multi-year
              performance and inspection history stay intact.
            </p>
          </div>

          <div className="kpi-cell" style={{ padding: 16 }}>
            <div style={{ fontWeight: 700, fontSize: 14, color: "var(--brand-navy)", marginBottom: 6 }}>
              100% Official, Strictly Impartial
            </div>
            <p style={{ margin: 0, fontSize: 13, color: "var(--ink-secondary)", lineHeight: 1.6 }}>
              Powered by Open Government Licence v3.0 data from GIAS, Ofsted, EES, and FBIT.
              ReSchool is completely independent—schools and trusts cannot pay to edit, hide, or
              boost their metrics.
            </p>
          </div>
        </div>

        <div className="card-actions">
          <Link href="/methodology" className="btn btn-soft btn-sm">
            Ranking Methodology &amp; Data Freshness Audit Log →
          </Link>
          <Link href="/about" className="btn btn-sm">
            About ReSchool
          </Link>
        </div>
      </section>
    </div>
  );
}
