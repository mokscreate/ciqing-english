import { NextResponse, type NextRequest } from "next/server";
import { lessons } from "@/lib/history";
import { llmBlocked } from "@/lib/llm";
import { quiz, retell } from "@/lib/reading";
import type { ReadingScore } from "@/lib/scene";
import { updateData } from "@/lib/store";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const fail = (reason: string) => NextResponse.json({ ok: false, reason });

export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const found = (await lessons()).find((x) => x.id === b.id);
  if (!found) return fail("这篇课文没有保存,没法出题。");
  // 记理解题得分不花额度。
  if (b.action === "score") {
    const total = Math.floor(Number(b.total));
    const right = Math.floor(Number(b.right));
    if (!(total > 0 && total <= 10 && right >= 0 && right <= total)) return fail("分数不对。");
    const item: ReadingScore = { lesson: found.id, right, total, at: new Date().toISOString() };
    // 同一篇只记第一次,重做不刷分。
    await updateData<ReadingScore[]>("reading", [], (all) => (all.some((x) => x.lesson === found.id) ? all : [...all, item]));
    return NextResponse.json({ ok: true });
  }
  const blocked = llmBlocked();
  if (blocked) return fail(blocked);
  if (b.action === "retell") {
    const answer = String(b.answer ?? "").trim().slice(0, 2000);
    if (answer.split(/\s+/).length < 8) return fail("再多说几句,至少两三句英文。");
    const r = await retell(found, answer);
    return "error" in r ? fail(r.error) : NextResponse.json({ ok: true, result: r.result });
  }
  const r = await quiz(found);
  return "error" in r ? fail(r.error) : NextResponse.json({ ok: true, questions: r.questions });
}
