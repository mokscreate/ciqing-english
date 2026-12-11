import { NextResponse, type NextRequest } from "next/server";
import { sentences } from "@/lib/cards";
import type { Grades } from "@/lib/grades";
import { loadLog } from "@/lib/log";
import { memoBlocked } from "@/lib/memo";
import { dayOf, dueWords, isHard, modeOf, PACE, states, type Mode } from "@/lib/memory";
import { stubbornQueue } from "@/lib/queue";
import { cleanSettings, DEFAULT_SETTINGS } from "@/lib/settings";
import { readData } from "@/lib/store";

// 组一轮复习:先到期的词,不够再从顽固词队列里补新词。
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export type Card = { word: string; meaning: string; en: string; zh: string; from: string; mode: Mode; box: number; fresh: boolean; hard: boolean };

const ROUND = 15;

export async function GET(req: NextRequest) {
  try {
    const me = cleanSettings(await readData("settings", DEFAULT_SETTINGS).catch(() => DEFAULT_SETTINGS));
    const { ratings, intros, saved } = await loadLog();
    const today = dayOf(Date.now());
    const map = states(ratings, intros);
    const due = dueWords(map, today);
    const reviewed = new Set(ratings.filter((r) => r.from === "review" && dayOf(r.at) === today).map((r) => r.word.toLowerCase())).size;
    const left = Math.max(PACE[me.pace].review - reviewed, 0);
    // 今天的量完成后还想继续,就按一轮来。
    const room = req.nextUrl.searchParams.has("more") || !left ? ROUND : Math.min(left, ROUND);
    const picked = due.slice(0, room).map((s) => ({ word: s.word, box: s.box, fresh: false, hard: isHard(s) }));
    if (picked.length < Math.min(room, 10) && !memoBlocked()) {
      const queue = await stubbornQueue().catch(() => null);
      const unseen = (queue?.words ?? []).filter((w) => !map.has(w.word.toLowerCase()));
      picked.push(...unseen.slice(0, Math.min(room, 10) - picked.length).map((w) => ({ word: w.word, box: 0, fresh: true, hard: false })));
    }
    const found = await sentences(picked, saved);
    const grades = await readData<Grades>("grades", {});
    const cards: Card[] = picked.flatMap((p) => {
      const s = found.get(p.word.toLowerCase());
      if (!s) return [];
      return [{ ...p, mode: modeOf(p.box), en: s.en, zh: s.zh, from: s.from, meaning: s.meaning || grades[p.word.toLowerCase()]?.m || "" }];
    });
    if (picked.length && !cards.length) return NextResponse.json({ ok: false, reason: "例句没有生成出来,请稍后刷新。" });
    return NextResponse.json({ ok: true, cards, due: due.length, reviewed, target: PACE[me.pace].review });
  } catch {
    return NextResponse.json({ ok: false, reason: "复习内容没有读出来,请刷新。" });
  }
}
