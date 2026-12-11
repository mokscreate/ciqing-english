import { NextResponse } from "next/server";
import type { Grades } from "@/lib/grades";
import { gradeMissing } from "@/lib/grading";
import { allRecords, isSticking, memoBlocked } from "@/lib/memo";
import { readData } from "@/lib/store";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  if (memoBlocked()) return NextResponse.json({ ok: false, reason: "还没有连接墨墨,请先在「我的」页填 Token。" });
  try {
    const words = (await allRecords()).items.filter(isSticking).map((r) => ({ word: r.voc_spelling, times: r.study_count ?? 0 })).sort((a, b) => b.times - a.times);
    const grades = await readData<Grades>("grades", {});
    // 有没标过的新顽固词就在后台补上,不让页面等。
    if (words.some((w) => !grades[w.word.toLowerCase()])) gradeMissing(words.map((w) => w.word)).catch(() => {});
    return NextResponse.json({ ok: true, words: words.map((w) => ({ ...w, ...grades[w.word.toLowerCase()] })) });
  } catch {
    return NextResponse.json({ ok: false, reason: "读取墨墨失败,请稍后刷新。" });
  }
}
