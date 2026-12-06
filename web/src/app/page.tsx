import Link from "next/link";
import { ExplorerClient } from "@/components/ExplorerClient";
import { getHomeInitialData } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default function HomePage() {
  // Ultra-lean top-15 initial SSR slice (~42% smaller HTML+RSC);
  // ExplorerClient lazily fetches the 250-school pool on demand for filters, sorting, map, or page 2+.
  const { schools, totalOpenSchools, coverageStats, regions, regionCounts } =
    getHomeInitialData(15);

  return (
    <div className="stack-lg">
      <ExplorerClient
        initialSchools={schools}
        totalDbSchools={totalOpenSchools}
        coverageStats={coverageStats}
        regions={regions}
        regionCounts={regionCounts}
      />

      {/* COMPACT EDITORIAL VALUE STRIP */}
      <section className="editorial-pair" aria-label="Built for parents, students, and educators">
        <div className="panel editorial-card editorial-card-parents">
          <div className="editorial-eyebrow editorial-eyebrow-success">
            Parents, Carers &amp; Students
          </div>
          <h2 className="editorial-card-title">Look beyond raw exam league tables</h2>
          <p className="editorial-card-copy">
            See how local secondaries perform against similar schools, read verified Ofsted Parent
            View ratings, check realistic chances of getting in, and compare GCSE &amp; Sixth Form
            results side by side.
          </p>
        </div>

        <div className="panel editorial-card editorial-card-teachers">
          <div className="editorial-eyebrow editorial-eyebrow-navy">
            Teachers &amp; School Leaders
          </div>
          <h2 className="editorial-card-title">Due diligence before you apply</h2>
          <p className="editorial-card-copy">
            Schools where staff thrive are schools where pupils thrive. Switch to Teacher view to
            inspect pupil-to-teacher ratios, mean pay, staff sickness, behaviour climate, and
            Multi-Academy Trust trends.
          </p>
        </div>
      </section>

      {/* COMPACT METHODOLOGY & IMPARTIALITY BAR */}
      <section className="panel editorial-trust-bar" aria-label="Official UK data methodology">
        <div className="editorial-trust-text">
          <strong>100% Official &amp; Strictly Impartial:</strong> Built from{" "}
          {coverageStats.datasetsCount} official UK Government &amp; Ofsted datasets covering all{" "}
          {coverageStats.totalSchools.toLocaleString()} England secondary schools and{" "}
          {coverageStats.totalTrusts.toLocaleString()} school trusts. Schools cannot pay to edit or
          boost their rankings.
        </div>
        <div className="card-actions">
          <Link href="/methodology" className="btn btn-soft btn-sm">
            How Scores Work →
          </Link>
          <Link href="/about" className="btn btn-sm">
            About ReSchool
          </Link>
        </div>
      </section>
    </div>
  );
}
