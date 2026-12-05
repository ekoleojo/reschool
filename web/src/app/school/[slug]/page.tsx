import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ProfileClient } from "@/components/ProfileClient";
import { getSchoolProfile } from "@/lib/queries";
import { getSiteUrl, SITE_NAME } from "@/lib/site";

export const dynamic = "force-dynamic";

// Deduplicate SQLite lookup between generateMetadata() and SchoolProfilePage() within one request
const getCachedSchoolProfile = cache((slug: string) => getSchoolProfile(slug));

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const school = getCachedSchoolProfile(slug);
  if (!school) {
    return { title: "School Not Found" };
  }
  const canonicalPath = `/school/${school.slug}`;
  const yearTag = school.ks4?.academicYear ?? "2025/26";
  const title = `${school.name} (URN ${school.urn}) — ${yearTag} GCSE, A-Level, Ofsted & Admissions`;

  const highlights: string[] = [];
  if (school.ks4 && !school.ks4.igcseCaveat && school.ks4.attainment8 != null) {
    const delta =
      school.scores.contextualDeltaA8 != null
        ? ` (${school.scores.contextualDeltaA8 >= 0 ? "+" : ""}${school.scores.contextualDeltaA8.toFixed(1)} vs similar peers)`
        : "";
    highlights.push(`${school.ks4.academicYear} Attainment 8: ${school.ks4.attainment8.toFixed(1)}${delta}`);
  }
  if (school.ks5?.alevelAvgGrade) {
    highlights.push(`A-Level avg ${school.ks5.alevelAvgGrade}`);
  }
  if (school.ofsted?.frameworkVersion === "report_card_2025") {
    highlights.push("Ofsted Report Card");
  } else if (school.ofsted?.legacyOverallGrade) {
    highlights.push(`Ofsted: ${school.ofsted.legacyOverallGrade}`);
  } else if (school.ofsted?.frameworkVersion === "isi_2023") {
    highlights.push("ISI inspected");
  }
  if (school.admissions?.firstPrefOfferPct != null) {
    highlights.push(`${school.admissions.entryYear} Year 7 offer rate ${school.admissions.firstPrefOfferPct}%`);
  }
  if (school.workforce?.pupilTeacherRatio != null) {
    highlights.push(`PTR ${school.workforce.pupilTeacherRatio.toFixed(1)}:1`);
  }

  const description =
    highlights.length > 0
      ? `${school.name} (URN ${school.urn}, ${school.laName}): ${highlights.join(", ")}. Official DfE, Ofsted & staffing records decoded on ReSchool.`
      : `Research and review ${school.name} in ${school.laName} (URN ${school.urn}): GCSE & A-Level results, chances of getting in, attendance, Ofsted/ISI inspection, and staffing stability.`;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      title: `${title} | ${SITE_NAME}`,
      description,
      url: canonicalPath,
      type: "article",
    },
    twitter: {
      card: "summary_large_image",
      title: `${school.name} — ${SITE_NAME}`,
      description,
    },
  };
}

export default async function SchoolProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const school = getCachedSchoolProfile(slug);

  if (!school) {
    notFound();
  }

  const siteUrl = getSiteUrl();
  const pageUrl = `${siteUrl}/school/${school.slug}`;

  // Genuine per-school substantive update date (never a blanket daily sync timestamp)
  const latestUpdateIso = school.lastSubstantiveUpdate;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${pageUrl}#webpage`,
        url: pageUrl,
        name: `${school.name} (URN ${school.urn})`,
        dateModified: latestUpdateIso,
        isPartOf: { "@id": `${siteUrl}/#website` },
        about: { "@id": `${pageUrl}#school` },
      },
      {
        "@type": "School",
        "@id": `${pageUrl}#school`,
        name: school.name,
        identifier: school.urn,
        url: pageUrl,
        sameAs:
          school.websiteUrl && !school.websiteUrl.includes(".example.")
            ? [school.websiteUrl]
            : undefined,
        address: {
          "@type": "PostalAddress",
          addressLocality: school.town ?? school.laName,
          addressRegion: school.region,
          postalCode: school.postcode,
          addressCountry: "GB",
        },
        geo:
          school.lat != null && school.lng != null
            ? {
                "@type": "GeoCoordinates",
                latitude: school.lat,
                longitude: school.lng,
              }
            : undefined,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: SITE_NAME, item: siteUrl },
          {
            "@type": "ListItem",
            position: 2,
            name: school.region,
            item: `${siteUrl}/?region=${encodeURIComponent(school.region)}`,
          },
          { "@type": "ListItem", position: 3, name: school.name, item: pageUrl },
        ],
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ProfileClient school={school} />
    </>
  );
}
