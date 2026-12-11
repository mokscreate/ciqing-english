import { NextResponse } from "next/server";
import { memoBlocked, notepads } from "@/lib/memo";

// 词本列表和每本的单词数。读不到时返回 source: "sample",前端改用示例数据。
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  const blocked = memoBlocked();
  if (blocked) return NextResponse.json({ source: "sample", reason: blocked });
  try {
    const items = (await notepads()).map((n) => ({ id: n.id, name: n.name, count: n.words.length, shape: n.shape }));
    return NextResponse.json({ source: "memo", items });
  } catch (e) {
    return NextResponse.json({ source: "sample", reason: e instanceof Error ? e.message : "network" });
  }
}
