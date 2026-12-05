import type { Metadata } from "next";
import { Top10Client } from "@/components/Top10Client";
import { getRegions } from "@/lib/queries";
import { getSiteUrl, SITE_NAME } from "@/lib/site";
import { queryTop10 } from "@/lib/top10";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Top 10 Secondary Schools in England — GCSE, A-Level, Ofsted & More",
  description:
    "Explore England's Top 10 secondary schools by GCSE Attainment 8, A-Levels, Ofsted Report Cards, Attendance, Lowest Exclusions, Admissions, SEND Inclusion, and Teacher Pay—filterable by girls, boys, grammar, region, or postcode.",
  alternates: {
    canonical: "/top-10",
  },
  openGraph: {
    title: "Top 10 Secondary Schools in England | ReSchool",
    description:
      "12 filterable England secondary school Top 10 leaderboards powered by official DfE and Ofsted datasets.",
    url: "/top-10",
  },
};

export default function Top10Page() {
  const initialData = queryTop10({ category: "gcse" });
  const regions = getRegions();
  const siteUrl = getSiteUrl();

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: "Top 10 Secondary Schools in England",
        url: `${siteUrl}/top-10`,
        description:
          "Filterable Top 10 leaderboards for England secondary schools across GCSE, A-Level, Ofsted Report Cards, Attendance, Exclusions, Admissions, Inclusion, and Teacher Workforce.",
        isPartOf: { "@id": `${siteUrl}/#website` },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: SITE_NAME, item: siteUrl },
          { "@type": "ListItem", position: 2, name: "Top 10", item: `${siteUrl}/top-10` },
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
      <Top10Client initialData={initialData} regions={regions} />
    </>
  );
}
