import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getDataFreshness } from "@/lib/queries";

export async function GET() {
  try {
    const db = getDb();
    const row = db.prepare("SELECT COUNT(*) AS total FROM schools WHERE status = 'Open'").get() as { total: number };
    const freshness = getDataFreshness();
    return NextResponse.json({
      status: "ok",
      openSchools: row.total,
      freshness,
    });
  } catch (err) {
    return NextResponse.json(
      { status: "error", message: err instanceof Error ? err.message : "DB check failed" },
      { status: 500 }
    );
  }
}
