import { NextResponse, type NextRequest } from "next/server";
import { BOOKS, download, matcher, sections, wordCount } from "@/lib/books";
import { lessons, saveLesson } from "@/lib/history";
import { llmBlocked } from "@/lib/llm";
import { memoBlocked } from "@/lib/memo";
import { poolSize, rewrite } from "@/lib/rewrite";
import { stubbornQueue } from "@/lib/queue";
import { KIND_NAME, type BookKind, type Lesson, type Oral } from "@/lib/scene";
import { cleanSettings, DEFAULT_SETTINGS, SWAPS, type Swap } from "@/lib/settings";
import { readData, updateData } from "@/lib/store";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// 每本书单独记:哪一节生成过哪篇课文。生成过的节不再重写。
// 顶层的 lesson 是分两种读法之前生成的旧版课文,保留可看。
type Part = { lesson: string; words: string[] };
type Entry = Partial<Part> & { novel?: Part; drama?: Part };
type Progress = Record<string, Record<string, Entry>>;
const used = (e: Entry) => [...(e.words ?? []), ...(e.novel?.words ?? []), ...(e.drama?.words ?? [])];

type Result = { ok: boolean; reason?: string; lesson?: string };
const fail = (reason: string): Result => ({ ok: false, reason });

export async function GET() {
  const progress = await readData<Progress>("books-progress", {});
  const queue = memoBlocked() ? null : await stubbornQueue().catch(() => null);
  const books = await Promise.all(
    BOOKS.map(async (b) => {
      const parts = await sections(b.id);
      const entries = Object.entries(progress[b.id] ?? {}).map(([i, v]) => ({ index: Number(i), ...v })).sort((a, x) => a.index - x.index);
      const list = (k: BookKind) => entries.flatMap((e) => (e[k] ? [{ index: e.index, lesson: e[k]!.lesson }] : []));
      const novel = list("novel");
      const drama = list("drama");
      const old = entries.flatMap((e) => (e.lesson ? [{ index: e.index, lesson: e.lesson }] : []));
      const waiting = novel.find((n) => !drama.some((d) => d.index === n.index));
      const info = { ...b, parts: parts?.length ?? 0, words: parts ? wordCount(parts.join(" ")) : 0, novel, drama, old, next: novel.length ? novel[novel.length - 1].index + 1 : 0, nextDrama: waiting ? waiting.index : -1, covered: 0, practised: 0 };
      if (parts && queue) {
        const has = matcher(parts.join("\n"));
        info.covered = queue.words.filter((w) => has(w.word)).length;
        const done = new Set(entries.flatMap(used).map((w) => w.toLowerCase()));
        info.practised = queue.words.filter((w) => done.has(w.word.toLowerCase())).length;
      }
      return info;
    })
  );
  return NextResponse.json({ ok: true, books, stubborn: queue?.words.length ?? 0 });
}

const opening = new Map<string, Promise<Result>>();

export async function POST(req: NextRequest) {
  if (process.env.VERCEL) return NextResponse.json(fail("名著目前只在本机版本可用。"));
  const body = (await req.json().catch(() => ({}))) as { action?: string; id?: string; index?: number; kind?: string; swap?: string };
  const book = BOOKS.find((b) => b.id === body.id);
  if (!book) return NextResponse.json(fail("没有这本书。"));
  if (body.action === "add") {
    try {
      await download(book.id);
      return NextResponse.json({ ok: true });
    } catch {
      return NextResponse.json(fail("原文没有下载成功,请检查网络后重试。"));
    }
  }
  const index = Math.floor(Number(body.index));
  const kind: BookKind = body.kind === "drama" ? "drama" : "novel";
  const swap = SWAPS.find((w) => w === body.swap) ?? cleanSettings(await readData("settings", DEFAULT_SETTINGS).catch(() => DEFAULT_SETTINGS)).swap;
  const key = `${book.id}:${index}:${kind}`;
  // 同一节正在生成时,重复点击共用一次结果,不重复花额度。
  const job = opening.get(key) ?? open(book, index, kind, swap).catch(() => fail("改写没有成功,请重试。")).finally(() => opening.delete(key));
  opening.set(key, job);
  return NextResponse.json(await job);
}

async function open(book: (typeof BOOKS)[number], index: number, kind: BookKind, swap: Swap): Promise<Result> {
  const parts = await sections(book.id);
  if (!parts || !(index >= 0 && index < parts.length)) return fail("这一节不存在,请先下载这本书。");
  const progress = await readData<Progress>("books-progress", {});
  const entry = progress[book.id]?.[index] ?? {};
  const made = entry[kind];
  if (made) return { ok: true, lesson: made.lesson };
  const source = kind === "drama" ? (await lessons()).find((x) => x.id === entry.novel?.lesson)?.lesson : undefined;
  if (kind === "drama" && !source) return fail("广播剧是复习用的,请先读这一节的小说版。");
  const blocked = llmBlocked() || (memoBlocked() ? "还没有连接墨墨,请先在「我的」页填 Token。" : "");
  if (blocked) return fail(blocked);
  const queue = await stubbornQueue();
  if (!queue.words.length) return fail("没有读到顽固词。");
  // 原文里本来就有的词优先,再按队列补足候选,让模型挑放得进去的。
  const has = matcher(parts[index]);
  const done = new Set(Object.values(progress[book.id] ?? {}).flatMap(used).map((w) => w.toLowerCase()));
  const fresh = queue.words.filter((w) => !done.has(w.word.toLowerCase()));
  const inText = fresh.filter((w) => has(w.word)).slice(0, 20);
  // 广播剧复习小说版练过的词;小说版用新词。
  const targets = source
    ? source.words.map((w) => ({ word: w.word, times: w.times }))
    : [...inText, ...fresh.filter((w) => !inText.includes(w))].slice(0, poolSize(swap)).map((w) => ({ word: w.word, times: w.times as number | undefined }));
  const r = await rewrite({ head: `书名:${book.title}(${book.author}),第 ${index + 1} 节。`, kind, swap, part: parts[index], targets: targets.map((w) => w.word), source });
  if ("error" in r) return fail(r.error);
  const words = r.words;
  if (!words.length) return fail("这次改写没有用上目标词,请再试一次。");
  const times = new Map(targets.map((w) => [w.word.toLowerCase(), w.times]));
  const oral = (Array.isArray(r.lesson.oral) ? r.lesson.oral : []).filter((o: Oral) => [o?.say, o?.plain, o?.zh].every((v) => typeof v === "string") && o.say.trim().toLowerCase() !== o.plain.trim().toLowerCase());
  const lesson: Lesson = {
    ...r.lesson,
    kind,
    book: { id: book.id, index },
    oral: kind === "drama" ? oral : undefined,
    title: `${book.title} ${index + 1} · ${r.lesson.title}`,
    words: words.map((w) => ({ ...w, times: times.get(w.word.toLowerCase()) })),
  };
  const id = await saveLesson(lesson, KIND_NAME[kind], words.length);
  await updateData<Progress>("books-progress", {}, (all) => ({ ...all, [book.id]: { ...all[book.id], [index]: { ...all[book.id]?.[index], [kind]: { lesson: id, words: words.map((w) => w.word) } } } }));
  return { ok: true, lesson: id };
}
