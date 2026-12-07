import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

const PRIVATE_PREFIXES = [
  "/api/auth",
  "/api/user",
  "/api/contact",
  "/api/admin",
  "/admin",
  "/signin",
  "/shortlist",
];

const PUBLIC_DATA_PATHS = [
  "/api/schools",
  "/api/top10",
  "/api/trusts",
  "/api/compare",
  "/api/health",
  "/sitemap.xml",
  "/robots.txt",
  "/updates/feed.xml",
];

function matchesPrefix(pathname: string, prefixes: string[]): boolean {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function proxy(request: NextRequest) {
  const response = NextResponse.next();
  const { pathname, searchParams } = request.nextUrl;

  const isReadMethod = request.method === "GET" || request.method === "HEAD";
  const isRscOrPrefetch =
    request.headers.get("rsc") === "1" ||
    request.headers.has("next-router-prefetch") ||
    request.headers.has("next-router-segment-prefetch") ||
    request.headers.has("next-url") ||
    searchParams.has("_rsc");

  // Never edge-cache private/auth routes, non-GET requests, or Next.js RSC payloads
  if (!isReadMethod || matchesPrefix(pathname, PRIVATE_PREFIXES) || isRscOrPrefetch) {
    response.headers.set("CDN-Cache-Control", "no-store");
    response.headers.set("Cloudflare-CDN-Cache-Control", "no-store");
    return response;
  }

  // Public JSON APIs, XML sitemap/RSS feed, and robots.txt
  const isPublicDataEndpoint = matchesPrefix(pathname, PUBLIC_DATA_PATHS);
  const accept = (request.headers.get("accept") || "").toLowerCase();
  const isHtmlDocumentRequest = accept.includes("text/html");

  // For HTML pages, ONLY cache genuine HTML document requests (browsers & search crawlers)
  // so Next.js App Router internal RSC/307 fetches (Accept: */* or text/x-component) never poison HTML cache
  if (!isPublicDataEndpoint && !isHtmlDocumentRequest) {
    response.headers.set("CDN-Cache-Control", "no-store");
    response.headers.set("Cloudflare-CDN-Cache-Control", "no-store");
    return response;
  }

  // 1h edge cache + 24h stale-while-revalidate for ~30ms UK TTFB & zero Cloud Run cold starts
  const edgeCacheHeader = "public, max-age=3600, stale-while-revalidate=86400";
  response.headers.set("CDN-Cache-Control", edgeCacheHeader);
  response.headers.set("Cloudflare-CDN-Cache-Control", edgeCacheHeader);
  return response;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except Next.js immutable static assets & icons
     */
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|opengraph-image).*)",
  ],
};
