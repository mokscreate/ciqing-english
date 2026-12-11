import { NextResponse, type NextRequest } from "next/server";
import { ACTIVITY_TYPES, dayOf, type Activity } from "@/lib/memory";
import { updateData } from "@/lib/store";

export const dynamic = "force-dynamic";

// 记下「完整做完了一项练习」。同一项同一天只记一次。
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const type = ACTIVITY_TYPES.find((t) => t === b?.type);
  if (!type) return NextResponse.json({ ok: false }, { status: 400 });
  const ref = String(b?.ref ?? "").slice(0, 40);
  const words = (Array.isArray(b?.words) ? b.words : []).map((w) => String(w).slice(0, 40)).slice(0, 60);
  const item: Activity = { type, ref, words, at: new Date().toISOString() };
  try {
    await updateData<Activity[]>("activity", [], (all) => (ref && all.some((a) => a.type === type && a.ref === ref && dayOf(a.at) === dayOf(item.at)) ? all : [...all, item]));
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
