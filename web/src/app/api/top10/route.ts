import { NextRequest, NextResponse } from "next/server";
import { queryTop10 } from "@/lib/top10";
import { TOP10_CATEGORY_MAP, type Top10CategoryId } from "@/lib/top10-meta";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const catRaw = (searchParams.get("category") ?? "gcse") as Top10CategoryId;
  const category: Top10CategoryId = catRaw in TOP10_CATEGORY_MAP ? catRaw : "gcse";

  const sectorRaw = searchParams.get("sector") ?? "all";
  const sector =
    sectorRaw === "state" || sectorRaw === "independent" ? sectorRaw : "all";

  const genderRaw = searchParams.get("gender") ?? "all";
  const gender =
    genderRaw === "Girls" || genderRaw === "Boys" || genderRaw === "Mixed"
      ? genderRaw
      : "all";

  const admRaw = searchParams.get("admissions") ?? "all";
  const admissions =
    admRaw === "grammar" || admRaw === "non-selective" || admRaw === "selective"
      ? admRaw
      : "all";

  const region = searchParams.get("region") ?? "all";
  const postcode = searchParams.get("postcode") ?? undefined;
  const radiusRaw = searchParams.get("radius");
  const radiusMiles = radiusRaw ? Number(radiusRaw) : undefined;
  const sendFocus = searchParams.get("sendFocus") === "true";
  const sixthFormOnly = searchParams.get("sixthFormOnly") === "true";
  const reportCardOnly = searchParams.get("reportCardOnly") === "true";

  const result = queryTop10({
    category,
    sector,
    gender,
    admissions,
    region,
    postcode,
    radiusMiles: radiusMiles && !Number.isNaN(radiusMiles) ? radiusMiles : undefined,
    sendFocus,
    sixthFormOnly,
    reportCardOnly,
  });

  return NextResponse.json(result, {
    headers: {
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
