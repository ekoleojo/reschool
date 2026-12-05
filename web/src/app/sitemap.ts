import type { MetadataRoute } from "next";
import {
  getLatestSyncDate,
  getSitemapSchoolEntries,
  getSitemapTrustUids,
} from "@/lib/queries";
import { getSiteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = getSiteUrl();
  const lastModified = getLatestSyncDate();
  const schools = getSitemapSchoolEntries();
  const trustUids = getSitemapTrustUids();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/`,
      lastModified,
      changeFrequency: "weekly",
      priority: 1.0,
    },
    {
      url: `${baseUrl}/updates`,
      lastModified,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/compare`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/top-10`,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/trusts`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/methodology`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.75,
    },
    {
      url: `${baseUrl}/about`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${baseUrl}/contact`,
      lastModified,
      changeFrequency: "yearly",
      priority: 0.6,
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
    lastModified: new Date(s.lastModified),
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
