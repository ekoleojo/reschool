import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProfileClient } from "@/components/ProfileClient";
import { getSchoolProfile } from "@/lib/queries";
import { getSiteUrl, SITE_NAME } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const school = getSchoolProfile(slug);
  if (!school) {
    return { title: "School Not Found" };
  }
  const canonicalPath = `/school/${school.slug}`;
  const title = `${school.name} (URN ${school.urn}) — GCSE, A-Level, Ofsted & Admissions`;
  const description = `Research and review ${school.name} in ${school.laName} (URN ${school.urn}): Attainment 8, A-Level results, admissions oversubscription, attendance, Ofsted/ISI inspection, and teacher workforce metrics.`;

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
  const school = getSchoolProfile(slug);

  if (!school) {
    notFound();
  }

  const siteUrl = getSiteUrl();
  const pageUrl = `${siteUrl}/school/${school.slug}`;

  const latestUpdateIso = school.officialUpdates[0]?.sortKey ?? "2026-12-04";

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
