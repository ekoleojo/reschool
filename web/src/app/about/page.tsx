import type { Metadata } from "next";
import Link from "next/link";
import { getCoverageStats } from "@/lib/queries";
import { getSiteUrl, SITE_NAME } from "@/lib/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    absolute: "About ReSchool | UK Secondary School Data, Reviews & Insights",
  },
  description:
    "Discover how ReSchool unifies official DfE, Ofsted, and workforce records by 6-digit URN so parents, students, and teachers across England can make confident school decisions.",
  alternates: {
    canonical: "/about",
  },
  openGraph: {
    title: "About ReSchool | UK Secondary School Data, Reviews & Insights",
    description:
      "Every official record on every secondary school in England—decoded for families, students, and educators.",
    url: "/about",
  },
};

export default function AboutPage() {
  const stats = getCoverageStats();
  const siteUrl = getSiteUrl();

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "AboutPage",
        name: "About ReSchool",
        url: `${siteUrl}/about`,
        description:
          "Discover how ReSchool combines official DfE, Ofsted, and workforce records to help parents choose secondary schools, students track outcomes, and teachers research employers across England.",
        isPartOf: { "@id": `${siteUrl}/#website` },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: SITE_NAME, item: siteUrl },
          { "@type": "ListItem", position: 2, name: "About Us", item: `${siteUrl}/about` },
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
            Every official record on every secondary school in England—decoded for families and
            educators.
          </h1>
          <p className="hero-lead">
            Choosing a school for your child, monitoring GCSE &amp; A-Level options as a student,
            or deciding where to teach next shouldn&apos;t mean wrestling with dense government
            spreadsheets and scattered PDFs. <strong>ReSchool</strong> (
            <span className="mono">reschool.uk</span>) unifies verified Department for Education,
            Ofsted, and workforce records by official 6-digit URN—giving you the complete picture
            of academic progress, school culture, and financial health in seconds.
          </p>
        </div>
        <div className="card-actions">
          <Link href="/" className="btn btn-primary btn-sm">
            Explore Schools →
          </Link>
          <Link href="/compare" className="btn btn-soft btn-sm">
            Compare Side-by-Side
          </Link>
        </div>
      </section>

      <section className="panel stack-md">
        <div className="callout callout-info" style={{ fontSize: 13.5, margin: 0 }}>
          <strong>Why one platform for families, students &amp; educators?</strong> Parents,
          students, and teachers share a single truth:{" "}
          <strong>schools where staff thrive are schools where pupils thrive.</strong> Combining
          academic progress, behaviour climate, and staffing stability in one place reveals how a
          school really operates—not just how it markets itself.
        </div>

        <div className="stat-grid-3">
          <div className="kpi-cell">
            <div className="kpi-label">Secondary School Profiles</div>
            <div className="kpi-val mono">{stats.totalSchools.toLocaleString()}</div>
            <div className="kpi-sub">
              {stats.stateSchools.toLocaleString()} state-funded &amp;{" "}
              {stats.independentSchools.toLocaleString()} independent across England
            </div>
          </div>
          <div className="kpi-cell">
            <div className="kpi-label">Multi-Academy Trusts</div>
            <div className="kpi-val mono">{stats.totalTrusts.toLocaleString()}</div>
            <div className="kpi-sub">Trust-wide academic, financial &amp; staffing rollups</div>
          </div>
          <div className="kpi-cell">
            <div className="kpi-label">Official UK Government Datasets</div>
            <div className="kpi-val mono">{stats.datasetsCount}</div>
            <div className="kpi-sub">Unified by 6-digit URN &amp; updated daily</div>
          </div>
        </div>
      </section>

      <section className="panel stack-md">
        <h2 className="section-heading">Built for the Two Decisions That Matter Most</h2>

        <div className="profile-grid">
          <div className="kpi-cell" style={{ padding: 18 }}>
            <div
              style={{
                fontWeight: 700,
                fontSize: 15.5,
                color: "var(--brand-navy)",
                marginBottom: 8,
              }}
            >
              For Parents, Carers &amp; Students: Look Beyond Headline Exam Grades
            </div>
            <p style={{ margin: 0, fontSize: 13.5, color: "var(--ink-secondary)", lineHeight: 1.65 }}>
              League tables reward selective admissions and affluent postcodes—they rarely show
              whether a school helps every child thrive. Compare local secondaries on value-added
              progress, disadvantaged and SEND outcomes, attendance and suspension trends, realistic
              chances of getting in, and post-16 destinations—all benchmarked through{" "}
              <strong>Fair Comparison (Similar Peers)</strong> so families and students can separate
              genuine teaching impact from catchment privilege.
            </p>
          </div>

          <div className="kpi-cell" style={{ padding: 18 }}>
            <div
              style={{
                fontWeight: 700,
                fontSize: 15.5,
                color: "var(--brand-navy)",
                marginBottom: 8,
              }}
            >
              For Teachers &amp; School Leaders: Due Diligence Before You Apply
            </div>
            <p style={{ margin: 0, fontSize: 13.5, color: "var(--ink-secondary)", lineHeight: 1.65 }}>
              A glossy recruitment pack never mentions rising supply-agency spend, high staff
              sickness, or a shrinking revenue reserve. Inspect{" "}
              <strong>Staffing, Workload &amp; Stability</strong>—including pupil-to-teacher ratios,
              teacher pay and retention signals, behaviour climate, financial stability, and
              Multi-Academy Trust trends across sister schools before you accept an interview or
              sign a contract.
            </p>
          </div>
        </div>
      </section>

      <div className="profile-grid">
        <section className="panel stack-md">
          <h2 className="section-heading">Why ReSchool Is Different (Methodology &amp; Trust)</h2>
          <ul
            style={{
              margin: 0,
              paddingLeft: 18,
              fontSize: 13.5,
              color: "var(--ink-secondary)",
              lineHeight: 1.7,
            }}
          >
            <li>
              <strong>Context Over Crude League Tables:</strong> Raw exam scores only tell half the
              story. We pair headline results with Progress 8, disadvantaged equity gaps, multi-year
              trajectories, and <strong>Fair Comparison (Similar Peers)</strong> benchmarks so you
              can spot schools that are genuinely improving.
            </li>
            <li>
              <strong>Continuity Across Academy Conversions:</strong> When a school converts to an
              academy or switches trusts, its official URN changes. ReSchool links predecessor and
              successor records automatically so multi-year performance and inspection history stay
              intact.
            </li>
            <li>
              <strong>100% Official, Strictly Impartial:</strong> Powered by open public data under
              the Open Government Licence v3.0 from Get Information About Schools (GIAS), Ofsted
              Management Information, Explore Education Statistics (EES), and the Financial
              Benchmarking and Insights Tool (FBIT). ReSchool is completely independent—schools and
              trusts cannot pay to edit, hide, or boost their metrics.
            </li>
          </ul>
          <div>
            <Link
              href="/methodology"
              style={{
                color: "var(--brand-navy)",
                fontWeight: 600,
                textDecoration: "underline",
                fontSize: 13.5,
              }}
            >
              Read our Ranking Methodology &amp; Data Freshness Audit Log →
            </Link>
          </div>
        </section>

        <section className="panel stack-md">
          <h2 className="section-heading">Independent &amp; Open Government Licensed</h2>
          <p style={{ margin: 0, fontSize: 13.5, color: "var(--ink-secondary)", lineHeight: 1.7 }}>
            <strong>ReSchool</strong> (<span className="mono">reschool.uk</span>) is an independent
            education data platform built for parents, students, teachers, and school leaders across
            England. We are not affiliated with the Department for Education, Ofsted, the
            Independent Schools Inspectorate (ISI), or any Multi-Academy Trust.
          </p>

          <div className="callout callout-info" style={{ fontSize: 13 }}>
            <strong>Open Government Licence Attribution:</strong> Contains public sector
            information licensed under the{" "}
            <a
              href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/"
              target="_blank"
              rel="noreferrer"
              style={{ textDecoration: "underline" }}
            >
              Open Government Licence v3.0
            </a>{" "}
            from the Department for Education and Ofsted.
          </div>

          <div className="card-actions" style={{ marginTop: 4 }}>
            <Link href="/compare" className="btn btn-soft btn-sm">
              Compare Schools Side-by-Side
            </Link>
            <Link href="/trusts" className="btn btn-sm">
              Browse MAT Directory
            </Link>
            <Link href="/contact" className="btn btn-sm">
              Contact Us
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
