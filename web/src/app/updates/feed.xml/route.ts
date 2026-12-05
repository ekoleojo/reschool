import { NextResponse } from "next/server";
import { getSiteUpdatesHubData } from "@/lib/queries";
import { getSiteUrl, SITE_NAME } from "@/lib/site";

export const dynamic = "force-dynamic";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function toRfc822(isoOrDate: string): string {
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return new Date().toUTCString();
  return d.toUTCString();
}

export async function GET() {
  const hub = getSiteUpdatesHubData();
  const siteUrl = getSiteUrl();

  const items: Array<{
    title: string;
    link: string;
    guid: string;
    pubDate: string;
    category: string;
    description: string;
  }> = [];

  for (const rc of hub.recentReportCards.slice(0, 20)) {
    const link = `${siteUrl}/school/${rc.slug}`;
    items.push({
      title: `Ofsted Report Card published: ${rc.name} (${rc.laName})`,
      link,
      guid: `ofsted-rc-${rc.urn}-${rc.inspectionIso}`,
      pubDate: toRfc822(rc.inspectionIso),
      category: "Ofsted Report Card",
      description: `${rc.name} (URN ${rc.urn}, ${rc.laName}, ${rc.region}) was inspected on ${rc.inspectionDate} under Ofsted's multi-area Report Card framework${
        rc.safeguardingMet === true ? " (Safeguarding Met)" : ""
      }.`,
    });
  }

  for (const vac of hub.activeVacancySchools.slice(0, 10)) {
    const link = `${siteUrl}/school/${vac.slug}`;
    items.push({
      title: `${vac.liveVacanciesCount} teaching ${
        vac.liveVacanciesCount === 1 ? "vacancy" : "vacancies"
      } recorded: ${vac.name} (${vac.laName})`,
      link,
      guid: `vacancies-${vac.urn}-${vac.liveVacanciesCount}`,
      pubDate: toRfc822("2026-11-12"),
      category: "Teaching Vacancies",
      description: `${vac.name} (URN ${vac.urn}, ${vac.laName}) has ${vac.liveVacanciesCount} recorded teaching vacancies in the latest DfE Workforce release.`,
    });
  }

  for (const rel of hub.nationalReleases) {
    items.push({
      title: `Official UK Gov dataset updated: ${rel.label}`,
      link: `${siteUrl}/methodology`,
      guid: `release-${rel.sourceKey}-${rel.lastSyncedAt.slice(0, 10)}`,
      pubDate: toRfc822(rel.lastSyncedAt),
      category: "DfE / Ofsted Release",
      description: `${rel.label} synced with active snapshot: ${rel.snapshotLabel}.`,
    });
  }

  const xmlItems = items
    .map(
      (it) => `    <item>
      <title>${escapeXml(it.title)}</title>
      <link>${escapeXml(it.link)}</link>
      <guid isPermaLink="false">${escapeXml(it.guid)}</guid>
      <pubDate>${escapeXml(it.pubDate)}</pubDate>
      <category>${escapeXml(it.category)}</category>
      <description>${escapeXml(it.description)}</description>
    </item>`
    )
    .join("\n");

  const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(`${SITE_NAME} — Latest England Secondary School Updates`)}</title>
    <link>${escapeXml(`${siteUrl}/updates`)}</link>
    <atom:link href="${escapeXml(`${siteUrl}/updates/feed.xml`)}" rel="self" type="application/rss+xml" />
    <description>${escapeXml(
      "Automated feed of official Ofsted Report Card inspections, DfE GCSE & A-Level releases, Year 7 admissions updates, and teaching vacancies across England's secondary schools."
    )}</description>
    <language>en-gb</language>
    <lastBuildDate>${escapeXml(toRfc822(hub.generatedAt))}</lastBuildDate>
${xmlItems}
  </channel>
</rss>
`;

  return new NextResponse(rss, {
    status: 200,
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
