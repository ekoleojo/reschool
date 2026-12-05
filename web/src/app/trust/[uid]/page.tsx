import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ContextualDeltaBadge, InspectionBadge } from "@/components/SchoolBadges";
import { getTrustByUid } from "@/lib/queries";
import { ENGLAND_BENCHMARKS } from "@/lib/scoring";
import { getSiteUrl, SITE_NAME } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ uid: string }>;
}): Promise<Metadata> {
  const { uid } = await params;
  const trust = getTrustByUid(uid);
  if (!trust) return { title: "Trust Not Found" };
  const canonicalPath = `/trust/${encodeURIComponent(trust.trustUid)}`;
  const title = `${trust.trustName} (${trust.trustUid}) — MAT Performance & Workforce Report`;
  const description = `Trust-wide secondary school performance, Ofsted outcomes, teacher pay, PTR, and school comparisons for ${trust.trustName} (${trust.schoolCount} schools) on ${SITE_NAME}.`;
  return {
    title,
    description,
    alternates: { canonical: canonicalPath },
    openGraph: {
      title: `${title} | ${SITE_NAME}`,
      description,
      url: canonicalPath,
    },
    twitter: {
      card: "summary_large_image",
      title: `${trust.trustName} — ${SITE_NAME}`,
      description,
    },
  };
}

export default async function TrustDetailPage({
  params,
}: {
  params: Promise<{ uid: string }>;
}) {
  const { uid } = await params;
  const trust = getTrustByUid(uid);
  if (!trust) notFound();

  const siteUrl = getSiteUrl();
  const pageUrl = `${siteUrl}/trust/${encodeURIComponent(trust.trustUid)}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "EducationalOrganization",
        name: trust.trustName,
        identifier: trust.trustUid,
        url: pageUrl,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: SITE_NAME, item: siteUrl },
          { "@type": "ListItem", position: 2, name: "Multi-Academy Trusts", item: `${siteUrl}/trusts` },
          { "@type": "ListItem", position: 3, name: trust.trustName, item: pageUrl },
        ],
      },
    ],
  };

  const reserveSign =
    trust.totalRevenueReserveGbp != null && trust.totalRevenueReserveGbp >= 0 ? "+" : "-";
  const deficit = trust.totalRevenueReserveGbp != null && trust.totalRevenueReserveGbp < 0;
  const highSupply = trust.avgSupplySpendPerPupil != null && trust.avgSupplySpendPerPupil > 200;

  return (
    <div className="stack-lg">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13 }}>
        <Link href="/trusts" style={{ color: "var(--brand-navy)", fontWeight: 600 }}>
          ← All Multi-Academy Trusts
        </Link>
        {trust.schools.length > 1 && (
          <Link
            href={`/compare?urns=${trust.schools
              .slice(0, 4)
              .map((s) => s.urn)
              .join(",")}`}
            className="btn btn-primary btn-sm"
          >
            Compare All Member Schools →
          </Link>
        )}
      </div>

      {/* TRUST HERO */}
      <section className="panel stack-md">
        <div>
          <div className="school-title-row">
            <h1 className="serif" style={{ margin: 0, fontSize: "clamp(22px, 3vw, 30px)" }}>
              {trust.trustName}
            </h1>
            <span className="pill pill-neutral mono">Trust UID {trust.trustUid}</span>
            <span className="pill pill-navy">
              {trust.schoolCount} Secondary {trust.schoolCount === 1 ? "School" : "Schools"}
            </span>
          </div>
          <p className="school-subline" style={{ marginTop: 8 }}>
            {trust.totalPupils.toLocaleString()} secondary pupils across {trust.regions.join(", ")} ·{" "}
            {trust.totalLiveVacancies} live GOV.UK Teaching Vacancies
          </p>
        </div>

        <div className="kpi-strip" style={{ marginTop: 4 }}>
          <div className="kpi-cell">
            <div className="kpi-label">Trust Avg Attainment 8</div>
            <div className="kpi-val mono">
              {trust.avgAttainment8 != null ? trust.avgAttainment8.toFixed(1) : "N/A"}
            </div>
            <div className="kpi-sub">Eng avg: {ENGLAND_BENCHMARKS.attainment8}</div>
          </div>
          <div className="kpi-cell">
            <div className="kpi-label">Avg Peer Delta / Attendance</div>
            <div className="kpi-val mono">
              {trust.avgContextualDelta != null
                ? `${trust.avgContextualDelta >= 0 ? "+" : ""}${trust.avgContextualDelta.toFixed(1)}`
                : "N/A"}
            </div>
            <div className="kpi-sub">
              Attendance: {trust.avgAttendancePct != null ? `${trust.avgAttendancePct}%` : "N/A"}
            </div>
          </div>
          <div className="kpi-cell">
            <div className="kpi-label">Mean Teacher Salary / PTR</div>
            <div className="kpi-val mono">
              {trust.avgTeacherSalary != null
                ? `£${(trust.avgTeacherSalary / 1000).toFixed(1)}k`
                : "N/A"}
            </div>
            <div className="kpi-sub">
              Avg PTR: {trust.avgPtr != null ? `${trust.avgPtr} : 1` : "N/A"}
            </div>
          </div>
          <div className="kpi-cell">
            <div className="kpi-label">Avg Supply Spend / Reserves</div>
            <div className={`kpi-val mono ${highSupply || deficit ? "warn" : "good"}`}>
              {trust.avgSupplySpendPerPupil != null
                ? `£${trust.avgSupplySpendPerPupil}/pupil`
                : "N/A"}
            </div>
            <div className="kpi-sub">
              Combined Reserves:{" "}
              {trust.totalRevenueReserveGbp != null
                ? `${reserveSign}£${Math.abs(Math.round(trust.totalRevenueReserveGbp / 1000))}k`
                : "N/A"}
            </div>
          </div>
        </div>
      </section>

      {/* MEMBER SCHOOLS */}
      <section className="stack-md">
        <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>
          Member Secondary Schools ({trust.schools.length})
        </h2>
        {trust.schools.map((s) => (
          <article key={s.urn} className="school-card">
            <div className="school-card-top">
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="school-title-row">
                  <Link href={`/school/${s.slug}`} className="school-name">
                    {s.name}
                  </Link>
                  <span className="mono" style={{ fontSize: 12, color: "var(--ink-muted)" }}>
                    URN {s.urn}
                  </span>
                </div>
                <p className="school-subline">
                  {s.schoolType} · {s.admissionsPolicy} · {s.laName} ({s.postcode}) ·{" "}
                  {s.roll?.toLocaleString() ?? "—"} pupils
                </p>
                <div className="badge-row">
                  <InspectionBadge ofsted={s.ofsted} />
                  <ContextualDeltaBadge delta={s.scores.contextualDeltaA8} />
                </div>
              </div>
              <Link href={`/school/${s.slug}`} className="btn btn-soft btn-sm">
                View School Profile →
              </Link>
            </div>

            <div className="kpi-strip">
              <div className="kpi-cell">
                <div className="kpi-label">Attainment 8</div>
                <div className="kpi-val mono">{s.ks4?.attainment8?.toFixed(1) ?? "N/A"}</div>
                <div className="kpi-sub">Eng &amp; Maths 5+: {s.ks4?.engMaths5Plus ?? "—"}%</div>
              </div>
              <div className="kpi-cell">
                <div className="kpi-label">Attendance / Suspensions</div>
                <div className="kpi-val mono">{s.attendance?.overallAttendancePct ?? "—"}%</div>
                <div className="kpi-sub">Suspensions: {s.attendance?.suspensionRate ?? "—"}%</div>
              </div>
              <div className="kpi-cell">
                <div className="kpi-label">Mean Salary / PTR</div>
                <div className="kpi-val mono">
                  {s.workforce?.meanTeacherSalary
                    ? `£${(s.workforce.meanTeacherSalary / 1000).toFixed(1)}k`
                    : "N/A"}
                </div>
                <div className="kpi-sub">PTR: {s.workforce?.pupilTeacherRatio ?? "—"} : 1</div>
              </div>
              <div className="kpi-cell">
                <div className="kpi-label">Supply Spend / Vacancies</div>
                <div className="kpi-val mono">
                  {s.finance?.supplySpendPerPupil != null
                    ? `£${s.finance.supplySpendPerPupil}`
                    : "N/A"}
                </div>
                <div className="kpi-sub">
                  {s.workforce?.liveVacanciesCount ?? 0} live vacancies
                </div>
              </div>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
