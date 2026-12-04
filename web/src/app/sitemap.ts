import type { MetadataRoute } from "next";
import {
  getLatestSyncDate,
  getSitemapSchoolSlugs,
  getSitemapTrustUids,
} from "@/lib/queries";

export const dynamic = "force-dynamic";

function getBaseUrl(): string {
  const raw = process.env.APP_URL?.trim();
  if (raw && /^https?:\/\//i.test(raw)) {
    return raw.replace(/\/+$/, "");
  }
  return "https://schoollens.co.uk";
}

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = getBaseUrl();
  const lastModified = getLatestSyncDate();
  const schools = getSitemapSchoolSlugs();
  const trustUids = getSitemapTrustUids();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/`,
      lastModified,
      changeFrequency: "weekly",
      priority: 1.0,
    },
    {
      url: `${baseUrl}/trusts`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/compare`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${baseUrl}/methodology`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${baseUrl}/privacy`,
      lastModified,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${baseUrl}/terms`,
      lastModified,
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];

  const schoolRoutes: MetadataRoute.Sitemap = schools.map((s) => ({
    url: `${baseUrl}/school/${s.slug}`,
    lastModified,
    changeFrequency: "monthly",
    priority: 0.9,
  }));

  const trustRoutes: MetadataRoute.Sitemap = trustUids.map((uid) => ({
    url: `${baseUrl}/trust/${encodeURIComponent(uid)}`,
    lastModified,
    changeFrequency: "monthly",
    priority: 0.75,
  }));

  return [...staticRoutes, ...trustRoutes, ...schoolRoutes];
}
