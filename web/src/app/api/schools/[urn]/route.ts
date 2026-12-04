import { NextRequest, NextResponse } from "next/server";
import { getSchoolProfile } from "@/lib/queries";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ urn: string }> }
) {
  const { urn } = await context.params;
  const school = getSchoolProfile(urn);
  if (!school) {
    return NextResponse.json({ error: "School not found" }, { status: 404 });
  }
  return NextResponse.json(school, {
    headers: {
      "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
    },
  });
}
