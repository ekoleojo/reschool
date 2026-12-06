import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

const PRIVATE_PREFIXES = [
  "/api/auth",
  "/api/user",
  "/api/contact",
  "/signin",
  "/shortlist",
];

function isPrivatePath(pathname: string): boolean {
  return PRIVATE_PREFIXES.some(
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
    searchParams.has("_rsc");

  // Never edge-cache private/auth routes, non-GET requests, or Next.js RSC payloads
  // (Prevents Cloudflare Free plan from serving raw RSC payloads to direct HTML visits)
  if (!isReadMethod || isPrivatePath(pathname) || isRscOrPrefetch) {
    response.headers.set("CDN-Cache-Control", "no-store");
    response.headers.set("Cloudflare-CDN-Cache-Control", "no-store");
    return response;
  }

  // Public read-only HTML pages, XML feeds, sitemaps, and public school/trust APIs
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
