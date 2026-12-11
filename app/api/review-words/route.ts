import { NextResponse } from "next/server";
import type { Grades } from "@/lib/grades";
import { loadLog } from "@/lib/log";
import { memoBlocked } from "@/lib/memo";
import { dayOf, dueWords, states } from "@/lib/memory";
import { stubbornQueue } from "@/lib/queue";
import { readData } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [{ ratings, intros, saved, added }, grades] = await Promise.all([loadLog(), readData<Grades>("grades", {})]);
    const due = dueWords(states(ratings, intros), dayOf(Date.now()));
    const meanings = new Map(added.map((word) => [word.word.toLowerCase(), word.meaning]));

    for (const entry of saved) {
      for (const word of entry.lesson.words) {
        const key = word.word.toLowerCase();
        if (word.meaning && !meanings.get(key)) meanings.set(key, word.meaning);
      }
    }
    const queue = due.length < 60 && !memoBlocked() ? await stubbornQueue().catch(() => null) : null;
    const words = new Map<string, { word: string; meaning: string }>();
    for (const item of [...due, ...(queue?.words ?? [])]) {
      const key = item.word.trim().toLowerCase();
      if (!key || words.has(key)) continue;
      words.set(key, { word: item.word, meaning: grades[key]?.m || meanings.get(key) || "" });
      if (words.size === 60) break;
    }
    return NextResponse.json({ ok: true, words: [...words.values()] });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
