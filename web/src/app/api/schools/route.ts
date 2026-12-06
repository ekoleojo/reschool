import { NextRequest, NextResponse } from "next/server";
import { searchSchoolAutocomplete, searchSchools } from "@/lib/queries";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("mode");
  const q = searchParams.get("q") ?? "";

  if (mode === "autocomplete") {
    const limit = Math.min(50, Math.max(5, Number(searchParams.get("limit")) || 15));
    const options = searchSchoolAutocomplete(q, limit);
    return NextResponse.json(
      { options },
      {
        headers: {
          "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
        },
      }
    );
  }

  const postcode = searchParams.get("postcode") ?? undefined;
  const radiusRaw = searchParams.get("radius");
  const radiusMiles = radiusRaw ? Number(radiusRaw) : undefined;
  const sector = (searchParams.get("sector") as "all" | "state" | "independent") ?? "all";
  const region = searchParams.get("region") ?? "all";
  const excludeSelective = searchParams.get("excludeSelective") === "true";
  const sixthFormOnly = searchParams.get("sixthFormOnly") === "true";
  const topFairOnly = searchParams.get("topFairOnly") === "true";
  const strongSentimentOnly = searchParams.get("strongSentimentOnly") === "true";
  const sort = searchParams.get("sort") === "sentiment" ? "sentiment" : "score";
  const limitRaw = searchParams.get("limit");
  const offsetRaw = searchParams.get("offset");
  const limit = limitRaw ? Math.min(500, Math.max(1, Number(limitRaw))) : 250;
  const offset = offsetRaw ? Math.max(0, Number(offsetRaw)) : 0;

  const result = searchSchools({
    q: q || undefined,
    postcode,
    radiusMiles: radiusMiles && !Number.isNaN(radiusMiles) ? radiusMiles : undefined,
    sector,
    region,
    excludeSelective,
    sixthFormOnly,
    topFairOnly,
    strongSentimentOnly,
    sort,
    limit,
    offset,
  });

  return NextResponse.json(result, {
    headers: {
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
