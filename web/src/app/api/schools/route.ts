import { NextRequest, NextResponse } from "next/server";
import { searchSchools } from "@/lib/queries";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") ?? undefined;
  const postcode = searchParams.get("postcode") ?? undefined;
  const radiusRaw = searchParams.get("radius");
  const radiusMiles = radiusRaw ? Number(radiusRaw) : undefined;
  const sector = (searchParams.get("sector") as "all" | "state" | "independent") ?? "all";
  const region = searchParams.get("region") ?? "all";
  const excludeSelective = searchParams.get("excludeSelective") === "true";
  const sixthFormOnly = searchParams.get("sixthFormOnly") === "true";

  const result = searchSchools({
    q,
    postcode,
    radiusMiles: radiusMiles && !Number.isNaN(radiusMiles) ? radiusMiles : undefined,
    sector,
    region,
    excludeSelective,
    sixthFormOnly,
  });

  return NextResponse.json(result, {
    headers: {
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
