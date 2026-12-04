import { NextResponse } from "next/server";
import { getAllTrusts } from "@/lib/queries";

export async function GET() {
  const trusts = getAllTrusts();
  return NextResponse.json(
    { trusts },
    {
      headers: {
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      },
    }
  );
}
