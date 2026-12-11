import { NextResponse, type NextRequest } from "next/server";
import { stubbornQueue } from "@/lib/queue";
import { GRADES } from "@/lib/grades";
import { allRecords, isSticking, memoBlocked, notepads, type StudyRecord } from "@/lib/memo";

// 按语境页勾选的范围,从墨墨里抽出这次要练的单词。
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Spec = { ids?: string[]; proIds?: string[]; daily?: boolean; sticking?: boolean; due?: boolean; count?: number; prio?: boolean; skip?: boolean; freq?: string[] };

const fail = (reason: string) => NextResponse.json({ ok: false, reason });
const has = (r: StudyRecord, tag: string) => ([] as string[]).concat(r.tags ?? []).includes(tag);
const key = (w: string) => w.toLowerCase();

function shuffle<T>(a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export async function POST(req: NextRequest) {
  if (memoBlocked()) return fail("还没有连接墨墨,这次练的是示例词。");
  const s = (await req.json().catch(() => ({}))) as Spec;
  const count = Math.min(Math.max(Number(s.count) || 10, 3), 20);
  try {
    const books = await notepads();
    const all = (await allRecords()).items;
    const sticking = all.filter(isSticking);
    const due = all.filter((r) => r.next_study_date && Date.parse(r.next_study_date) <= Date.now());
    const info = new Map(all.map((r) => [key(r.voc_spelling), r]));

    const pool = new Map<string, string>();
    const add = (w: string) => pool.set(key(w), w);
    books.filter((b) => s.ids?.includes(b.id)).forEach((b) => b.words.forEach(add));
    if (s.sticking) sticking.forEach((r) => add(r.voc_spelling));
    if (s.due) due.forEach((r) => add(r.voc_spelling));
    // 日常词:背词记录里有、但不在任何专业词本里的词。
    if (s.daily) {
      const pro = new Set(books.filter((b) => s.proIds?.includes(b.id)).flatMap((b) => b.words.map(key)));
      all.filter((r) => !pro.has(key(r.voc_spelling))).forEach((r) => add(r.voc_spelling));
    }

    // 顽固词只取选中的词频档,按高、中、低的顺序排队。
    const queue = await stubbornQueue(Array.isArray(s.freq) ? GRADES.filter((g) => s.freq!.includes(g)) : undefined);
    const rank = new Map(queue.words.map((w, i) => [key(w.word), i]));
    queue.setAside.forEach((k) => pool.delete(k));
    let list = shuffle([...pool.entries()]);
    if (s.skip) list = list.filter(([k]) => !(info.get(k) && has(info.get(k)!, "WELL_FAMILIAR")));
    // 优先顽固词时,按队列顺序从高频开始;其余仍随机。
    if (s.prio) list.sort((a, b) => (rank.get(a[0]) ?? 1e9) - (rank.get(b[0]) ?? 1e9));
    if (!list.length) return fail("勾选的范围里没有读到单词,这次练的是示例词。");
    const words = list.slice(0, count).map(([k, w]) => ({ word: w, times: info.get(k)?.study_count }));
    return NextResponse.json({ ok: true, words, pool: list.length });
  } catch (e) {
    const m = e instanceof Error ? e.message : "";
    return fail(m === "http-401" ? "墨墨 Token 不对或已过期,这次练的是示例词。" : m === "http-429" ? "读墨墨太频繁了,过一分钟再试。这次练的是示例词。" : "读取墨墨失败,这次练的是示例词。");
  }
}
