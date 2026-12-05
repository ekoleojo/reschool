import type { Metadata } from "next";
import Link from "next/link";
import { getSitemapTrustUids, getTotalOpenSchools } from "@/lib/queries";
import { getSiteUrl, SITE_NAME } from "@/lib/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    absolute: "About ReSchool | UK Secondary School Data, Reviews & Insights",
  },
  description:
    "Discover how ReSchool combines official DfE, Ofsted, and GCSE performance data to help parents choose secondary schools and teachers research employers across England.",
  alternates: {
    canonical: "/about",
  },
  openGraph: {
    title: "About ReSchool | UK Secondary School Data, Reviews & Insights",
    description:
      "Discover how ReSchool combines official DfE, Ofsted, and GCSE performance data to help parents choose secondary schools and teachers research employers across England.",
    url: "/about",
  },
};

export default function AboutPage() {
  const totalSchools = getTotalOpenSchools();
  const totalTrusts = getSitemapTrustUids().length;
  const siteUrl = getSiteUrl();

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "AboutPage",
        name: "About ReSchool",
        url: `${siteUrl}/about`,
        description:
          "Discover how ReSchool combines official DfE, Ofsted, and GCSE performance data to help parents choose secondary schools and teachers research employers across England.",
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
            About ReSchool: Transparent Secondary School Intelligence Across England
          </h1>
          <p className="hero-lead">
            Choosing the right secondary school is one of the most consequential decisions a family
            makes—and for teachers, choosing the right school or Multi-Academy Trust is equally
            pivotal for career wellbeing. Yet critical information about school performance,
            culture, and finances is scattered across dense government spreadsheets, PDF inspection
            reports, and local authority booklets.
          </p>
        </div>
        <div className="card-actions">
          <Link href="/" className="btn btn-primary btn-sm">
            Explore Schools →
          </Link>
          <Link href="/contact" className="btn btn-soft btn-sm">
            Contact Us
          </Link>
        </div>
      </section>

      <section className="panel stack-md">
        <p style={{ margin: 0, fontSize: 14.5, color: "var(--ink-secondary)", lineHeight: 1.65 }}>
          <strong>ReSchool</strong> (<span className="mono">reschool.uk</span> —{" "}
          <em>research and review schools</em>) brings every official dataset together in one
          clear, searchable platform. By combining verified Department for Education (DfE)
          statistics, Ofsted inspection outcomes, and workforce data, we empower parents and
          educators across England to make confident, evidence-based decisions.
        </p>

        <div className="stat-grid-3">
          <div className="kpi-cell">
            <div className="kpi-label">England Secondary Schools</div>
            <div className="kpi-val mono">{totalSchools.toLocaleString()}</div>
            <div className="kpi-sub">State-funded &amp; independent profiles</div>
          </div>
          <div className="kpi-cell">
            <div className="kpi-label">Multi-Academy Trusts</div>
            <div className="kpi-val mono">{totalTrusts.toLocaleString()}</div>
            <div className="kpi-sub">Trust-wide academic &amp; staffing rollups</div>
          </div>
          <div className="kpi-cell">
            <div className="kpi-label">Official UK Gov Sources</div>
            <div className="kpi-val mono">10</div>
            <div className="kpi-sub">Unified by official 6-digit URN</div>
          </div>
        </div>
      </section>

      <section className="panel stack-md">
        <h2 className="section-heading">What We Do</h2>
        <p style={{ margin: 0, fontSize: 14, color: "var(--ink-secondary)" }}>
          Using every school&apos;s official Unique Reference Number (URN), we unify fragmented
          public records into easy-to-read school profiles, interactive maps, and side-by-side
          comparison tools:
        </p>

        <div className="profile-grid">
          <div className="kpi-cell" style={{ padding: 16 }}>
            <div
              style={{
                fontWeight: 700,
                fontSize: 15,
                color: "var(--brand-navy)",
                marginBottom: 8,
              }}
            >
              For Parents &amp; Carers
            </div>
            <p style={{ margin: 0, fontSize: 13.5, color: "var(--ink-secondary)", lineHeight: 1.6 }}>
              Look beyond headline exam grades. Compare local secondary schools by Progress 8,
              Attainment 8, GCSE and A-Level results, post-16 destinations, attendance and
              suspension rates, admissions capacity, and Ofsted inspection reports—all
              contextualised against local and national benchmarks.
            </p>
          </div>

          <div className="kpi-cell" style={{ padding: 16 }}>
            <div
              style={{
                fontWeight: 700,
                fontSize: 15,
                color: "var(--brand-navy)",
                marginBottom: 8,
              }}
            >
              For Teachers &amp; School Leaders
            </div>
            <p style={{ margin: 0, fontSize: 13.5, color: "var(--ink-secondary)", lineHeight: 1.6 }}>
              Conduct thorough due diligence before applying or accepting a role. Explore
              pupil-to-teacher ratios, staff sickness and vacancy rates, agency supply spend,
              school financial reserves, and Multi-Academy Trust (MAT) trends across sister
              schools.
            </p>
          </div>
        </div>
      </section>

      <div className="profile-grid">
        <section className="panel stack-md">
          <h2 className="section-heading">Our Data &amp; Methodology</h2>
          <p style={{ margin: 0, fontSize: 13.5, color: "var(--ink-secondary)" }}>
            We believe school data should be transparent, objective, and contextualised:
          </p>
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
              <strong>100% Official Sources:</strong> Our platform is powered by open data
              published under the Open Government Licence v3.0 from Get Information About Schools
              (GIAS), Ofsted Management Information, Explore Education Statistics (EES), and the
              Financial Benchmarking and Insights Tool (FBIT).
            </li>
            <li>
              <strong>Context Over Crude League Tables:</strong> Raw exam scores rarely tell the
              full story. We highlight value-added measures like Progress 8, disadvantaged pupil
              outcomes, statistically similar peer benchmarks, and multi-year trends so you can see
              whether a school is genuinely improving and supporting every learner.
            </li>
            <li>
              <strong>Regularly Synchronised:</strong> Our data pipelines sync daily with official
              school registers and update promptly whenever new Ofsted inspection reports, KS4/KS5
              exam results, or workforce releases are published.
            </li>
          </ul>
          <div>
            <Link
              href="/methodology"
              style={{ color: "var(--brand-navy)", fontWeight: 600, textDecoration: "underline", fontSize: 13.5 }}
            >
              Read our full Ranking Methodology &amp; live ETL Audit Log →
            </Link>
          </div>
        </section>

        <section className="panel stack-md">
          <h2 className="section-heading">Independent &amp; Impartial</h2>
          <p style={{ margin: 0, fontSize: 13.5, color: "var(--ink-secondary)", lineHeight: 1.7 }}>
            <strong>ReSchool</strong> is an independent education data platform. We are not
            affiliated with the Department for Education, Ofsted, the Independent Schools
            Inspectorate (ISI), or any Multi-Academy Trust, and schools cannot pay to alter their
            official performance metrics or inspection summaries.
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
              Get in Touch
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
