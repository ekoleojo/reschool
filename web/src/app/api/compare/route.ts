import { NextRequest, NextResponse } from "next/server";
import { getSchoolsByUrns } from "@/lib/queries";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const urnsParam = searchParams.get("urns") ?? "";
  const urns = urnsParam.split(",").filter(Boolean);
  const schools = getSchoolsByUrns(urns);

  return NextResponse.json(
    { schools },
    {
      headers: {
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      },
    }
  );
}
