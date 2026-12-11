import { NextResponse, type NextRequest } from "next/server";
import { allRecords, beijing, CATEGORIES, categoryOf, memoBlocked, snapshotOf, type Snapshot, type StudyRecord } from "@/lib/memo";
import { readData } from "@/lib/store";
import { lessons } from "@/lib/history";
import { stubbornQueue } from "@/lib/queue";
import { cleanSettings, DEFAULT_SETTINGS } from "@/lib/settings";

export const dynamic = "force-dynamic";

const daysUntil = (r: StudyRecord) => (r.next_study_date ? Math.round((Date.parse(beijing(Date.parse(r.next_study_date))) - Date.parse(beijing(Date.now()))) / 86_400_000) : null);

const BUCKETS: [string, number, number][] = [["现在该复习", -1e9, 0], ["1–3 天后", 1, 3], ["4–7 天后", 4, 7], ["8–30 天后", 8, 30], ["1–6 个月后", 31, 180], ["半年以上", 181, 1e9]];

export async function GET(req: NextRequest) {
  if (memoBlocked()) return NextResponse.json({ ok: false, reason: "还没有连接墨墨,请先在「我的」页填 Token。" });
  try {
    const { items, total, at } = await allRecords();
    const q = req.nextUrl.searchParams;
    const cat = CATEGORIES.find((c) => c === q.get("cat"));
    const find = (q.get("q") ?? "").trim().toLowerCase();
    const matched = items.filter((r) => (!cat || categoryOf(r) === cat) && (!find || r.voc_spelling.toLowerCase().includes(find)));
    // 最该复习的排前面。
    const words = matched
      .map((r) => ({ word: r.voc_spelling, cat: categoryOf(r), times: r.study_count ?? 0, days: daysUntil(r) }))
      .sort((a, b) => (a.days ?? 1e9) - (b.days ?? 1e9) || b.times - a.times)
      .slice(0, Math.min(Math.max(Number(q.get("limit")) || 30, 30), 600));
    const days = items.map(daysUntil);
    const snapshots = await readData<Record<string, Snapshot>>("snapshots", {});
    const ratings = await readData<{ rating: string }[]>("ratings", []);
    const queue = (await stubbornQueue()).words;
    const saved = await lessons();
    const used = new Set(saved.flatMap((l) => l.lesson.words.map((w) => w.word.toLowerCase())));
    const perDay = cleanSettings(await readData("settings", DEFAULT_SETTINGS)).count;
    const done = queue.filter((w) => used.has(w.word.toLowerCase())).length;
    return NextResponse.json({
      practice: { queue: queue.length, done, lessons: saved.length, perDay, days: Math.ceil((queue.length - done) / perDay) },
      ok: true,
      at,
      read: items.length,
      total,
      now: snapshotOf(items),
      buckets: BUCKETS.map(([label, a, b]) => ({ label, count: days.filter((d) => d !== null && d >= a && d <= b).length })),
      history: Object.entries(snapshots).sort().slice(-14).map(([day, s]) => ({ day, ...s })),
      site: ["认识", "模糊", "忘记"].map((x) => ({ label: x, count: ratings.filter((r) => r.rating === x).length })),
      words,
      matched: matched.length,
    });
  } catch {
    return NextResponse.json({ ok: false, reason: "读取墨墨失败,请稍后刷新。" });
  }
}
