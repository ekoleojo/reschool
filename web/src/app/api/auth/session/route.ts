import { NextResponse } from "next/server";
import { getServerSession, isGoogleAuthConfigured } from "@/lib/auth";

export async function GET() {
  const user = await getServerSession();
  return NextResponse.json(
    {
      user,
      googleConfigured: isGoogleAuthConfigured(),
    },
    {
      headers: {
        "Cache-Control": "no-store, private",
      },
    }
  );
}
