import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import {
  readUserShortlist,
  validateShortlistPayload,
  writeUserShortlist,
} from "@/lib/userStore";

export async function GET() {
  const user = await getServerSession();
  if (!user) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }
  try {
    const shortlist = await readUserShortlist(user.sub);
    return NextResponse.json(
      { shortlist },
      { headers: { "Cache-Control": "no-store, private" } }
    );
  } catch (err) {
    console.error("Failed to read user shortlist:", err);
    return NextResponse.json(
      { error: "Could not load synced shortlist" },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  const user = await getServerSession();
  if (!user) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }
  try {
    const body = (await request.json()) as { shortlist?: unknown };
    const validated = validateShortlistPayload(body.shortlist);
    await writeUserShortlist(user.sub, validated);
    return NextResponse.json({ ok: true, count: validated.length });
  } catch (err) {
    console.error("Failed to save user shortlist:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid shortlist payload" },
      { status: 400 }
    );
  }
}
