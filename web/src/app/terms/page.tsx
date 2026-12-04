import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms of Use & Data Disclaimer",
  description:
    "Terms of use, official UK education data caveats, Open Government Licence v3.0 notices, and disclaimer for SchoolLens England.",
};

export default function TermsPage() {
  return (
    <div className="stack-lg">
      <section className="hero-section">
        <div>
          <h1 className="hero-title">Terms of Use &amp; Data Disclaimer</h1>
          <p className="hero-lead">
            By using SchoolLens England, you agree to these terms covering how official UK
            education statistics are presented and how optional account features may be used.
          </p>
        </div>
        <div className="pill pill-neutral mono">Last updated: December 2026</div>
      </section>

      <div className="callout callout-warning">
        <strong>Informational Decision-Support Only:</strong> SchoolLens England is an independent
        research tool and is not affiliated with the Department for Education (DfE), Ofsted, the
        Independent Schools Inspectorate (ISI), or any Local Authority or Multi-Academy Trust.
      </div>

      <div className="profile-grid">
        <section className="panel stack-md">
          <h2 className="section-heading">1. Admissions &amp; Recruitment Decisions</h2>
          <ul
            style={{
              margin: 0,
              paddingLeft: 18,
              fontSize: 13.5,
              color: "var(--ink-secondary)",
              lineHeight: 1.65,
            }}
          >
            <li>
              <strong>For Parents &amp; Carers:</strong> Always verify current Published Admission
              Numbers (PAN), catchment boundaries, feeder school rules, sibling criteria, and
              application deadlines directly with your Local Authority and the school&apos;s own
              published admissions policy before submitting a Common Application Form (CAF).
            </li>
            <li>
              <strong>For Teachers &amp; Staff:</strong> Workforce pay averages, pupil-teacher
              ratios, supply expenditure, and trust reserves reflect historical statutory returns
              and do not represent an offer of employment or a current salary scale. Confirm pay
              bands, TLR allowances, pension terms, and working conditions directly with the school
              or Multi-Academy Trust.
            </li>
          </ul>
        </section>

        <section className="panel stack-md">
          <h2 className="section-heading">2. Statutory Education Data Caveats</h2>
          <p style={{ margin: 0, fontSize: 13.5, color: "var(--ink-secondary)" }}>
            Official UK datasets contain important statutory limitations that we highlight
            throughout the interface:
          </p>
          <ul
            style={{
              margin: 0,
              paddingLeft: 18,
              fontSize: 13.5,
              color: "var(--ink-secondary)",
              lineHeight: 1.65,
            }}
          >
            <li>
              <strong>Progress 8 Pause (2024/25 &amp; 2025/26):</strong> DfE paused Progress 8
              nationally due to the 2020–2021 KS2 SATs cancellations. Historical 2023/24 Progress 8
              and Statistically Similar Peer comparisons are provided as context only.
            </li>
            <li>
              <strong>Ofsted Report Cards &amp; Legacy Grades:</strong> Schools inspected from
              November 2025 carry multi-area Ofsted Report Cards; older inspections retain legacy
              Education Inspection Framework (EIF) judgements. Independent association schools are
              inspected by ISI rather than Ofsted.
            </li>
            <li>
              <strong>Independent School IGCSEs:</strong> DfE excludes unapproved International
              GCSEs from Attainment 8. Independent schools affected by IGCSE exclusions are flagged
              and rendered as partial profiles.
            </li>
          </ul>
          <p style={{ margin: 0, fontSize: 13, color: "var(--ink-muted)" }}>
            Full ranking formulas and data freshness timestamps are documented on the{" "}
            <Link href="/methodology" style={{ color: "var(--brand-navy)", textDecoration: "underline" }}>
              Methodology page
            </Link>
            .
          </p>
        </section>
      </div>

      <div className="profile-grid">
        <section className="panel stack-md">
          <h2 className="section-heading">3. Open Government Licence &amp; Attribution</h2>
          <p style={{ margin: 0, fontSize: 13.5, color: "var(--ink-secondary)" }}>
            Contains public sector information licensed under the{" "}
            <a
              href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/"
              target="_blank"
              rel="noreferrer"
              style={{ color: "var(--brand-navy)", textDecoration: "underline" }}
            >
              Open Government Licence v3.0
            </a>{" "}
            from the Department for Education (GIAS, Explore Education Statistics, Financial
            Benchmarking &amp; Insights Tool), Ofsted (Management Information &amp; Parent View),
            and the Office for National Statistics (ONSPD).
          </p>
          <p style={{ margin: 0, fontSize: 13.5, color: "var(--ink-secondary)" }}>
            Contains OS data © Crown copyright and database right; contains Royal Mail data © Royal
            Mail copyright and database right; contains National Statistics data © Crown copyright
            and database right.
          </p>
        </section>

        <section className="panel stack-md">
          <h2 className="section-heading">4. Acceptable Use &amp; Service Availability</h2>
          <ul
            style={{
              margin: 0,
              paddingLeft: 18,
              fontSize: 13.5,
              color: "var(--ink-secondary)",
              lineHeight: 1.65,
            }}
          >
            <li>
              You may use SchoolLens England for personal school research, family admissions
              planning, and teacher career due diligence, including printing briefing packs for
              personal use.
            </li>
            <li>
              You must not run automated high-volume scraping, denial-of-service traffic, or
              credential-stuffing requests against the site or its API endpoints.
            </li>
            <li>
              The service is provided &ldquo;as is&rdquo; without warranty of uninterrupted
              availability or freedom from upstream government data publication delays or
              revisions.
            </li>
          </ul>
        </section>
      </div>

      <section className="panel stack-md">
        <h2 className="section-heading">5. Limitation of Liability &amp; Governing Law</h2>
        <p style={{ margin: 0, fontSize: 13.5, color: "var(--ink-secondary)" }}>
          To the fullest extent permitted by law, SchoolLens England and its contributors shall not
          be liable for any indirect, incidental, or consequential loss arising from reliance on
          statistical summaries, ranking weights, or third-party government datasets displayed on
          this site. Nothing in these terms excludes liability that cannot legally be excluded
          under English law. These terms are governed by the laws of England and Wales. See also
          our{" "}
          <Link href="/privacy" style={{ color: "var(--brand-navy)", textDecoration: "underline" }}>
            Privacy Policy
          </Link>
          .
        </p>
      </section>
    </div>
  );
}
