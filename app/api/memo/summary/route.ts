import { NextResponse } from "next/server";
import { memoBlocked, summary } from "@/lib/memo";

// 今日页、顽固词榜和复习页用的墨墨统计。
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  const blocked = memoBlocked();
  if (blocked) return NextResponse.json({ source: "sample", reason: blocked });
  try {
    return NextResponse.json({ source: "memo", ...(await summary()) });
  } catch (e) {
    return NextResponse.json({ source: "sample", reason: e instanceof Error ? e.message : "network" });
  }
}
