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
          <h2 className="editorial-card-title">Look beyond crude league tables</h2>
          <p className="editorial-card-copy">
            Benchmark local secondaries on Fair Comparison (Similar Peers), disadvantaged &amp; SEND
            outcomes, realistic chances of getting in, and GCSE/A-Level destinations—unified by
            official 6-digit URN.
          </p>
        </div>

        <div className="panel editorial-card editorial-card-teachers">
          <div className="editorial-eyebrow editorial-eyebrow-navy">
            Teachers &amp; School Leaders
          </div>
          <h2 className="editorial-card-title">Due diligence before you apply</h2>
          <p className="editorial-card-copy">
            Schools where staff thrive are schools where pupils thrive. Inspect pupil-to-teacher
            ratios, mean pay, supply-agency spend, behaviour climate, and Multi-Academy Trust trends
            before accepting an interview.
          </p>
        </div>
      </section>

      {/* COMPACT METHODOLOGY & IMPARTIALITY BAR */}
      <section className="panel editorial-trust-bar" aria-label="Official UK data methodology">
        <div className="editorial-trust-text">
          <strong>100% Official &amp; Strictly Impartial:</strong> Powered by Open Government Licence
          v3.0 records from GIAS, Ofsted, EES, and FBIT—with automatic predecessor URN continuity
          across academy conversions. Schools cannot pay to edit or boost rankings.
        </div>
        <div className="card-actions">
          <Link href="/methodology" className="btn btn-soft btn-sm">
            Methodology &amp; Audit Log →
          </Link>
          <Link href="/about" className="btn btn-sm">
            About ReSchool
          </Link>
        </div>
      </section>
    </div>
  );
}
