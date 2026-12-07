import type { Metadata } from "next";
import Link from "next/link";
import { ContactClient } from "@/components/ContactClient";
import { CONTACT_EMAILS, getSiteUrl, SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: {
    absolute: "Contact Us | ReSchool — Secondary School Data & Support",
  },
  description:
    "Get in touch with ReSchool for data queries, school profile updates, press enquiries, or partnership opportunities across England's secondary schools.",
  alternates: {
    canonical: "/contact",
  },
  openGraph: {
    title: "Contact Us | ReSchool — Secondary School Data & Support",
    description:
      "Get in touch with ReSchool for data queries, school profile updates, press enquiries, or partnership opportunities across England's secondary schools.",
    url: "/contact",
  },
};

export default function ContactPage() {
  const siteUrl = getSiteUrl();

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ContactPage",
        name: "Contact ReSchool",
        url: `${siteUrl}/contact`,
        description:
          "Get in touch with ReSchool for data queries, school profile updates, press enquiries, or partnership opportunities across England's secondary schools.",
        isPartOf: { "@id": `${siteUrl}/#website` },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: SITE_NAME, item: siteUrl },
          { "@type": "ListItem", position: 2, name: "Contact Us", item: `${siteUrl}/contact` },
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
          <h1 className="hero-title">Contact ReSchool</h1>
          <p className="hero-lead">
            Have a question about a secondary school&apos;s profile, spotted a data discrepancy, or
            want to collaborate on education research? We would love to hear from you.
          </p>
        </div>
        <div className="pill pill-navy">Typical response: 1–2 working days</div>
      </section>

      <div className="profile-grid">
        <section className="panel stack-md">
          <h2 className="section-heading">Send Us a Message</h2>
          <ContactClient />
        </section>

        <div className="stack-lg">
          <section className="panel stack-md">
            <h2 className="section-heading">Get in Touch Directly</h2>
            <div className="stack-md">
              <div className="kpi-cell" style={{ padding: 13 }}>
                <div className="kpi-label">General &amp; Support Enquiries</div>
                <div style={{ marginTop: 4, fontWeight: 700, fontSize: 14.5 }}>
                  <a
                    href={`mailto:${CONTACT_EMAILS.contact}`}
                    className="mono"
                    style={{ color: "var(--brand-navy)", textDecoration: "underline" }}
                  >
                    {CONTACT_EMAILS.contact}
                  </a>
                </div>
              </div>

              <div className="kpi-cell" style={{ padding: 13 }}>
                <div className="kpi-label">Data Corrections &amp; School Updates</div>
                <div style={{ marginTop: 4, fontWeight: 700, fontSize: 14.5 }}>
                  <a
                    href={`mailto:${CONTACT_EMAILS.data}`}
                    className="mono"
                    style={{ color: "var(--brand-navy)", textDecoration: "underline" }}
                  >
                    {CONTACT_EMAILS.data}
                  </a>
                </div>
                <div className="kpi-sub">
                  Please include the school&apos;s 6-digit URN so we can investigate quickly.
                </div>
              </div>

              <div className="kpi-cell" style={{ padding: 13 }}>
                <div className="kpi-label">Press &amp; Partnerships</div>
                <div style={{ marginTop: 4, fontWeight: 700, fontSize: 14.5 }}>
                  <a
                    href={`mailto:${CONTACT_EMAILS.press}`}
                    className="mono"
                    style={{ color: "var(--brand-navy)", textDecoration: "underline" }}
                  >
                    {CONTACT_EMAILS.press}
                  </a>
                </div>
              </div>
            </div>
            <p style={{ margin: 0, fontSize: 13, color: "var(--ink-muted)" }}>
              We aim to respond to all messages within 1–2 working days.
            </p>
          </section>

          <section className="panel stack-md">
            <h2 className="section-heading">A Quick Note on Official School Records</h2>
            <div className="callout callout-info" style={{ fontSize: 13 }}>
              Because <strong>ReSchool</strong> mirrors official government datasets, any error in
              a school&apos;s statutory details (such as headteacher name, capacity, or age range)
              must first be updated by the school in the DfE&apos;s{" "}
              <a
                href="https://get-information-schools.service.gov.uk/"
                target="_blank"
                rel="noreferrer"
                style={{ textDecoration: "underline" }}
              >
                Get Information About Schools (GIAS) ↗
              </a>{" "}
              portal. Once updated on GIAS, our system automatically reflects the change within 24
              hours.
            </div>
          </section>
        </div>
      </div>

      <section className="panel stack-md">
        <h2 className="section-heading">How Can We Help?</h2>
        <div className="stat-grid-2">
          <div className="kpi-cell" style={{ padding: 15 }}>
            <div style={{ fontWeight: 700, fontSize: 14, color: "var(--brand-navy)", marginBottom: 6 }}>
              General &amp; Parent Enquiries
            </div>
            <p style={{ margin: 0, fontSize: 13, color: "var(--ink-secondary)", lineHeight: 1.6 }}>
              Questions about how to use our school comparison tools, postcode catchment radius
              search, or understanding metrics like Progress 8 and Ofsted report cards.
            </p>
          </div>

          <div className="kpi-cell" style={{ padding: 15 }}>
            <div style={{ fontWeight: 700, fontSize: 14, color: "var(--brand-navy)", marginBottom: 6 }}>
              For Schools &amp; Multi-Academy Trusts
            </div>
            <p style={{ margin: 0, fontSize: 13, color: "var(--ink-secondary)", lineHeight: 1.6 }}>
              While statutory performance, attendance, and Ofsted figures are sourced directly from
              official DfE and Ofsted registers, school leaders can contact us to update
              non-statutory links (such as open evening dates, prospectus URLs, or admissions
              policy pages).
            </p>
          </div>

          <div className="kpi-cell" style={{ padding: 15 }}>
            <div style={{ fontWeight: 700, fontSize: 14, color: "var(--brand-navy)", marginBottom: 6 }}>
              For Teachers &amp; Unions
            </div>
            <p style={{ margin: 0, fontSize: 13, color: "var(--ink-secondary)", lineHeight: 1.6 }}>
              Feedback on our workforce, finance, and MAT benchmarking tools, or suggestions for
              new recruitment due-diligence metrics.
            </p>
          </div>

          <div className="kpi-cell" style={{ padding: 15 }}>
            <div style={{ fontWeight: 700, fontSize: 14, color: "var(--brand-navy)", marginBottom: 6 }}>
              Press, Research &amp; Partnerships
            </div>
            <p style={{ margin: 0, fontSize: 13, color: "var(--ink-secondary)", lineHeight: 1.6 }}>
              Media requests, local authority admissions data sharing, or custom education data
              analysis. See also our{" "}
              <Link href="/about" style={{ color: "var(--brand-navy)", textDecoration: "underline" }}>
                About Us
              </Link>{" "}
              and{" "}
              <Link href="/methodology" style={{ color: "var(--brand-navy)", textDecoration: "underline" }}>
                Methodology
              </Link>{" "}
              pages.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
